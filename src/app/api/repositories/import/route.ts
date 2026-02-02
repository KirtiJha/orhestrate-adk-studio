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
 */
async function importTool(
  client: OrchestrateClient,
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportResponse> {
  const toolPath = path.join(repositoryPath, component.path);
  const toolKind = component.toolKind || 'python';

  try {
    if (toolKind === 'python') {
      // For Python tools, we need to read the file content and send it
      const content = readPythonFile(toolPath);
      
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
      const toolDir = path.dirname(toolPath);
      const requirementsPath = path.join(toolDir, 'requirements.txt');
      const requirements = fs.existsSync(requirementsPath) 
        ? fs.readFileSync(requirementsPath, 'utf-8') 
        : undefined;

      log.info(` Importing Python tool: ${component.name}`);
      const result = await client.createPythonTool({
        file_content: content,
        file_name: path.basename(toolPath),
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

    if (!endpoint || !apiKey) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Missing Orchestrate credentials. Please configure an instance first.',
          componentName: '',
          componentType: '',
        },
        { status: 401 }
      );
    }

    const body: ImportRequest = await request.json();
    const { component, repositoryPath } = body;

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
      apiKey: apiKey,
      deploymentType: 'cloud',
      createdAt: new Date().toISOString(),
    });

    // Import based on component type
    let result: ImportResponse;
    
    switch (component.type) {
      case 'connection':
        result = await importConnection(client, component, repositoryPath);
        break;
      case 'tool':
        result = await importTool(client, component, repositoryPath);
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
