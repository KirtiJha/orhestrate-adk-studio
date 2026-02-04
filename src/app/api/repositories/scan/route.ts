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
import * as crypto from 'crypto';
import { execSync } from 'child_process';
import type { RepositoryComponent, Repository } from '@/types/orchestrate';

interface ScanRequest {
  folderPath: string;
}

// Git information interface
interface GitInfo {
  isGitRepo: boolean;
  branch?: string;
  remoteUrl?: string;
  hasChanges?: boolean;
  aheadBehind?: { ahead: number; behind: number };
}

/**
 * Get git information for a repository
 */
function getGitInfo(folderPath: string): GitInfo {
  try {
    // Check if this is a git repository
    const gitDir = path.join(folderPath, '.git');
    if (!fs.existsSync(gitDir)) {
      return { isGitRepo: false };
    }

    let branch: string | undefined;
    let remoteUrl: string | undefined;
    let hasChanges: boolean | undefined;
    let aheadBehind: { ahead: number; behind: number } | undefined;

    try {
      // Get current branch
      branch = execSync('git rev-parse --abbrev-ref HEAD', {
        cwd: folderPath,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();
    } catch {
      // Ignore error - may be detached HEAD
    }

    try {
      // Get remote URL
      remoteUrl = execSync('git remote get-url origin', {
        cwd: folderPath,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();
    } catch {
      // No remote configured
    }

    try {
      // Check for uncommitted changes
      const status = execSync('git status --porcelain', {
        cwd: folderPath,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();
      hasChanges = status.length > 0;
    } catch {
      // Ignore error
    }

    try {
      // Get ahead/behind count compared to upstream
      const revList = execSync('git rev-list --left-right --count @{upstream}...HEAD', {
        cwd: folderPath,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();
      const [behind, ahead] = revList.split('\t').map(Number);
      if (!isNaN(behind) && !isNaN(ahead)) {
        aheadBehind = { ahead, behind };
      }
    } catch {
      // No upstream configured or other error
    }

    return {
      isGitRepo: true,
      branch,
      remoteUrl,
      hasChanges,
      aheadBehind,
    };
  } catch {
    return { isGitRepo: false };
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ParsedConfig = Record<string, any>;

/**
 * Generate a unique ID for a component
 */
function generateComponentId(type: string, name: string): string {
  return `${type}-${name}-${crypto.randomUUID()}`;
}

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
 * Extract connection app_ids from Python tool code
 * 
 * ADK Python tools define connections via expected_credentials in the @tool decorator:
 * @tool(
 *     name="tool_name",
 *     expected_credentials=[
 *         ExpectedCredentials(
 *             app_id="connection_app_id",  # <-- This is what we need
 *             type=ConnectionType.API_KEY_AUTH
 *         )
 *     ]
 * )
 * 
 * Also looks for legacy patterns:
 * - connections.api_key("app_id")
 * - connections.basic("app_id")
 * - connections.bearer("app_id")
 * - connections.key_value("app_id")
 * - connections.oauth("app_id")
 */
function extractToolConnections(content: string): string[] {
  const connections: Set<string> = new Set();
  
  // Pattern 1: ExpectedCredentials(app_id="...") - PRIMARY ADK PATTERN
  // Handles both single-line and multi-line declarations
  const expectedCredsPattern = /ExpectedCredentials\s*\([^)]*app_id\s*=\s*["']([^"']+)["']/g;
  let match;
  while ((match = expectedCredsPattern.exec(content)) !== null) {
    connections.add(match[1]);
  }
  
  // Pattern 2: connections.api_key("app_id") / connections.basic("app_id") etc
  // These are runtime calls to retrieve credentials
  const connectionsCallPattern = /connections\.(api_key|basic|bearer|key_value|oauth|oauth2)\s*\(\s*["']([^"']+)["']\s*\)/g;
  while ((match = connectionsCallPattern.exec(content)) !== null) {
    connections.add(match[2]);
  }
  
  // Pattern 3: Legacy @tool decorator with connection parameter
  const decoratorMatch = content.match(/@tool\s*\([^)]*connection\s*=\s*["']([^"']+)["']/g);
  if (decoratorMatch) {
    decoratorMatch.forEach(m => {
      const connMatch = m.match(/connection\s*=\s*["']([^"']+)["']/);
      if (connMatch) connections.add(connMatch[1]);
    });
  }
  
  return Array.from(connections);
}

/**
 * Extract individual tool definitions from a Python file
 * A single file may contain multiple @tool decorated functions
 */
interface ToolDefinition {
  name: string;
  displayName?: string;
  description?: string;
  connections: string[];
}

function extractToolDefinitions(content: string, fileName: string): ToolDefinition[] {
  const tools: ToolDefinition[] = [];
  
  // Pattern to match @tool decorator with its parameters
  // This captures the full decorator including expected_credentials
  // Using [\s\S] instead of . with s flag for compatibility
  const toolDecoratorPattern = /@tool\s*\(\s*([^)]*(?:\([^)]*\)[^)]*)*)\s*\)\s*(?:async\s+)?def\s+(\w+)/g;
  
  let match;
  while ((match = toolDecoratorPattern.exec(content)) !== null) {
    const decoratorContent = match[1];
    const funcName = match[2];
    
    // Extract name from decorator or use function name
    const nameMatch = decoratorContent.match(/name\s*=\s*["']([^"']+)["']/);
    const name = nameMatch ? nameMatch[1] : funcName;
    
    // Extract display_name
    const displayNameMatch = decoratorContent.match(/display_name\s*=\s*["']([^"']+)["']/);
    const displayName = displayNameMatch ? displayNameMatch[1] : undefined;
    
    // Extract description
    const descMatch = decoratorContent.match(/description\s*=\s*["']([^"']+)["']/);
    const description = descMatch ? descMatch[1] : undefined;
    
    // Extract connections from this specific tool's expected_credentials
    const connections: string[] = [];
    // Use [\s\S] instead of . with s flag for compatibility
    const expectedCredsMatch = decoratorContent.match(/expected_credentials\s*=\s*\[([^\]]+)\]/);
    if (expectedCredsMatch) {
      const credsContent = expectedCredsMatch[1];
      const appIdPattern = /app_id\s*=\s*["']([^"']+)["']/g;
      let appIdMatch;
      while ((appIdMatch = appIdPattern.exec(credsContent)) !== null) {
        connections.push(appIdMatch[1]);
      }
    }
    
    tools.push({
      name,
      displayName,
      description,
      connections
    });
  }
  
  // If no individual tools found but file has @tool, treat whole file as one tool
  if (tools.length === 0 && content.includes('@tool')) {
    const fileConnections = extractToolConnections(content);
    const descMatch = content.match(/"""([^"]+)"""|'''([^']+)'''/);
    
    tools.push({
      name: fileName.replace('.py', ''),
      description: descMatch ? (descMatch[1] || descMatch[2])?.trim().split('\n')[0] : undefined,
      connections: fileConnections
    });
  }
  
  return tools;
}

/**
 * Find requirements.txt and package root for a Python tool
 * 
 * Search strategy (from the tool's directory upward to repository root):
 * 1. Check if requirements.txt exists in the same directory as the tool
 * 2. Check parent directories up to and including baseDir (repository root)
 * 3. Also detect package root based on:
 *    - Directory containing requirements.txt
 *    - Directory containing __init__.py (Python package)
 *    - Directory with setup.py or pyproject.toml
 * 
 * Supports two common structures:
 * 
 * A) Exported tools (requirements per tool):
 *   tools/
 *     tool_name/
 *       requirements.txt    <-- Found here first
 *       agent_ready_tools/
 *         tool.py
 * 
 * B) ADK projects (requirements at root):
 *   project/
 *     requirements.txt      <-- Found at project root
 *     tools/
 *       sample_tools.py
 */
function findToolRequirements(
  toolDir: string, 
  baseDir: string
): { requirementsFile?: string; packageRoot?: string } {
  let currentDir = toolDir;
  let requirementsFile: string | undefined;
  let packageRoot: string | undefined;
  
  // Normalize paths for comparison
  const normalizedBaseDir = path.resolve(baseDir);
  
  // Search upward for requirements.txt (including the baseDir itself)
  while (true) {
    const normalizedCurrentDir = path.resolve(currentDir);
    
    // Check if we've gone above the baseDir
    if (!normalizedCurrentDir.startsWith(normalizedBaseDir)) {
      break;
    }
    
    const reqPath = path.join(currentDir, 'requirements.txt');
    
    if (fs.existsSync(reqPath)) {
      requirementsFile = path.relative(baseDir, reqPath);
      
      // The directory containing requirements.txt is often the package root
      // But for exports, the actual package root might be a subdirectory
      const potentialPackageRoot = currentDir;
      
      // Check for common package indicators in subdirectories
      try {
        const entries = fs.readdirSync(currentDir);
        for (const entry of entries) {
          const entryPath = path.join(currentDir, entry);
          try {
            if (fs.statSync(entryPath).isDirectory() && !entry.startsWith('.') && !entry.startsWith('__')) {
              // Check if this subdir is a Python package (has __init__.py or is named like a package)
              const initPath = path.join(entryPath, '__init__.py');
              if (fs.existsSync(initPath)) {
                packageRoot = path.relative(baseDir, currentDir);
                break;
              }
            }
          } catch {
            // Skip entries we can't stat
          }
        }
      } catch {
        // Skip if we can't read directory
      }
      
      // If no subpackage found, use the requirements.txt directory
      if (!packageRoot) {
        packageRoot = path.relative(baseDir, potentialPackageRoot);
      }
      
      break;
    }
    
    // Also check for setup.py or pyproject.toml as package root indicators
    const setupPath = path.join(currentDir, 'setup.py');
    const pyprojectPath = path.join(currentDir, 'pyproject.toml');
    
    if ((fs.existsSync(setupPath) || fs.existsSync(pyprojectPath)) && !packageRoot) {
      packageRoot = path.relative(baseDir, currentDir);
    }
    
    // If we've reached baseDir, check it one more time then stop
    if (normalizedCurrentDir === normalizedBaseDir) {
      break;
    }
    
    // Move to parent directory
    const parentDir = path.dirname(currentDir);
    if (parentDir === currentDir) break; // Reached filesystem root
    currentDir = parentDir;
  }
  
  return { requirementsFile, packageRoot };
}

/**
 * Scan for Python tool files
 * Supports:
 * - Single tool per file
 * - Multiple tools per file
 * - Tools with expected_credentials (ADK pattern)
 * - Tools using connections.* API
 */
function scanPythonTools(dir: string, baseDir: string): RepositoryComponent[] {
  const components: RepositoryComponent[] = [];
  
  if (!fs.existsSync(dir)) return components;
  
  // Recursively scan directory
  const scanDirectory = (currentDir: string) => {
    const entries = fs.readdirSync(currentDir);
    
    for (const entry of entries) {
      const entryPath = path.join(currentDir, entry);
      const stat = fs.statSync(entryPath);
      
      // Skip __pycache__ and hidden directories
      if (stat.isDirectory()) {
        if (!entry.startsWith('__') && !entry.startsWith('.')) {
          scanDirectory(entryPath);
        }
        continue;
      }
      
      // Process Python files
      if (!entry.endsWith('.py') || entry.startsWith('__')) continue;
      
      try {
        const content = fs.readFileSync(entryPath, 'utf-8');
        
        // Check if file contains @tool decorator
        if (!content.includes('@tool')) continue;
        
        // Extract all tool definitions from this file
        const toolDefs = extractToolDefinitions(content, entry);
        const relativePath = path.relative(baseDir, entryPath);
        
        // Look for requirements.txt in the same directory or parent directories
        const toolDir = path.dirname(entryPath);
        const { requirementsFile, packageRoot } = findToolRequirements(toolDir, baseDir);
        
        for (const toolDef of toolDefs) {
          // Build dependencies array from connections
          const dependencies: import('@/types/orchestrate').ComponentDependency[] = 
            toolDef.connections.map(conn => ({
              name: conn,
              type: 'connection' as const,
              required: true,
              existsInRepo: false,
            }));
          
          // Create unique path for each tool (file path + tool name)
          // This allows multiple tools from the same file to be selected independently
          const uniquePath = `${relativePath}#${toolDef.name}`;
          
          components.push({
            id: generateComponentId('tool', toolDef.name),
            name: toolDef.name,
            displayName: toolDef.displayName,
            type: 'tool',
            path: uniquePath,
            configFile: entry,
            status: 'available',
            toolKind: 'python',
            toolConnection: toolDef.connections[0], // Primary connection
            toolRequirementsFile: requirementsFile, // Path to requirements.txt if found
            toolPackageRoot: packageRoot, // Package root if tool has local dependencies
            description: toolDef.description,
            config: { 
              filePath: relativePath,
              connections: toolDef.connections,
              requirementsFile,
              packageRoot,
            },
            dependencies,
          });
        }
      } catch (error) {
        console.error(`Failed to read Python file: ${entryPath}`, error);
      }
    }
  };
  
  scanDirectory(dir);
  return components;
}

/**
 * Scan for connection YAML files
 * Connection kinds in ADK:
 * - api_key: API key authentication
 * - basic: Basic auth (username/password)
 * - bearer: Bearer token auth
 * - key_value: Key-value pairs (custom credentials)
 * - oauth_auth_code: OAuth 2.0 Authorization Code flow
 * - oauth_client_credentials: OAuth 2.0 Client Credentials flow
 * 
 * The `app_id` field is used to link tools to their required connections.
 */
function scanConnections(dir: string, baseDir: string): RepositoryComponent[] {
  const connections: RepositoryComponent[] = [];
  const validConnectionKinds = [
    'connection', // Legacy kind
    'api_key', 
    'basic', 
    'bearer', 
    'key_value', 
    'oauth_auth_code', 
    'oauth_client_credentials',
    'oauth', // Shorthand
  ];
  
  if (!fs.existsSync(dir)) return connections;
  
  const files = fs.readdirSync(dir);
  
  for (const file of files) {
    if (!file.endsWith('.yaml') && !file.endsWith('.yml')) continue;
    
    const filePath = path.join(dir, file);
    const config = parseYamlFile(filePath);
    
    // Check if this is a connection file (has valid connection kind)
    if (config && validConnectionKinds.includes(config.kind)) {
      // The app_id is the key identifier used by tools to reference this connection
      // Use app_id first, then name, then filename as fallback
      const appId = config.app_id || config.name || file.replace(/\.ya?ml$/, '');
      
      connections.push({
        id: generateComponentId('connection', appId),
        name: appId, // Use app_id as the primary identifier
        displayName: config.title || config.name,
        type: 'connection',
        path: path.relative(baseDir, filePath),
        configFile: file,
        status: 'available',
        connectionKind: config.kind,
        connectionType: config.type || 'team',
        description: config.description as string | undefined,
        config: config as Record<string, unknown>,
      });
    }
  }
  
  return connections;
}

/**
 * Scan for agent YAML files
 * Supports:
 * - YAML files directly in agents/ folder
 * - YAML files in agents/native/ or agents/external/ subdirectories (CLI export format)
 * - Subdirectories containing agent.yaml
 */
function scanAgents(dir: string, baseDir: string): RepositoryComponent[] {
  const agents: RepositoryComponent[] = [];
  
  if (!fs.existsSync(dir)) return agents;
  
  // Helper to process an agent YAML file
  const processAgentFile = (filePath: string, file: string) => {
    const config = parseYamlFile(filePath);
    
    // Check if this is an agent file - has kind: native/external OR has spec_version (ADK format)
    if (config && (config.kind === 'native' || config.kind === 'external' || config.spec_version)) {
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
        id: generateComponentId('agent', config.name || file.replace(/\.ya?ml$/, '')),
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
  };
  
  // Recursively scan for agent YAML files
  const scanDirectory = (currentDir: string) => {
    const entries = fs.readdirSync(currentDir);
    
    for (const entry of entries) {
      const entryPath = path.join(currentDir, entry);
      const stat = fs.statSync(entryPath);
      
      if (stat.isFile() && (entry.endsWith('.yaml') || entry.endsWith('.yml'))) {
        processAgentFile(entryPath, entry);
      } else if (stat.isDirectory() && !entry.startsWith('.') && !entry.startsWith('__')) {
        // Check for agent.yaml/agent.yml in subdirectory first
        const agentYaml = path.join(entryPath, 'agent.yaml');
        const agentYml = path.join(entryPath, 'agent.yml');
        
        if (fs.existsSync(agentYaml)) {
          processAgentFile(agentYaml, 'agent.yaml');
        } else if (fs.existsSync(agentYml)) {
          processAgentFile(agentYml, 'agent.yml');
        } else {
          // Recurse into subdirectory (handles agents/native/ structure from CLI export)
          scanDirectory(entryPath);
        }
      }
    }
  };
  
  scanDirectory(dir);
  return agents;
}

/**
 * Scan for toolkit configurations
 * Supports:
 * - MCP toolkits (server.py or toolkit.yaml with kind: mcp)
 * - OpenAPI toolkits (toolkit.yaml with kind: openapi or direct .yaml OpenAPI specs)
 * - Langflow toolkits (toolkit.yaml with kind: langflow or .json Langflow exports)
 */
function scanToolkits(dir: string, baseDir: string): RepositoryComponent[] {
  const toolkits: RepositoryComponent[] = [];
  
  // Helper to create toolkit component from config
  const createToolkitComponent = (
    config: ParsedConfig, 
    relativePath: string, 
    configFile: string,
    kind?: 'mcp' | 'openapi' | 'langflow'
  ): RepositoryComponent => {
    // Extract connection if MCP toolkit has connections reference
    const toolkitConnection = config.connections?.[0] || config.connection;
    const toolkitKind = (kind || config.kind) as 'mcp' | 'openapi' | 'langflow';
    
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
    
    const toolkitName = config.name || path.basename(relativePath).replace(/\.(yaml|yml|json)$/, '');
    return {
      id: generateComponentId('toolkit', toolkitName),
      name: toolkitName,
      type: 'toolkit',
      path: relativePath,
      configFile: configFile,
      status: 'available',
      toolkitKind,
      toolkitToolsCount: Array.isArray(config.tools) ? 
        (config.tools[0] === '*' ? -1 : config.tools.length) : 0,
      toolkitConnection,
      description: config.description as string | undefined,
      config: config as Record<string, unknown>,
      dependencies,
    };
  };
  
  // Helper to detect OpenAPI spec files
  const isOpenAPISpec = (content: ParsedConfig | null): boolean => {
    if (!content) return false;
    return !!(content.openapi || content.swagger);
  };
  
  // Helper to detect Langflow export
  const isLangflowExport = (content: unknown): boolean => {
    if (!content || typeof content !== 'object') return false;
    const obj = content as Record<string, unknown>;
    // Langflow exports have 'data' with 'nodes' and 'edges'
    return !!(obj.data && typeof obj.data === 'object' && 
              (obj.data as Record<string, unknown>).nodes);
  };
  
  // Check for toolkit.yaml in root
  const rootToolkit = path.join(baseDir, 'toolkit.yaml');
  if (fs.existsSync(rootToolkit)) {
    const config = parseYamlFile(rootToolkit);
    if (config && (config.kind === 'mcp' || config.kind === 'openapi' || config.kind === 'langflow')) {
      toolkits.push(createToolkitComponent(config, 'toolkit.yaml', 'toolkit.yaml'));
    }
  }
  
  // Scan toolkits subfolder
  if (fs.existsSync(dir)) {
    const entries = fs.readdirSync(dir);
    
    for (const entry of entries) {
      const entryPath = path.join(dir, entry);
      const stat = fs.statSync(entryPath);
      
      if (stat.isDirectory()) {
        // Check for toolkit.yaml in subfolder
        const toolkitYaml = path.join(entryPath, 'toolkit.yaml');
        const serverPy = path.join(entryPath, 'server.py');
        
        if (fs.existsSync(toolkitYaml)) {
          const config = parseYamlFile(toolkitYaml);
          if (config) {
            toolkits.push(createToolkitComponent(
              config, 
              path.relative(baseDir, toolkitYaml), 
              'toolkit.yaml'
            ));
          }
        } else if (fs.existsSync(serverPy)) {
          // MCP server without toolkit.yaml - create component from folder
          toolkits.push({
            id: generateComponentId('toolkit', entry),
            name: entry,
            type: 'toolkit',
            path: path.relative(baseDir, entryPath),
            configFile: 'server.py',
            status: 'available',
            toolkitKind: 'mcp',
            description: `MCP Server: ${entry}`,
            config: { serverPath: path.relative(baseDir, serverPy) },
            dependencies: [],
          });
        }
      }
    }
  }
  
  // Also scan tools/openapi for OpenAPI specs that can be used as toolkits
  const openApiDir = path.join(baseDir, 'tools', 'openapi');
  if (fs.existsSync(openApiDir)) {
    const files = fs.readdirSync(openApiDir);
    for (const file of files) {
      if (!file.endsWith('.yaml') && !file.endsWith('.yml')) continue;
      
      const filePath = path.join(openApiDir, file);
      const config = parseYamlFile(filePath);
      
      if (isOpenAPISpec(config)) {
        const name = file.replace(/\.ya?ml$/, '');
        toolkits.push({
          id: generateComponentId('toolkit', name),
          name,
          type: 'toolkit',
          path: path.relative(baseDir, filePath),
          configFile: file,
          status: 'available',
          toolkitKind: 'openapi',
          description: config?.info?.description as string || `OpenAPI: ${name}`,
          config: { 
            openApiVersion: config?.openapi || config?.swagger,
            title: config?.info?.title,
          },
          dependencies: [],
        });
      }
    }
  }
  
  // Scan tools/langflow for Langflow JSON exports
  const langflowDir = path.join(baseDir, 'tools', 'langflow');
  if (fs.existsSync(langflowDir)) {
    const files = fs.readdirSync(langflowDir);
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      
      const filePath = path.join(langflowDir, file);
      try {
        const content = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        
        if (isLangflowExport(content)) {
          const name = file.replace('.json', '');
          toolkits.push({
            id: generateComponentId('toolkit', name),
            name,
            type: 'toolkit',
            path: path.relative(baseDir, filePath),
            configFile: file,
            status: 'available',
            toolkitKind: 'langflow',
            description: content.description || `Langflow: ${name}`,
            config: { langflowExport: true },
            dependencies: [],
          });
        }
      } catch (error) {
        console.error(`Failed to parse Langflow JSON: ${filePath}`, error);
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

    // Get git information
    const gitInfo = getGitInfo(folderPath);

    // Create repository object
    const repository: Repository = {
      id: Buffer.from(folderPath).toString('base64'),
      name: path.basename(folderPath),
      path: folderPath,
      type: 'local',
      branch: gitInfo.branch || undefined,
      remoteUrl: gitInfo.remoteUrl || undefined,
      hasChanges: gitInfo.hasChanges,
      aheadBehind: gitInfo.aheadBehind,
      addedAt: new Date().toISOString(),
      lastScanned: new Date().toISOString(),
      components,
    };

    return NextResponse.json({
      success: true,
      data: repository,
      gitInfo: gitInfo.isGitRepo ? gitInfo : undefined,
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
