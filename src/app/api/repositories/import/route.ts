/**
 * API Route: Import ADK Components
 * POST /api/repositories/import
 * 
 * Imports components (agents, tools, toolkits, connections) from local ADK repository
 * to the connected Orchestrate instance.
 * 
 * Import order: Connections → Tools → Agents (Toolkits can be independent)
 */

import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'yaml';
import type { RepositoryComponent, Connection } from '@/types/orchestrate';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate/client';

// Debug logging - only enabled with DEBUG_IMPORT=true
const DEBUG = process.env.DEBUG_IMPORT === 'true';
const log = {
  info: (msg: string): void => { if (DEBUG) console.log(`[Import] ${msg}`); },
  error: (msg: string, err?: unknown): void => console.error(`[Import] ${msg}`, err || ''),
};

interface ImportRequest {
  component: RepositoryComponent;
  repositoryPath: string;
  conflictAction?: 'replace' | 'skip'; // What to do if component already exists
}

interface ImportResponse {
  success: boolean;
  message: string;
  componentName: string;
  componentType: string;
  details?: unknown;
  error?: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ParsedConfig = Record<string, any>;

/**
 * Safely read and parse a YAML file
 */
function parseYamlFile(filePath: string): ParsedConfig | null {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return yaml.parse(content) as ParsedConfig;
  } catch (error) {
    log.error(`Failed to parse YAML file: ${filePath}`, error);
    return null;
  }
}

/**
 * Read Python tool file content
 */
function readPythonFile(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    log.error(`Failed to read Python file: ${filePath}`, error);
    return null;
  }
}

/**
 * Delete an existing component from Orchestrate
 */
async function deleteComponent(
  client: OrchestrateClient,
  component: RepositoryComponent
): Promise<void> {
  log.info(`Deleting existing ${component.type}: ${component.name}`);
  
  switch (component.type) {
    case 'agent':
      // Find the agent by name to get its ID
      const agents = await client.listAgents({ names: [component.name] });
      const agent = agents.find(a => a.name === component.name);
      if (agent?.id) {
        await client.deleteAgent(agent.id);
      } else {
        throw new Error(`Could not find agent "${component.name}" to delete`);
      }
      break;
    case 'tool':
      await client.deleteTool(component.name);
      break;
    case 'toolkit':
      await client.deleteToolkit(component.name);
      break;
    case 'connection':
      await client.deleteConnection(component.name);
      break;
    default:
      throw new Error(`Unknown component type: ${component.type}`);
  }
}

/**
 * Update an existing agent via PATCH API
 * Returns the agent ID if update successful, null if agent not found
 */
async function updateExistingAgent(
  client: OrchestrateClient,
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportResponse | null> {
  const configPath = path.join(repositoryPath, component.path);
  const config = parseYamlFile(configPath);
  
  if (!config) {
    return null;
  }

  try {
    // Find existing agent by name to get its ID
    const agents = await client.listAgents({ names: [component.name] });
    const existingAgent = agents.find(a => a.name === component.name);
    
    if (!existingAgent?.id) {
      return null; // Agent not found, fallback to delete+create
    }

    log.info(`Updating existing agent "${component.name}" (id: ${existingAgent.id}) via PATCH`);
    
    // Transform the config for PATCH update
    const agentUpdate = {
      description: config.description,
      instructions: config.instructions,
      llm: config.llm,
      style: config.style,
      tools: config.tools || [],
      collaborators: config.collaborators || [],
      grounding: config.grounding,
    };

    const result = await client.updateAgent(existingAgent.id, agentUpdate);

    return {
      success: true,
      message: `Agent "${component.name}" updated successfully`,
      componentName: component.name,
      componentType: 'agent',
      details: result,
    };
  } catch (error) {
    log.error(`Failed to update agent ${component.name} via PATCH:`, error);
    return null; // Return null to indicate fallback to delete+create
  }
}

/**
 * Import a connection to Orchestrate
 * Connections require: add_connection → configure_connection → set_credentials
 */
async function importConnection(
  client: OrchestrateClient,
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportResponse> {
  const configPath = path.join(repositoryPath, component.path);
  const config = parseYamlFile(configPath);
  
  if (!config) {
    return {
      success: false,
      message: 'Failed to parse connection configuration',
      componentName: component.name,
      componentType: 'connection',
      error: 'Could not read or parse the connection YAML file',
    };
  }

  const appId = config.app_id || config.name || component.name;
  
  try {
    // Step 1: Create the connection (add)
    log.info(` Creating connection: ${appId}`);
    try {
      await client.createConnection({ appId: appId } as Partial<Connection>);
      log.info(` Connection ${appId} created`);
    } catch (error) {
      // If connection already exists (409), we can continue
      if (error instanceof OrchestrateApiError && error.statusCode === 409) {
        log.info(` Connection ${appId} already exists, updating...`);
      } else {
        throw error;
      }
    }

    // Step 2: Configure the connection for each environment
    const environments = config.environments || {};
    
    for (const [env, envConfig] of Object.entries(environments)) {
      if (env !== 'draft' && env !== 'live') continue;
      
      const envCfg = envConfig as ParsedConfig;
      const configPayload = {
        app_id: appId,
        environment: env,
        type: envCfg.type || envCfg.preference || 'team',
        kind: envCfg.kind || envCfg.security_scheme || 'basic',
        server_url: envCfg.server_url || envCfg.base_url,
      };

      log.info(` Configuring connection ${appId} for ${env} environment`);
      await client.configureConnection(appId, env, configPayload);
    }

    return {
      success: true,
      message: `Connection "${appId}" imported successfully`,
      componentName: component.name,
      componentType: 'connection',
      details: { appId, environments: Object.keys(environments) },
    };
  } catch (error) {
    log.error(` Failed to import connection ${appId}:`, error);
    return {
      success: false,
      message: `Failed to import connection "${appId}"`,
      componentName: component.name,
      componentType: 'connection',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Import a tool to Orchestrate
 * Supports Python tools (most common in ADK)
 * Note: Local environments may not support direct tool import via API
 */
async function importTool(
  client: OrchestrateClient,
  component: RepositoryComponent,
  repositoryPath: string,
  isLocalEnv: boolean = false
): Promise<ImportResponse> {
  const toolPath = path.join(repositoryPath, component.path);
  // Strip #function_name suffix if present (e.g., "tool.py#my_function" -> "tool.py")
  const cleanToolPath = toolPath.split('#')[0];
  const toolKind = component.toolKind || 'python';

  try {
    if (toolKind === 'python') {
      // Local environments: Tools are local files, not uploaded via API
      if (isLocalEnv) {
        // For local ADK, we verify the tool file exists and is valid
        const content = readPythonFile(cleanToolPath);
        
        if (!content) {
          return {
            success: false,
            message: 'Failed to read Python tool file',
            componentName: component.name,
            componentType: 'tool',
            error: 'Could not read the Python tool file',
          };
        }

        // In local ADK, tools are just files - they don't need to be "imported"
        // They are referenced directly by agents. Return success indicating the tool exists.
        return {
          success: true,
          message: `Tool "${component.name}" verified (local tools are referenced directly by agents)`,
          componentName: component.name,
          componentType: 'tool',
          details: { path: cleanToolPath, verified: true },
        };
      }
      
      // Cloud/remote environments: Upload tool via API
      const content = readPythonFile(cleanToolPath);
      
      if (!content) {
        return {
          success: false,
          message: 'Failed to read Python tool file',
          componentName: component.name,
          componentType: 'tool',
          error: 'Could not read the Python tool file',
        };
      }

      // Check for requirements.txt in the same directory
      const toolDir = path.dirname(cleanToolPath);
      const requirementsPath = path.join(toolDir, 'requirements.txt');
      const requirements = fs.existsSync(requirementsPath) 
        ? fs.readFileSync(requirementsPath, 'utf-8') 
        : undefined;

      log.info(` Importing Python tool: ${component.name}`);
      const result = await client.createPythonTool({
        file_content: content,
        file_name: path.basename(cleanToolPath),
        requirements: requirements,
      });

      return {
        success: true,
        message: `Tool "${component.name}" imported successfully`,
        componentName: component.name,
        componentType: 'tool',
        details: result,
      };
    } else if (toolKind === 'openapi') {
      // For OpenAPI tools, we need to parse the spec and create tools from it
      const spec = parseYamlFile(toolPath);
      
      if (!spec) {
        return {
          success: false,
          message: 'Failed to parse OpenAPI spec',
          componentName: component.name,
          componentType: 'tool',
          error: 'Could not read or parse the OpenAPI spec file',
        };
      }

      log.info(` Importing OpenAPI tool: ${component.name}`);
      const result = await client.createOpenAPITool({
        spec: spec,
        name: component.name,
      });

      return {
        success: true,
        message: `Tool "${component.name}" imported successfully`,
        componentName: component.name,
        componentType: 'tool',
        details: result,
      };
    }

    return {
      success: false,
      message: `Unsupported tool kind: ${toolKind}`,
      componentName: component.name,
      componentType: 'tool',
      error: `Tool kind "${toolKind}" is not yet supported`,
    };
  } catch (error) {
    log.error(` Failed to import tool ${component.name}:`, error);
    return {
      success: false,
      message: `Failed to import tool "${component.name}"`,
      componentName: component.name,
      componentType: 'tool',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Import an agent to Orchestrate
 * Agents are imported from YAML files
 */
async function importAgent(
  client: OrchestrateClient,
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportResponse> {
  const configPath = path.join(repositoryPath, component.path);
  const config = parseYamlFile(configPath);
  
  if (!config) {
    return {
      success: false,
      message: 'Failed to parse agent configuration',
      componentName: component.name,
      componentType: 'agent',
      error: 'Could not read or parse the agent YAML file',
    };
  }

  try {
    log.info(` Importing agent: ${component.name}`);
    
    // Transform the config to match API expectations
    const agentPayload = {
      name: config.name || component.name,
      kind: config.kind || 'native',
      spec_version: config.spec_version || '0.0.1',
      description: config.description,
      instructions: config.instructions,
      llm: config.llm,
      style: config.style || 'default',
      tools: config.tools || [],
      collaborators: config.collaborators || [],
      grounding: config.grounding,
    };

    const result = await client.createAgent(agentPayload);

    return {
      success: true,
      message: `Agent "${component.name}" imported successfully`,
      componentName: component.name,
      componentType: 'agent',
      details: result,
    };
  } catch (error) {
    log.error(` Failed to import agent ${component.name}:`, error);
    return {
      success: false,
      message: `Failed to import agent "${component.name}"`,
      componentName: component.name,
      componentType: 'agent',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Import a toolkit to Orchestrate
 * Toolkits are imported from YAML files (MCP, OpenAPI, Langflow)
 */
async function importToolkit(
  client: OrchestrateClient,
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportResponse> {
  const configPath = path.join(repositoryPath, component.path);
  const config = parseYamlFile(configPath);
  
  if (!config) {
    return {
      success: false,
      message: 'Failed to parse toolkit configuration',
      componentName: component.name,
      componentType: 'toolkit',
      error: 'Could not read or parse the toolkit YAML file',
    };
  }

  try {
    log.info(` Importing toolkit: ${component.name}`);
    
    const toolkitPayload = {
      name: config.name || component.name,
      description: config.description,
      mcp: config.kind === 'mcp' ? {
        source: config.source || 'files',
        serverUrl: config.server_url,
        transport: config.transport,
        command: config.command,
        args: config.args,
        env: config.env,
        tools: config.tools,
        connections: config.connections,
      } : undefined,
    };

    const result = await client.createToolkit(toolkitPayload);

    return {
      success: true,
      message: `Toolkit "${component.name}" imported successfully`,
      componentName: component.name,
      componentType: 'toolkit',
      details: result,
    };
  } catch (error) {
    log.error(` Failed to import toolkit ${component.name}:`, error);
    return {
      success: false,
      message: `Failed to import toolkit "${component.name}"`,
      componentName: component.name,
      componentType: 'toolkit',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export async function POST(request: NextRequest) {
  try {
    // Get Orchestrate credentials from headers
    const endpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

    // Local environments don't require API key
    const isLocalEnv = deploymentType === 'local' || endpoint?.includes('localhost');

    if (!endpoint) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'API endpoint required. Please configure an instance first.',
          componentName: '',
          componentType: '',
        },
        { status: 401 }
      );
    }

    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'API key required for remote environments.',
          componentName: '',
          componentType: '',
        },
        { status: 401 }
      );
    }

    const body: ImportRequest = await request.json();
    const { component, repositoryPath, conflictAction } = body;

    if (!component || !repositoryPath) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Component and repository path are required',
          componentName: '',
          componentType: '',
        },
        { status: 400 }
      );
    }

    // Validate repository path exists
    if (!fs.existsSync(repositoryPath)) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Repository path does not exist',
          componentName: component.name,
          componentType: component.type,
        },
        { status: 404 }
      );
    }

    // Create Orchestrate client
    const client = new OrchestrateClient({
      id: 'import-session',
      name: 'Import Session',
      apiEndpoint: endpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
      createdAt: new Date().toISOString(),
    });

    // Import based on component type
    let result: ImportResponse;
    
    try {
      switch (component.type) {
        case 'connection':
          result = await importConnection(client, component, repositoryPath);
          break;
        case 'tool':
          result = await importTool(client, component, repositoryPath, isLocalEnv);
          break;
        case 'agent':
          result = await importAgent(client, component, repositoryPath);
          break;
        case 'toolkit':
          result = await importToolkit(client, component, repositoryPath);
          break;
        default:
          result = {
            success: false,
            message: `Unknown component type: ${component.type}`,
            componentName: component.name,
            componentType: component.type,
            error: `Component type "${component.type}" is not supported`,
          };
      }
    } catch (error) {
      // Handle conflict errors (HTTP 409)
      if (error instanceof OrchestrateApiError && error.statusCode === 409) {
        if (conflictAction === 'replace') {
          log.info(`Conflict detected for ${component.type} "${component.name}", replacing...`);
          
          // For agents, try PATCH update first (more efficient than delete+create)
          if (component.type === 'agent') {
            const updateResult = await updateExistingAgent(client, component, repositoryPath);
            if (updateResult) {
              result = updateResult;
            } else {
              // Fallback to delete+create if PATCH fails
              log.info(`PATCH update failed, falling back to delete+create for agent "${component.name}"`);
              try {
                await deleteComponent(client, component);
                result = await importAgent(client, component, repositoryPath);
              } catch (deleteError) {
                log.error(`Failed to delete existing agent "${component.name}"`, deleteError);
                result = {
                  success: false,
                  message: `Failed to replace existing agent`,
                  componentName: component.name,
                  componentType: component.type,
                  error: deleteError instanceof Error ? deleteError.message : 'Failed to delete existing component',
                };
              }
            }
          } else {
            // For other types, use delete+create
            try {
              await deleteComponent(client, component);
              log.info(`Deleted existing ${component.type} "${component.name}"`);
              
              // Retry the import
              switch (component.type) {
                case 'connection':
                  result = await importConnection(client, component, repositoryPath);
                  break;
                case 'tool':
                  result = await importTool(client, component, repositoryPath, isLocalEnv);
                  break;
                case 'toolkit':
                  result = await importToolkit(client, component, repositoryPath);
                  break;
                default:
                  throw error;
              }
            } catch (deleteError) {
              log.error(`Failed to delete existing ${component.type} "${component.name}"`, deleteError);
              result = {
                success: false,
                message: `Failed to replace existing ${component.type}`,
                componentName: component.name,
                componentType: component.type,
                error: deleteError instanceof Error ? deleteError.message : 'Failed to delete existing component',
              };
            }
          }
        } else if (conflictAction === 'skip') {
          result = {
            success: true,
            message: `Skipped - ${component.type} "${component.name}" already exists`,
            componentName: component.name,
            componentType: component.type,
          };
        } else {
          // No conflict action specified, return the conflict error
          result = {
            success: false,
            message: `${component.type} "${component.name}" already exists`,
            componentName: component.name,
            componentType: component.type,
            error: 'Component already exists. Choose to replace or skip.',
          };
        }
      } else {
        throw error;
      }
    }

    return NextResponse.json(result, { 
      status: result.success ? 200 : 400 
    });
  } catch (error) {
    console.error('Error in import API:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to import component',
        componentName: '',
        componentType: '',
      },
      { status: 500 }
    );
  }
}
