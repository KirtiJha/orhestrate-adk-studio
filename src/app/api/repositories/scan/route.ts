/**
 * API Route: Scan Local ADK Repository
 * POST /api/repositories/scan
 * 
 * Scans a local folder for ADK components (agents, tools, toolkits, connections)
 */

import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'yaml';
import type { RepositoryComponent, Repository } from '@/types/orchestrate';

interface ScanRequest {
  folderPath: string;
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
    console.error(`Failed to parse YAML file: ${filePath}`, error);
    return null;
  }
}

/**
 * Extract connection name from Python tool code
 * Looks for patterns like:
 * - @tool(connection="connection_name")
 * - connection_name = get_connection("name")
 * - uses_connection = "connection_name"
 */
function extractToolConnection(content: string): string | undefined {
  // Pattern 1: @tool decorator with connection parameter
  const decoratorMatch = content.match(/@tool\s*\([^)]*connection\s*=\s*["']([^"']+)["']/);
  if (decoratorMatch) return decoratorMatch[1];
  
  // Pattern 2: get_connection function call
  const getConnMatch = content.match(/get_connection\s*\(\s*["']([^"']+)["']\s*\)/);
  if (getConnMatch) return getConnMatch[1];
  
  // Pattern 3: connection variable assignment
  const varMatch = content.match(/connection(?:_name)?\s*=\s*["']([^"']+)["']/i);
  if (varMatch) return varMatch[1];
  
  // Pattern 4: uses_connection annotation
  const usesMatch = content.match(/uses_connection\s*=\s*["']([^"']+)["']/);
  if (usesMatch) return usesMatch[1];
  
  return undefined;
}

/**
 * Scan for Python tool files
 */
function scanPythonTools(dir: string, baseDir: string): RepositoryComponent[] {
  const tools: RepositoryComponent[] = [];
  
  if (!fs.existsSync(dir)) return tools;
  
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    if (stat.isFile() && file.endsWith('.py') && !file.startsWith('__')) {
      // Check if file contains @tool decorator
      try {
        const content = fs.readFileSync(filePath, 'utf-8');
        if (content.includes('@tool') || content.includes('def tool(')) {
          const toolName = file.replace('.py', '');
          
          // Try to extract description from docstring or decorator
          let description: string | undefined;
          const docstringMatch = content.match(/"""([^"]+)"""|'''([^']+)'''/);
          if (docstringMatch) {
            description = (docstringMatch[1] || docstringMatch[2])?.trim().split('\n')[0];
          }
          
          // Extract connection dependency
          const toolConnection = extractToolConnection(content);
          
          tools.push({
            name: toolName,
            type: 'tool',
            path: path.relative(baseDir, filePath),
            configFile: file,
            status: 'available',
            toolKind: 'python',
            toolConnection,
            description,
            config: { filePath: path.relative(baseDir, filePath) },
            dependencies: toolConnection ? [{
              name: toolConnection,
              type: 'connection',
              required: true,
              existsInRepo: false, // Will be updated after full scan
            }] : [],
          });
        }
      } catch (error) {
        console.error(`Failed to read Python file: ${filePath}`, error);
      }
    }
  }
  
  return tools;
}

/**
 * Scan for connection YAML files
 */
function scanConnections(dir: string, baseDir: string): RepositoryComponent[] {
  const connections: RepositoryComponent[] = [];
  
  if (!fs.existsSync(dir)) return connections;
  
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    if (!file.endsWith('.yaml') && !file.endsWith('.yml')) continue;
    
    const filePath = path.join(dir, file);
    const config = parseYamlFile(filePath);
    
    if (config && config.kind === 'connection') {
      connections.push({
        name: config.name || config.app_id || file.replace(/\.ya?ml$/, ''),
        type: 'connection',
        path: path.relative(baseDir, filePath),
        configFile: file,
        status: 'available',
        connectionKind: config.environments?.draft?.kind || config.environments?.live?.kind || 'unknown',
        connectionType: config.environments?.draft?.type || config.environments?.live?.type || 'team',
        description: config.description as string | undefined,
        config: config as Record<string, unknown>,
      });
    }
  }
  
  return connections;
}

/**
 * Scan for agent YAML files
 */
function scanAgents(dir: string, baseDir: string): RepositoryComponent[] {
  const agents: RepositoryComponent[] = [];
  
  if (!fs.existsSync(dir)) return agents;
  
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    
    // Handle direct YAML files in agents folder
    if (stat.isFile() && (file.endsWith('.yaml') || file.endsWith('.yml'))) {
      const config = parseYamlFile(filePath);
      
      if (config && (config.kind === 'native' || config.spec_version)) {
        // Extract tool and toolkit names
        const agentTools = Array.isArray(config.tools) ? config.tools as string[] : [];
        const agentToolkits = Array.isArray(config.toolkits) ? config.toolkits as string[] : [];
        const agentCollaborators = Array.isArray(config.collaborators) ? config.collaborators as string[] : [];
        
        // Build dependencies array
        const dependencies: import('@/types/orchestrate').ComponentDependency[] = [];
        
        agentTools.forEach(tool => {
          dependencies.push({
            name: tool,
            type: 'tool',
            required: true,
            existsInRepo: false, // Will be updated after full scan
          });
        });
        
        agentToolkits.forEach(toolkit => {
          dependencies.push({
            name: toolkit,
            type: 'toolkit',
            required: true,
            existsInRepo: false,
          });
        });
        
        agentCollaborators.forEach(collab => {
          dependencies.push({
            name: collab,
            type: 'agent',
            required: false, // Collaborators are optional
            existsInRepo: false,
          });
        });
        
        agents.push({
          name: config.name || file.replace(/\.ya?ml$/, ''),
          type: 'agent',
          path: path.relative(baseDir, filePath),
          configFile: file,
          status: 'available',
          agentStyle: config.style as string || 'default',
          llm: config.llm as string,
          toolsCount: agentTools.length,
          agentTools,
          agentToolkits,
          agentCollaborators,
          description: config.description as string | undefined,
          config: config as Record<string, unknown>,
          dependencies,
        });
      }
    }
    
    // Handle subdirectories with agent.yaml inside
    if (stat.isDirectory()) {
      const agentYaml = path.join(filePath, 'agent.yaml');
      const agentYml = path.join(filePath, 'agent.yml');
      const configPath = fs.existsSync(agentYaml) ? agentYaml : 
                         fs.existsSync(agentYml) ? agentYml : null;
      
      if (configPath) {
        const config = parseYamlFile(configPath);
        if (config) {
          // Extract tool and toolkit names
          const agentTools = Array.isArray(config.tools) ? config.tools as string[] : [];
          const agentToolkits = Array.isArray(config.toolkits) ? config.toolkits as string[] : [];
          const agentCollaborators = Array.isArray(config.collaborators) ? config.collaborators as string[] : [];
          
          // Build dependencies array
          const dependencies: import('@/types/orchestrate').ComponentDependency[] = [];
          
          agentTools.forEach(tool => {
            dependencies.push({
              name: tool,
              type: 'tool',
              required: true,
              existsInRepo: false,
            });
          });
          
          agentToolkits.forEach(toolkit => {
            dependencies.push({
              name: toolkit,
              type: 'toolkit',
              required: true,
              existsInRepo: false,
            });
          });
          
          agentCollaborators.forEach(collab => {
            dependencies.push({
              name: collab,
              type: 'agent',
              required: false,
              existsInRepo: false,
            });
          });
          
          agents.push({
            name: config.name || file,
            type: 'agent',
            path: path.relative(baseDir, configPath),
            configFile: 'agent.yaml',
            status: 'available',
            agentStyle: config.style as string || 'default',
            llm: config.llm as string,
            toolsCount: agentTools.length,
            agentTools,
            agentToolkits,
            agentCollaborators,
            description: config.description as string | undefined,
            config: config as Record<string, unknown>,
            dependencies,
          });
        }
      }
    }
  }
  
  return agents;
}

/**
 * Scan for toolkit configurations
 */
function scanToolkits(dir: string, baseDir: string): RepositoryComponent[] {
  const toolkits: RepositoryComponent[] = [];
  
  // Helper to create toolkit component from config
  const createToolkitComponent = (config: ParsedConfig, relativePath: string, configFile: string): RepositoryComponent => {
    // Extract connection if MCP toolkit has connections reference
    const toolkitConnection = config.connections?.[0] || config.connection;
    
    // Build dependencies
    const dependencies: import('@/types/orchestrate').ComponentDependency[] = [];
    if (toolkitConnection) {
      dependencies.push({
        name: toolkitConnection,
        type: 'connection',
        required: true,
        existsInRepo: false,
      });
    }
    
    return {
      name: config.name || path.basename(relativePath, '.yaml'),
      type: 'toolkit',
      path: relativePath,
      configFile: configFile,
      status: 'available',
      toolkitKind: config.kind as 'mcp' | 'openapi' | 'langflow',
      toolkitToolsCount: Array.isArray(config.tools) ? 
        (config.tools[0] === '*' ? -1 : config.tools.length) : 0,
      toolkitConnection,
      description: config.description as string | undefined,
      config: config as Record<string, unknown>,
      dependencies,
    };
  };
  
  // Check for toolkit.yaml in root
  const rootToolkit = path.join(baseDir, 'toolkit.yaml');
  if (fs.existsSync(rootToolkit)) {
    const config = parseYamlFile(rootToolkit);
    if (config && (config.kind === 'mcp' || config.kind === 'openapi' || config.kind === 'langflow')) {
      toolkits.push(createToolkitComponent(config, 'toolkit.yaml', 'toolkit.yaml'));
    }
  }
  
  // Also check toolkits subfolder
  if (!fs.existsSync(dir)) return toolkits;
  
  const entries = fs.readdirSync(dir);
  
  for (const entry of entries) {
    const entryPath = path.join(dir, entry);
    const stat = fs.statSync(entryPath);
    
    if (stat.isDirectory()) {
      // Check for toolkit.yaml in subfolder
      const toolkitYaml = path.join(entryPath, 'toolkit.yaml');
      if (fs.existsSync(toolkitYaml)) {
        const config = parseYamlFile(toolkitYaml);
        if (config) {
          toolkits.push(createToolkitComponent(
            config, 
            path.relative(baseDir, toolkitYaml), 
            'toolkit.yaml'
          ));
        }
      }
    }
  }
  
  return toolkits;
}

/**
 * Resolve dependencies - check if dependencies exist within the repository
 */
function resolveDependencies(components: RepositoryComponent[]): void {
  // Create lookup maps for each component type
  const connectionNames = new Set(
    components.filter(c => c.type === 'connection').map(c => c.name)
  );
  const toolNames = new Set(
    components.filter(c => c.type === 'tool').map(c => c.name)
  );
  const toolkitNames = new Set(
    components.filter(c => c.type === 'toolkit').map(c => c.name)
  );
  const agentNames = new Set(
    components.filter(c => c.type === 'agent').map(c => c.name)
  );
  
  // Update each component's dependencies
  for (const component of components) {
    if (!component.dependencies) continue;
    
    for (const dep of component.dependencies) {
      switch (dep.type) {
        case 'connection':
          dep.existsInRepo = connectionNames.has(dep.name);
          break;
        case 'tool':
          dep.existsInRepo = toolNames.has(dep.name);
          break;
        case 'toolkit':
          dep.existsInRepo = toolkitNames.has(dep.name);
          break;
        case 'agent':
          dep.existsInRepo = agentNames.has(dep.name);
          break;
      }
    }
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: ScanRequest = await request.json();
    const { folderPath } = body;

    if (!folderPath) {
      return NextResponse.json(
        { success: false, error: 'Folder path is required' },
        { status: 400 }
      );
    }

    // Validate folder exists
    if (!fs.existsSync(folderPath)) {
      return NextResponse.json(
        { success: false, error: 'Folder does not exist' },
        { status: 404 }
      );
    }

    const stat = fs.statSync(folderPath);
    if (!stat.isDirectory()) {
      return NextResponse.json(
        { success: false, error: 'Path is not a directory' },
        { status: 400 }
      );
    }

    // Scan for components
    const components: RepositoryComponent[] = [];
    
    // Scan connections folder
    const connectionsDir = path.join(folderPath, 'connections');
    components.push(...scanConnections(connectionsDir, folderPath));
    
    // Scan tools folder
    const toolsDir = path.join(folderPath, 'tools');
    components.push(...scanPythonTools(toolsDir, folderPath));
    
    // Scan agents folder
    const agentsDir = path.join(folderPath, 'agents');
    components.push(...scanAgents(agentsDir, folderPath));
    
    // Scan toolkits folder
    const toolkitsDir = path.join(folderPath, 'toolkits');
    components.push(...scanToolkits(toolkitsDir, folderPath));
    
    // Resolve dependencies - check which exist within the repo
    resolveDependencies(components);

    // Create repository object
    const repository: Repository = {
      id: Buffer.from(folderPath).toString('base64'),
      name: path.basename(folderPath),
      path: folderPath,
      type: 'local',
      addedAt: new Date().toISOString(),
      lastScanned: new Date().toISOString(),
      components,
    };

    return NextResponse.json({
      success: true,
      data: repository,
    });
  } catch (error) {
    console.error('Error scanning repository:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to scan repository'
      },
      { status: 500 }
    );
  }
}
