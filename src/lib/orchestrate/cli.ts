/**
 * CLI Utilities for Local Orchestrate Environments
 * 
 * Local ADK environments don't fully support the REST API for listing/managing
 * some component types (tools, toolkits, connections). This module provides
 * CLI-based alternatives using the `orchestrate` command.
 * 
 * Uses -v (verbose) flag to get complete JSON output for tools, agents, and toolkits.
 */

import { exec, execSync } from 'child_process';
import { existsSync } from 'fs';
import { promisify } from 'util';
import { homedir } from 'os';
import { join } from 'path';

const execAsyncRaw = promisify(exec);

// Logger
const log = {
  info: (msg: string) => console.log(`[CLI] ${msg}`),
  warn: (msg: string) => console.warn(`[CLI] ${msg}`),
  error: (msg: string, err?: unknown) => console.error(`[CLI] ${msg}`, err || ''),
};

// ============================================================================
// CLI Path Resolution
// ============================================================================

// Common paths where orchestrate CLI might be installed (matches electron/main.js)
const COMMON_CLI_PATHS = [
  '/usr/local/bin/orchestrate',
  '/opt/homebrew/bin/orchestrate',
  '/usr/bin/orchestrate',
  join(homedir(), '.local', 'bin', 'orchestrate'),
  join(homedir(), 'bin', 'orchestrate'),
  join(homedir(), '.orchestrate', 'bin', 'orchestrate'),
];

// Additional directories to include in PATH when running CLI commands
const EXTRA_PATH_DIRS = [
  '/usr/local/bin',
  '/opt/homebrew/bin',
  join(homedir(), '.local', 'bin'),
  join(homedir(), 'bin'),
  join(homedir(), '.orchestrate', 'bin'),
];

// Cache the resolved CLI path
let cachedCliPath: string | null = null;

/**
 * Find the full path to the orchestrate CLI binary.
 * Checks common installation locations and falls back to `which`.
 */
function findOrchestrateCLI(): string | null {
  if (cachedCliPath) return cachedCliPath;

  // Check common paths directly
  for (const cliPath of COMMON_CLI_PATHS) {
    try {
      if (existsSync(cliPath)) {
        log.info(`Found orchestrate CLI at: ${cliPath}`);
        cachedCliPath = cliPath;
        return cliPath;
      }
    } catch {
      // ignore
    }
  }

  // Fallback: try `which` with an extended PATH
  try {
    const extendedPath = buildExtendedPath();
    const result = execSync('which orchestrate', {
      env: { ...process.env, PATH: extendedPath },
      timeout: 5000,
    }).toString().trim();
    if (result) {
      log.info(`Found orchestrate CLI via which: ${result}`);
      cachedCliPath = result;
      return result;
    }
  } catch {
    // ignore
  }

  log.warn('orchestrate CLI not found in any known location');
  return null;
}

/**
 * Build an extended PATH that includes common CLI install directories.
 * This ensures the `orchestrate` command is found even in packaged Electron apps
 * where the inherited PATH is minimal.
 */
function buildExtendedPath(): string {
  const currentPath = process.env.PATH || '';
  const dirs = new Set(currentPath.split(':').filter(Boolean));
  for (const dir of EXTRA_PATH_DIRS) {
    dirs.add(dir);
  }
  return Array.from(dirs).join(':');
}

/**
 * Execute a CLI command with proper PATH resolution.
 * Uses the full CLI path when available and always extends PATH.
 * 
 * Exported so that other modules (transfer, import-cli, export-cli)
 * can run `orchestrate` CLI commands with correct PATH in packaged apps.
 */
export function execAsync(command: string, options: { timeout?: number; env?: NodeJS.ProcessEnv } = {}) {
  const cliPath = findOrchestrateCLI();
  
  // Replace bare `orchestrate` with full path if found
  const resolvedCommand = cliPath
    ? command.replace(/^orchestrate\b/, cliPath)
    : command;
  
  const extendedPath = buildExtendedPath();

  log.info(`Executing: ${resolvedCommand}`);

  // Merge caller's env with extended PATH
  const mergedEnv = { ...process.env, ...options.env, PATH: extendedPath };

  return execAsyncRaw(resolvedCommand, {
    ...options,
    env: mergedEnv,
  });
}

// Tool interface matching the REST API response
export interface CliTool {
  id?: string;
  name: string;
  display_name?: string;
  description: string;
  kind?: string;
  app_id?: string;
  connection?: string;
  toolkit_id?: string;
  input_schema?: Record<string, unknown>;
  output_schema?: Record<string, unknown>;
  createdOn?: string;
  updatedAt?: string;
  createdBy?: string;
}

// Toolkit interface
export interface CliToolkit {
  id?: string;
  name: string;
  description: string;
  kind?: string;
  tools_count?: number;
  tools?: string[];
  mcp?: Record<string, unknown>;
  createdOn?: string;
  updatedAt?: string;
}

// Connection interface - matches CLI verbose JSON output
export interface CliConnection {
  connection_id?: string;
  app_id: string;
  name: string;
  security_scheme?: string | null;
  auth_type?: string | null;
  environment?: string;
  preference?: string | null;
  credentials_entered?: boolean;
  // Legacy fields for table parsing
  kind?: string;
  status?: string;
  environments?: Record<string, unknown>;
}

// Agent interface matching the REST API response
export interface CliAgent {
  id?: string;
  name: string;
  display_name?: string;
  description: string;
  kind?: string;
  llm?: string;
  style?: string;
  instructions?: string;
  tools?: string[];
  collaborators?: string[];
  knowledge_base?: unknown[];
  createdOn?: string;
  updatedAt?: string;
  createdBy?: string;
}

/**
 * Parse CLI table output to extract rows (fallback for non-JSON output)
 */
function parseCliTableOutput(output: string): string[][] {
  const rows: string[][] = [];
  const lines = output.split('\n');
  
  for (const line of lines) {
    if (line.startsWith('│')) {
      const cells = line.split('│')
        .slice(1, -1)
        .map(c => c.trim());
      
      if (cells.length > 0 && cells[0]) {
        rows.push(cells);
      }
    }
  }
  
  return rows;
}

/**
 * Try to parse JSON from CLI output
 * CLI verbose output returns JSON format
 */
function parseJsonOutput<T>(output: string): T[] | null {
  try {
    // Try to find JSON array in the output
    const jsonMatch = output.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as T[];
    }
    
    // Try parsing the whole output as JSON
    const parsed = JSON.parse(output);
    if (Array.isArray(parsed)) {
      return parsed as T[];
    }
    
    // If it's an object with a data/items/tools property, extract that
    if (parsed.data && Array.isArray(parsed.data)) {
      return parsed.data as T[];
    }
    if (parsed.items && Array.isArray(parsed.items)) {
      return parsed.items as T[];
    }
    if (parsed.tools && Array.isArray(parsed.tools)) {
      return parsed.tools as T[];
    }
    if (parsed.agents && Array.isArray(parsed.agents)) {
      return parsed.agents as T[];
    }
    if (parsed.toolkits && Array.isArray(parsed.toolkits)) {
      return parsed.toolkits as T[];
    }
    
    return null;
  } catch {
    return null;
  }
}

/**
 * List tools using CLI with verbose flag for full JSON details
 */
export async function listToolsCli(): Promise<CliTool[]> {
  try {
    // Use -v flag for verbose JSON output
    const command = 'orchestrate tools list -v';
    log.info(`Running: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
    
    if (stderr && !stderr.includes('WARNING') && !stderr.includes('[INFO]')) {
      log.warn(`tools list stderr: ${stderr}`);
    }
    
    // Try to parse as JSON first
    const jsonTools = parseJsonOutput<CliTool>(stdout);
    if (jsonTools && jsonTools.length > 0) {
      log.info(`Found ${jsonTools.length} tools (JSON): ${jsonTools.map(t => t.name).join(', ')}`);
      return jsonTools;
    }
    
    // Fallback to table parsing if JSON parsing fails
    log.warn('JSON parsing failed, falling back to table parsing');
    const rows = parseCliTableOutput(stdout);
    const tools: CliTool[] = rows.map(row => ({
      name: row[0] || '',
      description: row[1] || '',
      kind: row[2] || 'python',
      app_id: row[3] || undefined,
      connection: row[4] || undefined,
    })).filter(t => t.name);
    
    log.info(`Found ${tools.length} tools (table): ${tools.map(t => t.name).join(', ')}`);
    return tools;
  } catch (error) {
    const execError = error as { stdout?: string; stderr?: string; message?: string };
    log.warn(`tools list failed: ${execError.message}`);
    
    if (execError.stdout) {
      const jsonTools = parseJsonOutput<CliTool>(execError.stdout);
      if (jsonTools) return jsonTools;
      
      const rows = parseCliTableOutput(execError.stdout);
      return rows.map(row => ({
        name: row[0] || '',
        description: row[1] || '',
        kind: row[2] || 'python',
      })).filter(t => t.name);
    }
    return [];
  }
}

/**
 * List toolkits using CLI with verbose flag for full JSON details
 */
export async function listToolkitsCli(): Promise<CliToolkit[]> {
  try {
    // Use -v flag for verbose JSON output
    const command = 'orchestrate toolkits list -v';
    log.info(`Running: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
    
    if (stderr && !stderr.includes('WARNING') && !stderr.includes('[INFO]')) {
      log.warn(`toolkits list stderr: ${stderr}`);
    }
    
    // Try to parse as JSON first
    const jsonToolkits = parseJsonOutput<CliToolkit>(stdout);
    if (jsonToolkits && jsonToolkits.length > 0) {
      log.info(`Found ${jsonToolkits.length} toolkits (JSON): ${jsonToolkits.map(t => t.name).join(', ')}`);
      return jsonToolkits;
    }
    
    // Fallback to table parsing
    log.warn('JSON parsing failed, falling back to table parsing');
    const rows = parseCliTableOutput(stdout);
    const toolkits: CliToolkit[] = rows.map(row => ({
      name: row[0] || '',
      description: row[1] || '',
      kind: row[2] || undefined,
      tools_count: row[3] ? parseInt(row[3]) : undefined,
    })).filter(t => t.name);
    
    log.info(`Found ${toolkits.length} toolkits (table): ${toolkits.map(t => t.name).join(', ')}`);
    return toolkits;
  } catch (error) {
    const execError = error as { stdout?: string; stderr?: string; message?: string };
    log.warn(`toolkits list failed: ${execError.message}`);
    
    if (execError.stdout) {
      const jsonToolkits = parseJsonOutput<CliToolkit>(execError.stdout);
      if (jsonToolkits) return jsonToolkits;
      
      const rows = parseCliTableOutput(execError.stdout);
      return rows.map(row => ({
        name: row[0] || '',
        description: row[1] || '',
      })).filter(t => t.name);
    }
    return [];
  }
}

/**
 * List connections using CLI
 * Note: connections list may not have -v flag, uses table parsing
 */
export async function listConnectionsCli(): Promise<CliConnection[]> {
  try {
    // Try with -v flag first
    let command = 'orchestrate connections list -v';
    log.info(`Running: ${command}`);
    
    let stdout: string;
    let stderr: string;
    
    try {
      const result = await execAsync(command, { timeout: 30000 });
      stdout = result.stdout;
      stderr = result.stderr;
    } catch {
      // If -v fails, try without it
      command = 'orchestrate connections list';
      log.info(`Retrying without -v: ${command}`);
      const result = await execAsync(command, { timeout: 30000 });
      stdout = result.stdout;
      stderr = result.stderr;
    }
    
    if (stderr && !stderr.includes('WARNING') && !stderr.includes('[INFO]')) {
      log.warn(`connections list stderr: ${stderr}`);
    }
    
    // Check for "No connections found" message
    if (stdout.includes('No connections found')) {
      log.info('No connections found');
      return [];
    }
    
    // Try JSON parsing first
    const jsonConnections = parseJsonOutput<CliConnection>(stdout);
    if (jsonConnections && jsonConnections.length > 0) {
      log.info(`Found ${jsonConnections.length} connections (JSON): ${jsonConnections.map(c => c.app_id).join(', ')}`);
      return jsonConnections;
    }
    
    // Fallback to table parsing
    const rows = parseCliTableOutput(stdout);
    const connections: CliConnection[] = rows.map(row => ({
      app_id: row[0] || '',
      name: row[0] || '',
      kind: row[1] || undefined,
      status: row[2] || undefined,
    })).filter(c => c.app_id);
    
    log.info(`Found ${connections.length} connections (table): ${connections.map(c => c.app_id).join(', ')}`);
    return connections;
  } catch (error) {
    const execError = error as { stdout?: string; stderr?: string; message?: string };
    log.warn(`connections list failed: ${execError.message}`);
    
    if (execError.stdout) {
      if (execError.stdout.includes('No connections found')) {
        return [];
      }
      const jsonConnections = parseJsonOutput<CliConnection>(execError.stdout);
      if (jsonConnections) return jsonConnections;
      
      const rows = parseCliTableOutput(execError.stdout);
      return rows.map(row => ({
        app_id: row[0] || '',
        name: row[0] || '',
      })).filter(c => c.app_id);
    }
    return [];
  }
}

/**
 * List agents using CLI with verbose flag for full JSON details
 */
export async function listAgentsCli(): Promise<CliAgent[]> {
  try {
    // Use -v flag for verbose JSON output
    const command = 'orchestrate agents list -v';
    log.info(`Running: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
    
    if (stderr && !stderr.includes('WARNING') && !stderr.includes('[INFO]')) {
      log.warn(`agents list stderr: ${stderr}`);
    }
    
    // Try to parse as JSON first
    const jsonAgents = parseJsonOutput<CliAgent>(stdout);
    if (jsonAgents && jsonAgents.length > 0) {
      log.info(`Found ${jsonAgents.length} agents (JSON): ${jsonAgents.map(a => a.name).join(', ')}`);
      return jsonAgents;
    }
    
    // Fallback to table parsing
    log.warn('JSON parsing failed, falling back to table parsing');
    const rows = parseCliTableOutput(stdout);
    const agents: CliAgent[] = rows.map(row => ({
      name: row[0] || '',
      description: row[1] || '',
      kind: row[2] || 'native',
      llm: row[3] || undefined,
      style: row[4] || undefined,
    })).filter(a => a.name);
    
    log.info(`Found ${agents.length} agents (table): ${agents.map(a => a.name).join(', ')}`);
    return agents;
  } catch (error) {
    const execError = error as { stdout?: string; stderr?: string; message?: string };
    log.warn(`agents list failed: ${execError.message}`);
    
    if (execError.stdout) {
      const jsonAgents = parseJsonOutput<CliAgent>(execError.stdout);
      if (jsonAgents) return jsonAgents;
      
      const rows = parseCliTableOutput(execError.stdout);
      return rows.map(row => ({
        name: row[0] || '',
        description: row[1] || '',
      })).filter(a => a.name);
    }
    return [];
  }
}

/**
 * Get component names only (for validation/conflict detection)
 */
export async function listComponentNamesCli(type: 'tools' | 'toolkits' | 'connections' | 'agents'): Promise<string[]> {
  switch (type) {
    case 'tools':
      return (await listToolsCli()).map(t => t.name);
    case 'toolkits':
      return (await listToolkitsCli()).map(t => t.name);
    case 'connections':
      return (await listConnectionsCli()).map(c => c.app_id);
    case 'agents':
      return (await listAgentsCli()).map(a => a.name);
    default:
      return [];
  }
}

/**
 * Check if CLI is available
 */
export async function isCliAvailable(): Promise<boolean> {
  try {
    // findOrchestrateCLI() checks common paths; execAsync extends PATH
    await execAsync('orchestrate --version', { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * Clear the cached CLI path (useful when environment changes)
 */
export function clearCliPathCache(): void {
  cachedCliPath = null;
}
