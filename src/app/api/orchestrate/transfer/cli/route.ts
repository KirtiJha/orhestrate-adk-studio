/**
 * API Route: Transfer via CLI
 * POST /api/orchestrate/transfer/cli
 * 
 * Performs a complete CLI-based transfer of a component:
 * 1. Activates SOURCE CLI environment
 * 2. Exports component using CLI (agents/tools export as ZIP with source files)
 * 3. Extracts ZIP if needed
 * 4. Activates TARGET CLI environment
 * 5. Imports using the same logic as the repository import-cli route
 * 
 * This matches the repository import approach exactly:
 * - Agents: `orchestrate agents export` → ZIP → extract → `orchestrate agents import`
 * - Tools: `orchestrate tools export` → ZIP → extract → `orchestrate tools import -k python/openapi -f <file> -r <requirements.txt> -a <app_id>`
 * - Toolkits: `orchestrate toolkits export` → YAML → `orchestrate toolkits import -f <file>`
 * - Connections: REST API export → YAML → `orchestrate connections add` + `orchestrate connections configure`
 * 
 * Import order must be: connections(1) → tools(2) → toolkits(3) → agents(4)
 */

import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as fsp from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import * as yaml from 'yaml';
import { execAsync } from '@/lib/orchestrate/cli';
import { OrchestrateClient } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

// Logger utility
const log = {
  info: (msg: string) => console.log(`[Transfer-CLI] ${msg}`),
  error: (msg: string, error?: unknown) => {
    if (error !== undefined) {
      console.error(`[Transfer-CLI] ${msg}`, error);
    } else {
      console.error(`[Transfer-CLI] ${msg}`);
    }
  },
  warn: (msg: string) => console.warn(`[Transfer-CLI] ${msg}`),
};

interface TransferCliRequest {
  componentType: 'agent' | 'tool' | 'flow' | 'toolkit' | 'connection';
  componentName: string;
  componentId: string;
  /** For agents: 'native' | 'external' */
  agentKind?: string;
  /** For tools: 'python' | 'openapi' | 'mcp' */
  toolKind?: string;
  /** Conflict handling */
  conflictAction?: 'replace' | 'skip';
}

// =============================================================================
// CLI ENVIRONMENT MANAGEMENT
// =============================================================================

async function findMatchingCliEnvironment(apiEndpoint: string): Promise<string | null> {
  try {
    const { stdout } = await execAsync('orchestrate env list', { timeout: 10000 });
    
    const normalizedTarget = apiEndpoint
      .replace(/\/+$/, '')
      .replace(/\/api\/v1$/, '')
      .toLowerCase();
    
    const lines = stdout.split('\n').filter(line => line.trim());
    
    for (const line of lines) {
      const match = line.match(/^\s*(\S+)\s+(https?:\/\/[^\s]+)/);
      if (match) {
        const envName = match[1];
        let envUrl = match[2].replace(/\s*\(active\)\s*$/, '').trim();
        
        const isTruncated = envUrl.includes('…') || envUrl.endsWith('...');
        if (isTruncated) {
          envUrl = envUrl.replace(/…$/, '').replace(/\.\.\.$/, '');
        }
        
        const normalizedEnvUrl = envUrl
          .replace(/\/+$/, '')
          .replace(/\/api\/v1$/, '')
          .toLowerCase();
        
        if (isTruncated) {
          if (normalizedTarget.startsWith(normalizedEnvUrl)) return envName;
        } else {
          if (normalizedTarget === normalizedEnvUrl ||
              normalizedTarget.startsWith(normalizedEnvUrl) ||
              normalizedEnvUrl.startsWith(normalizedTarget)) return envName;
        }
      }
    }
    
    return null;
  } catch (error) {
    log.error('Failed to list CLI environments:', error);
    return null;
  }
}

async function activateCliEnvironment(envName: string, apiKey?: string): Promise<{ success: boolean; error?: string }> {
  try {
    let command = `orchestrate env activate ${envName}`;
    if (apiKey) command += ` --api-key "${apiKey}"`;
    await execAsync(command, { timeout: 30000 });
    log.info(`Activated CLI environment: ${envName}`);
    return { success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    log.error(`Failed to activate CLI environment '${envName}':`, error);
    return { success: false, error: errorMsg };
  }
}

// =============================================================================
// ZIP EXTRACTION
// =============================================================================

async function extractZip(zipPath: string, destDir: string): Promise<string> {
  const tempDir = `${destDir}_temp`;
  await fsp.mkdir(tempDir, { recursive: true });
  
  // CIO-exported ZIPs may contain absolute paths (//agent_ready_tools/, /connections/, etc.)
  // unzip strips these and writes warnings to stderr, returning exit code 1
  // The extraction still succeeds, so we tolerate exit code 1
  try {
    await execAsync(`unzip -o "${zipPath}" -d "${tempDir}"`, { timeout: 60000 });
  } catch (unzipError: unknown) {
    const err = unzipError as { code?: number; stdout?: string; stderr?: string };
    if (err.code === 1 && err.stderr && err.stderr.includes('stripped absolute path spec')) {
      log.info(`Unzip completed with warnings (absolute path specs stripped) — extraction succeeded`);
    } else {
      throw unzipError;
    }
  }
  
  const entries = await fsp.readdir(tempDir);
  const nonHiddenEntries = entries.filter(e => !e.startsWith('.'));
  
  if (nonHiddenEntries.length === 1) {
    const singleEntry = path.join(tempDir, nonHiddenEntries[0]);
    const stat = await fsp.stat(singleEntry);
    
    if (stat.isDirectory()) {
      await fsp.mkdir(destDir, { recursive: true });
      const nestedEntries = await fsp.readdir(singleEntry);
      for (const entry of nestedEntries) {
        await fsp.rename(path.join(singleEntry, entry), path.join(destDir, entry));
      }
      await fsp.rm(tempDir, { recursive: true, force: true });
      return destDir;
    }
  }
  
  await fsp.rm(destDir, { recursive: true, force: true }).catch(() => {});
  await fsp.rename(tempDir, destDir);
  return destDir;
}

// =============================================================================
// DELETE FUNCTIONS (for replace conflict action)
// =============================================================================

async function deleteComponentCli(type: string, name: string, kind?: string): Promise<void> {
  try {
    let command: string;
    switch (type) {
      case 'agent':
        command = `orchestrate agents remove --name "${name}" --kind ${kind || 'native'}`;
        break;
      case 'flow':
      case 'tool':
        command = `orchestrate tools remove -n "${name}"`;
        break;
      case 'toolkit':
        command = `orchestrate toolkits remove -n "${name}"`;
        break;
      case 'connection':
        command = `orchestrate connections remove --app-id "${name}"`;
        break;
      default:
        throw new Error(`Unknown type: ${type}`);
    }
    log.info(`Deleting for replace: ${command}`);
    await execAsync(command, { timeout: 30000 });
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (!msg.includes('not found') && !msg.includes('does not exist')) {
      throw error;
    }
    log.info(`${type} "${name}" not found for delete, proceeding with import`);
  }
}

// =============================================================================
// EXPORT: CLI-based export from source environment
// =============================================================================

async function exportAgentCli(name: string, kind: string, outputDir: string): Promise<string> {
  const outputFile = path.join(outputDir, `${name}.zip`);
  const command = `orchestrate agents export -n "${name}" -k ${kind} -o "${outputFile}"`;
  log.info(`Exporting agent: ${command}`);
  await execAsync(command, { timeout: 120000 });
  
  if (!fs.existsSync(outputFile)) {
    throw new Error(`Agent export file not created: ${outputFile}`);
  }
  
  // Extract ZIP
  const extractDir = path.join(outputDir, `${name}_extracted`);
  const extractedPath = await extractZip(outputFile, extractDir);
  log.info(`Agent extracted to: ${extractedPath}`);
  return extractedPath;
}

async function exportToolCli(name: string, outputDir: string): Promise<string> {
  const outputFile = path.join(outputDir, `${name}.zip`);
  const command = `orchestrate tools export -n "${name}" -o "${outputFile}"`;
  log.info(`Exporting tool: ${command}`);
  await execAsync(command, { timeout: 120000 });
  
  if (!fs.existsSync(outputFile)) {
    throw new Error(`Tool export file not created: ${outputFile}`);
  }
  
  // Extract ZIP
  const extractDir = path.join(outputDir, `${name}_extracted`);
  const extractedPath = await extractZip(outputFile, extractDir);
  log.info(`Tool extracted to: ${extractedPath}`);
  return extractedPath;
}

async function exportToolkitCli(name: string, outputDir: string): Promise<string> {
  const outputFile = path.join(outputDir, `${name}.yaml`);
  const command = `orchestrate toolkits export --name "${name}" -o "${outputFile}"`;
  log.info(`Exporting toolkit: ${command}`);
  await execAsync(command, { timeout: 60000 });
  
  if (!fs.existsSync(outputFile)) {
    throw new Error(`Toolkit export file not created: ${outputFile}`);
  }
  
  return outputFile;
}

/**
 * Export connection via CLI (`orchestrate connections export -a <app_id> -o <file>`)
 * Falls back to REST API if CLI export fails
 */
async function exportConnectionCli(
  componentId: string,
  name: string,
  outputDir: string,
  instance: OrchestrateInstance,
): Promise<string> {
  const outputFile = path.join(outputDir, `${name}.yaml`);
  
  // Try CLI export first
  try {
    const command = `orchestrate connections export -a "${name}" -o "${outputFile}"`;
    log.info(`Exporting connection via CLI: ${command}`);
    await execAsync(command, { timeout: 30000 });
    
    if (fs.existsSync(outputFile)) {
      return outputFile;
    }
  } catch (err) {
    log.warn(`CLI connection export failed, falling back to REST: ${err instanceof Error ? err.message : err}`);
  }
  
  // Fallback: export via REST API
  const client = new OrchestrateClient(instance);
  
  // Try getConnection by app_id first, then list and find by name
  let connection: Record<string, unknown> | undefined;
  try {
    connection = await client.getConnection(name) as unknown as Record<string, unknown>;
  } catch {
    const all = await client.listConnections();
    connection = (all as unknown as Array<Record<string, unknown>>).find(
      c => c.name === name || c.app_id === name
    );
  }
  
  if (!connection) {
    throw new Error(`Connection "${name}" not found in source environment`);
  }

  // Build YAML
  const connData: Record<string, unknown> = {
    app_id: connection.app_id || name,
    name: connection.name || name,
  };
  
  if (connection.description) connData.description = connection.description;
  if (connection.kind) connData.kind = connection.kind;
  
  const yamlContent = yaml.stringify(connData);
  await fsp.writeFile(outputFile, yamlContent, 'utf-8');
  log.info(`Connection exported to YAML (via REST fallback): ${outputFile}`);
  return outputFile;
}

// =============================================================================
// IMPORT: CLI-based import to target environment
// (Matching the logic from /api/repositories/import-cli/route.ts)
// =============================================================================

async function importAgentCli(exportedPath: string): Promise<string> {
  // Look for agent YAML file in extracted folder
  const agentYaml = findFileByPattern(exportedPath, /\.(yaml|yml)$/, ['agent', 'spec']);
  
  if (!agentYaml) {
    // If it's a single YAML file (not a directory), use it directly
    if (exportedPath.endsWith('.yaml') || exportedPath.endsWith('.yml')) {
      // Normalize agent kind in YAML before import
      const content = await fsp.readFile(exportedPath, 'utf-8');
      const normalizedPath = await normalizeAgentYaml(content, exportedPath);
      const command = `orchestrate agents import -f "${normalizedPath}"`;
      log.info(`Importing agent: ${command}`);
      const { stdout } = await execAsync(command, { timeout: 60000 });
      return stdout;
    }
    throw new Error(`No agent YAML found in: ${exportedPath}`);
  }
  
  // Normalize agent kind before import
  const content = await fsp.readFile(agentYaml, 'utf-8');
  const normalizedPath = await normalizeAgentYaml(content, agentYaml);
  
  const command = `orchestrate agents import -f "${normalizedPath}"`;
  log.info(`Importing agent: ${command}`);
  const { stdout } = await execAsync(command, { timeout: 60000 });
  return stdout;
}

/**
 * Normalize agent YAML — CIO API may export kind: 'agent' but CLI expects 'native'/'external'
 */
async function normalizeAgentYaml(yamlContent: string, filePath: string): Promise<string> {
  try {
    const parsed = yaml.parse(yamlContent);
    let modified = false;

    // Normalize agent kind — CIO may export kind: 'agent' but CLI expects 'native'/'external'
    const validKinds = ['native', 'external'];
    if (parsed.kind && !validKinds.includes(parsed.kind)) {
      log.info(`Normalizing agent kind from "${parsed.kind}" to "native"`);
      parsed.kind = 'native';
      modified = true;
    }

    // Normalize tool references — strip CIO hash suffixes from tool names
    // CIO names: "get_benefits_plan_6315e" → local name: "get_benefits_plan"
    if (Array.isArray(parsed.tools)) {
      const normalizedTools = parsed.tools.map((tool: string | { name?: string }) => {
        if (typeof tool === 'string') {
          const normalized = tool.replace(/_[a-f0-9]{5,}$/, '');
          if (normalized !== tool) {
            log.info(`Normalizing tool reference: "${tool}" → "${normalized}"`);
            modified = true;
          }
          return normalized;
        }
        if (tool && typeof tool === 'object' && typeof tool.name === 'string') {
          const normalized = tool.name.replace(/_[a-f0-9]{5,}$/, '');
          if (normalized !== tool.name) {
            log.info(`Normalizing tool reference: "${tool.name}" → "${normalized}"`);
            tool.name = normalized;
            modified = true;
          }
        }
        return tool;
      });
      parsed.tools = normalizedTools;
    }

    if (modified) {
      await fsp.writeFile(filePath, yaml.stringify(parsed), 'utf-8');
      log.info(`Agent YAML normalized and saved: ${filePath}`);
    }
  } catch {
    // If YAML parsing fails, proceed without normalization
  }
  return filePath;
}

async function importToolCli(exportedPath: string, toolName: string): Promise<string> {
  // CIO tool names often have a hash suffix (e.g., "get_benefits_plan_6315e")
  // Strip it to match the actual source file name (e.g., "get_benefits_plan.py")
  const baseToolName = toolName.replace(/_[a-f0-9]{5,}$/, '');
  log.info(`Tool file search: name="${toolName}", baseName="${baseToolName}"`);

  let toolFile: string | null = null;
  let requirementsFile: string | null = null;
  let packageRoot: string | null = null;
  let toolKind = 'python';
  
  if (fs.statSync(exportedPath).isDirectory()) {
    // Search for the tool's Python file using base name (without CIO hash)
    // This avoids matching utility files like tool_response.py
    toolFile = findToolPythonFile(exportedPath, baseToolName, toolName);
    
    // Search for requirements.txt
    requirementsFile = findRequirementsFile(exportedPath);
    packageRoot = exportedPath;
    
    // Check if it's an OpenAPI tool (look for .json/.yaml spec files)
    const specFile = findFileByPattern(exportedPath, /\.(json|yaml|yml)$/, ['openapi', 'spec', 'swagger']);
    if (specFile && !toolFile) {
      toolFile = specFile;
      toolKind = 'openapi';
    }
    
    if (!toolFile) {
      throw new Error(`No tool source file found in: ${exportedPath}`);
    }
  } else {
    // Single file
    toolFile = exportedPath;
    if (exportedPath.endsWith('.py')) toolKind = 'python';
    else if (exportedPath.endsWith('.yaml') || exportedPath.endsWith('.yml') || exportedPath.endsWith('.json')) toolKind = 'openapi';
  }
  
  // Extract app_ids from the tool's source code (matching import-cli logic)
  const appIds = await extractAppIds(toolFile, exportedPath);
  
  // Ensure required connections are configured before importing
  const IBM_SUFFIX = '_ibm_184bdbd3';
  const uniqueAppIds = [...new Set(appIds)].filter(id => !id.endsWith(IBM_SUFFIX));
  
  for (const appId of uniqueAppIds) {
    await ensureConnectionConfigured(appId);
  }
  
  // Build import command
  let command = `orchestrate tools import -k ${toolKind} -f "${toolFile}"`;
  
  if (requirementsFile) {
    command += ` -r "${requirementsFile}"`;
    log.info(`Using requirements file: ${requirementsFile}`);
  }
  
  if (packageRoot && fs.existsSync(packageRoot)) {
    command += ` -p "${packageRoot}"`;
    log.info(`Using package root: ${packageRoot}`);
  }
  
  for (const appId of uniqueAppIds) {
    command += ` -a "${appId}"`;
  }
  
  log.info(`Importing tool: ${command}`);
  const { stdout } = await execAsync(command, { timeout: 60000 });
  
  // Detect "No valid tools found" warning — CLI returns exit 0 but nothing was imported
  if (stdout.includes('No valid') && stdout.includes('No tools have been imported')) {
    throw new Error(`Tool import failed: no valid tool definitions found in ${toolFile}. The file may not contain @tool decorated functions.`);
  }
  
  return stdout;
}

async function importToolkitCli(exportedPath: string): Promise<string> {
  const command = `orchestrate toolkits import -f "${exportedPath}"`;
  log.info(`Importing toolkit: ${command}`);
  const { stdout } = await execAsync(command, { timeout: 60000 });
  return stdout;
}

async function importConnectionCli(exportedPath: string, componentName: string): Promise<string> {
  // Read the YAML to extract app_id and kind
  const yamlContent = await fsp.readFile(exportedPath, 'utf-8');
  const parsed = yaml.parse(yamlContent);
  
  const appId = (parsed.app_id as string) || componentName;
  
  // Strip IBM suffix for local ADK
  const IBM_SUFFIX = '_ibm_184bdbd3';
  const isIbmSuffixed = appId.endsWith(IBM_SUFFIX);
  const effectiveAppId = isIbmSuffixed ? appId.slice(0, -IBM_SUFFIX.length) : appId;
  
  // Infer connection kind
  let connectionKind = (parsed.kind as string) || '';
  if (!connectionKind || connectionKind === 'connection') {
    connectionKind = inferConnectionKind(effectiveAppId);
  }
  
  log.info(`Importing connection "${effectiveAppId}" with kind "${connectionKind}"`);
  
  // Step 1: Add the connection
  try {
    await execAsync(`orchestrate connections add -a "${effectiveAppId}"`, { timeout: 30000 });
    log.info(`Connection "${effectiveAppId}" added`);
  } catch (addErr) {
    const msg = addErr instanceof Error ? addErr.message : '';
    if (!msg.includes('already exists') && !msg.includes('already registered')) throw addErr;
    log.info(`Connection "${effectiveAppId}" already exists`);
  }
  
  // Step 2: Configure for draft environment
  try {
    await execAsync(`orchestrate connections configure -a "${effectiveAppId}" --env draft --type team --kind ${connectionKind}`, { timeout: 30000 });
    log.info(`Connection "${effectiveAppId}" configured`);
  } catch (configErr) {
    log.warn(`Connection configure warning: ${configErr instanceof Error ? configErr.message : configErr}`);
  }
  
  return `Connection "${effectiveAppId}" created and configured. Credentials must be set manually.`;
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

function inferConnectionKind(appId: string): string {
  const lower = appId.toLowerCase();
  if (lower.includes('oauth')) {
    if (lower.includes('client_cred')) return 'oauth_auth_client_credentials_flow';
    if (lower.includes('on_behalf')) return 'oauth_auth_on_behalf_of_flow';
    return 'oauth_auth_code_flow';
  }
  if (lower.includes('bearer')) return 'bearer';
  if (lower.includes('api_key') || lower.includes('apikey')) return 'api_key';
  if (lower.includes('key_value') || lower.includes('keyvalue')) return 'key_value';
  if (lower.includes('basic')) return 'basic';
  return 'key_value'; // Default fallback
}

async function ensureConnectionConfigured(appId: string): Promise<void> {
  const kind = inferConnectionKind(appId);
  
  try {
    await execAsync(`orchestrate connections add -a "${appId}"`, { timeout: 15000 });
    log.info(`Connection "${appId}" added`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (!msg.includes('already exists') && !msg.includes('already registered')) {
      log.warn(`Could not add connection "${appId}": ${msg}`);
    }
  }
  
  try {
    await execAsync(`orchestrate connections configure -a "${appId}" --env draft --type team --kind ${kind}`, { timeout: 15000 });
    log.info(`Connection "${appId}" configured with kind: ${kind}`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (!msg.includes('already configured')) {
      log.warn(`Could not configure connection "${appId}": ${msg}`);
    }
  }
}

/**
 * Extract app_ids from tool's Python source code
 * Matching the logic in import-cli/route.ts
 */
async function extractAppIds(toolFile: string, baseDir: string): Promise<string[]> {
  if (!toolFile.endsWith('.py')) return [];
  
  const appIds: string[] = [];
  
  try {
    const content = await fsp.readFile(toolFile, 'utf-8');
    const toolDir = path.dirname(toolFile);
    
    // Pattern 1: app_id="xxx" or app_id='xxx'
    const appIdMatches = content.matchAll(/app_id\s*=\s*["']([^"']+)["']/g);
    for (const match of appIdMatches) {
      if (match[1] && !appIds.includes(match[1])) appIds.push(match[1]);
    }
    
    // Pattern 2: published_app_id("xxx")
    const publishedMatches = content.matchAll(/published_app_id\s*\(\s*["']([^"']+)["']/g);
    for (const match of publishedMatches) {
      if (match[1] && !appIds.includes(match[1])) appIds.push(match[1]);
    }
    
    // Pattern 3: Connection constant references (e.g., ORACLE_HCM_CONNECTIONS)
    const constMatch = content.match(/expected_credentials\s*=\s*([A-Z_]+CONNECTIONS)/);
    if (constMatch && appIds.length === 0) {
      const constantName = constMatch[1];
      log.info(`Found connection constant reference: ${constantName}`);
      
      // Search for credential definition files
      const credFilenames = ['tool_credentials.py', 'credentials.py', 'connections.py'];
      const searchDirs = [toolDir];
      
      let currDir = toolDir;
      for (let i = 0; i < 5; i++) {
        currDir = path.dirname(currDir);
        if (!currDir || currDir === baseDir) break;
        searchDirs.push(currDir);
      }
      
      for (const dir of [...searchDirs, ...searchDirs.map(d => path.join(d, 'utils'))]) {
        for (const filename of credFilenames) {
          const credPath = path.join(dir, filename);
          if (fs.existsSync(credPath)) {
            try {
              const credContent = await fsp.readFile(credPath, 'utf-8');
              const constantRegex = new RegExp(`${constantName}\\s*=\\s*\\[([\\s\\S]*?)\\]`, 'm');
              const credMatch = credContent.match(constantRegex);
              
              if (credMatch) {
                const ids = [...credMatch[1].matchAll(/(?:published_app_id|app_id)\s*(?:\(|=)\s*["']([^"']+)["']/g)];
                for (const m of ids) {
                  if (m[1] && !appIds.includes(m[1])) appIds.push(m[1]);
                }
              }
            } catch { /* ignore */ }
          }
        }
      }
    }
  } catch (err) {
    log.warn(`Could not parse tool file for app_ids: ${err}`);
  }
  
  return appIds;
}

/**
 * Find the actual tool Python file in a CIO-exported tool package.
 * CIO exports tools as a package with structure:
 *   agent_ready_tools/tools/<category>/<subcategory>/<system>/<tool_name>.py
 * Plus utility files like tool_response.py, __init__.py, etc.
 * We need to find the actual tool file, not these utilities.
 */
function findToolPythonFile(dir: string, baseToolName: string, fullToolName: string): string | null {
  const EXCLUDED_FILES = new Set([
    '__init__.py', 'tool_response.py', 'setup.py', 'conftest.py',
    'error_handling.py', 'clients_enums.py',
  ]);
  
  // Collect all .py files recursively with their depth
  const allPyFiles: { filePath: string; depth: number; name: string }[] = [];
  
  function collectPyFiles(searchDir: string, depth: number) {
    if (!fs.existsSync(searchDir) || !fs.statSync(searchDir).isDirectory()) return;
    const entries = fs.readdirSync(searchDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && entry.name.endsWith('.py') && !EXCLUDED_FILES.has(entry.name)) {
        allPyFiles.push({ filePath: path.join(searchDir, entry.name), depth, name: entry.name });
      }
      if (entry.isDirectory() && !entry.name.startsWith('.') &&
          entry.name !== '__pycache__' && entry.name !== 'node_modules') {
        collectPyFiles(path.join(searchDir, entry.name), depth + 1);
      }
    }
  }
  
  collectPyFiles(dir, 0);
  
  // Priority 1: exact match on base tool name (e.g., "get_benefits_plan.py")
  const exactMatch = allPyFiles.find(f => f.name === `${baseToolName}.py`);
  if (exactMatch) {
    log.info(`Tool file found (exact match): ${exactMatch.filePath}`);
    return exactMatch.filePath;
  }
  
  // Priority 2: exact match on full tool name (with hash)
  const fullMatch = allPyFiles.find(f => f.name === `${fullToolName}.py`);
  if (fullMatch) {
    log.info(`Tool file found (full name match): ${fullMatch.filePath}`);
    return fullMatch.filePath;
  }
  
  // Priority 3: file name is contained in base tool name or vice versa
  const partialMatch = allPyFiles.find(f => {
    const nameNoExt = f.name.replace(/\.py$/, '');
    return baseToolName.includes(nameNoExt) || nameNoExt.includes(baseToolName);
  });
  if (partialMatch) {
    log.info(`Tool file found (partial match): ${partialMatch.filePath}`);
    return partialMatch.filePath;
  }
  
  // Priority 4: deepest .py file (CIO tool files are typically at the deepest level)
  if (allPyFiles.length > 0) {
    allPyFiles.sort((a, b) => b.depth - a.depth);
    log.info(`Tool file found (deepest .py): ${allPyFiles[0].filePath}`);
    return allPyFiles[0].filePath;
  }
  
  return null;
}

function findFileByPattern(dir: string, extension: RegExp, nameHints: string[]): string | null {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return null;
  
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  // First pass: look for files matching name hints
  for (const entry of entries) {
    if (entry.isFile() && extension.test(entry.name)) {
      const lower = entry.name.toLowerCase();
      if (nameHints.some(hint => lower.includes(hint.toLowerCase()))) {
        return path.join(dir, entry.name);
      }
    }
  }
  
  // Second pass: recurse into subdirectories
  for (const entry of entries) {
    if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules' && entry.name !== '__pycache__') {
      const found = findFileByPattern(path.join(dir, entry.name), extension, nameHints);
      if (found) return found;
    }
  }
  
  return null;
}

function findFirstFile(dir: string, extension: string): string | null {
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return null;
  
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(extension) && !entry.name.startsWith('__')) {
      return path.join(dir, entry.name);
    }
  }
  
  // Recurse into subdirectories
  for (const entry of entries) {
    if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== '__pycache__') {
      const found = findFirstFile(path.join(dir, entry.name), extension);
      if (found) return found;
    }
  }
  
  return null;
}

function findRequirementsFile(dir: string): string | null {
  // Check in the directory and up to 3 parent directories
  let searchDir = dir;
  for (let i = 0; i < 4; i++) {
    const reqPath = path.join(searchDir, 'requirements.txt');
    if (fs.existsSync(reqPath)) return reqPath;
    const parent = path.dirname(searchDir);
    if (parent === searchDir) break;
    searchDir = parent;
  }
  return null;
}

// =============================================================================
// MAIN HANDLER
// =============================================================================

export async function POST(request: NextRequest) {
  // Source environment headers
  const sourceEndpoint = request.headers.get('x-source-endpoint');
  const sourceApiKey = request.headers.get('x-source-apikey');
  const sourceDeployment = request.headers.get('x-source-deployment') as 'cloud' | 'cpd' | 'local';
  
  // Target environment headers
  const targetEndpoint = request.headers.get('x-orchestrate-endpoint');
  const targetApiKey = request.headers.get('x-orchestrate-apikey');
  const targetDeployment = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

  if (!sourceEndpoint || !targetEndpoint) {
    return NextResponse.json(
      { success: false, error: 'Both source and target endpoints are required' },
      { status: 400 }
    );
  }

  const isTargetLocal = targetDeployment === 'local' || targetEndpoint.includes('localhost');
  const isSourceLocal = sourceDeployment === 'local' || sourceEndpoint.includes('localhost');

  // Create temp directory for export artifacts
  const tempDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'orchestrate-transfer-'));
  
  try {
    const body: TransferCliRequest = await request.json();
    const { componentType, componentName, componentId, agentKind, conflictAction } = body;

    if (!componentType || !componentName) {
      return NextResponse.json(
        { success: false, error: 'componentType and componentName are required' },
        { status: 400 }
      );
    }

    log.info(`=== Transfer ${componentType} "${componentName}" ===`);
    log.info(`Source: ${sourceEndpoint} (${sourceDeployment})`);
    log.info(`Target: ${targetEndpoint} (${targetDeployment})`);

    // Step 1: Activate SOURCE CLI environment and export
    log.info('--- Step 1: Export from source ---');
    
    let sourceEnvName: string | null = null;
    if (isSourceLocal) {
      sourceEnvName = 'local';
    } else {
      sourceEnvName = await findMatchingCliEnvironment(sourceEndpoint);
    }
    
    if (!sourceEnvName) {
      return NextResponse.json(
        { success: false, error: `Could not find a CLI environment matching source: ${sourceEndpoint}` },
        { status: 400 }
      );
    }
    
    const sourceActivate = await activateCliEnvironment(sourceEnvName, isSourceLocal ? undefined : sourceApiKey || undefined);
    if (!sourceActivate.success) {
      return NextResponse.json(
        { success: false, error: `Failed to activate source CLI environment: ${sourceActivate.error}` },
        { status: 500 }
      );
    }

    // Export the component using CLI
    let exportedPath: string;
    
    switch (componentType) {
      case 'agent':
        exportedPath = await exportAgentCli(componentName, agentKind || 'native', tempDir);
        break;
      case 'flow':
      case 'tool':
        exportedPath = await exportToolCli(componentName, tempDir);
        break;
      case 'toolkit':
        exportedPath = await exportToolkitCli(componentName, tempDir);
        break;
      case 'connection':
        // Connections use REST API export (CLI export may not include all data)
        const sourceInstance: OrchestrateInstance = {
          id: 'source',
          name: 'Source',
          apiEndpoint: sourceEndpoint,
          apiKey: sourceApiKey || '',
          deploymentType: isSourceLocal ? 'local' : (sourceDeployment || 'cloud'),
          createdAt: new Date().toISOString(),
        };
        exportedPath = await exportConnectionCli(componentId, componentName, tempDir, sourceInstance);
        break;
      default:
        return NextResponse.json(
          { success: false, error: `Unknown component type: ${componentType}` },
          { status: 400 }
        );
    }

    log.info(`Exported to: ${exportedPath}`);

    // Step 2: Activate TARGET CLI environment and import
    log.info('--- Step 2: Import to target ---');
    
    let targetEnvName: string | null = null;
    if (isTargetLocal) {
      targetEnvName = 'local';
    } else {
      targetEnvName = await findMatchingCliEnvironment(targetEndpoint);
    }
    
    if (!targetEnvName) {
      return NextResponse.json(
        { success: false, error: `Could not find a CLI environment matching target: ${targetEndpoint}` },
        { status: 400 }
      );
    }
    
    const targetActivate = await activateCliEnvironment(targetEnvName, isTargetLocal ? undefined : targetApiKey || undefined);
    if (!targetActivate.success) {
      return NextResponse.json(
        { success: false, error: `Failed to activate target CLI environment: ${targetActivate.error}` },
        { status: 500 }
      );
    }

    // Handle replace: delete existing first
    if (conflictAction === 'replace') {
      log.info(`Deleting existing ${componentType} "${componentName}" for replace`);
      await deleteComponentCli(componentType, componentName, agentKind);
    }

    // Import the component
    let importResult: string;
    
    switch (componentType) {
      case 'agent':
        importResult = await importAgentCli(exportedPath);
        break;
      case 'flow':
      case 'tool':
        importResult = await importToolCli(exportedPath, componentName);
        break;
      case 'toolkit':
        importResult = await importToolkitCli(exportedPath);
        break;
      case 'connection':
        importResult = await importConnectionCli(exportedPath, componentName);
        break;
      default:
        throw new Error(`Unknown component type: ${componentType}`);
    }

    log.info(`Import result: ${importResult}`);

    return NextResponse.json({
      success: true,
      message: `Successfully transferred ${componentType}: ${componentName}`,
      output: importResult,
    });

  } catch (error) {
    log.error('Transfer failed:', error);
    
    const execError = error as { message?: string; stderr?: string; stdout?: string };
    let errorMessage = execError.message || 'Transfer failed';
    const stderr = execError.stderr || '';
    
    if (stderr && !errorMessage.includes(stderr)) {
      errorMessage = `${errorMessage}\n\nCLI Error Details:\n${stderr}`;
    }
    
    // Check for "already exists" — treat as success for skip scenarios
    if (errorMessage.includes('already exists')) {
      return NextResponse.json({
        success: true,
        message: 'Component already exists in target environment',
        warning: 'Component already exists',
      });
    }
    
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  } finally {
    // Cleanup
    try {
      await fsp.rm(tempDir, { recursive: true, force: true });
    } catch {
      log.warn('Failed to cleanup temp dir');
    }
  }
}
