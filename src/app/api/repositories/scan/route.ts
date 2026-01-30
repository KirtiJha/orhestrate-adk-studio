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
          
          tools.push({
            name: toolName,
            type: 'tool',
            path: path.relative(baseDir, filePath),
            configFile: file,
            status: 'available',
            toolKind: 'python',
            description,
            config: { filePath: path.relative(baseDir, filePath) }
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
        agents.push({
          name: config.name || file.replace(/\.ya?ml$/, ''),
          type: 'agent',
          path: path.relative(baseDir, filePath),
          configFile: file,
          status: 'available',
          agentStyle: config.style as string || 'default',
          llm: config.llm as string,
          toolsCount: Array.isArray(config.tools) ? config.tools.length : 0,
          description: config.description as string | undefined,
          config: config as Record<string, unknown>,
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
          agents.push({
            name: config.name || file,
            type: 'agent',
            path: path.relative(baseDir, configPath),
            configFile: 'agent.yaml',
            status: 'available',
            agentStyle: config.style as string || 'default',
            llm: config.llm as string,
            toolsCount: Array.isArray(config.tools) ? config.tools.length : 0,
            description: config.description as string | undefined,
            config: config as Record<string, unknown>,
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
  
  // Check for toolkit.yaml in root
  const rootToolkit = path.join(baseDir, 'toolkit.yaml');
  if (fs.existsSync(rootToolkit)) {
    const config = parseYamlFile(rootToolkit);
    if (config && (config.kind === 'mcp' || config.kind === 'openapi' || config.kind === 'langflow')) {
      toolkits.push({
        name: config.name || path.basename(baseDir),
        type: 'toolkit',
        path: 'toolkit.yaml',
        configFile: 'toolkit.yaml',
        status: 'available',
        toolkitKind: config.kind as 'mcp' | 'openapi' | 'langflow',
        toolkitToolsCount: Array.isArray(config.tools) ? 
          (config.tools[0] === '*' ? -1 : config.tools.length) : 0,
        description: config.description as string | undefined,
        config: config as Record<string, unknown>,
      });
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
          toolkits.push({
            name: config.name || entry,
            type: 'toolkit',
            path: path.relative(baseDir, toolkitYaml),
            configFile: 'toolkit.yaml',
            status: 'available',
            toolkitKind: config.kind as 'mcp' | 'openapi' | 'langflow',
            toolkitToolsCount: Array.isArray(config.tools) ? 
              (config.tools[0] === '*' ? -1 : config.tools.length) : 0,
            config: config as Record<string, unknown>,
          });
        }
      }
    }
  }
  
  return toolkits;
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
