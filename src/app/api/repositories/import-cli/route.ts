/**
 * API Route: Import via CLI
 * POST /api/repositories/import-cli
 * 
 * Executes CLI commands to import components to local environment.
 * This is the preferred method for local imports as the local ADK
 * doesn't support all REST API import operations.
 * 
 * CLI commands used:
 * - orchestrate agents import -f <path-to-file.yaml>
 * - orchestrate tools import -k <tool-kind> -f <path-to-file>
 * - orchestrate toolkits import -f <path-to-file>
 * - orchestrate knowledge-bases import -f <file-path>
 * 
 * Delete commands (for replace):
 * - orchestrate agents remove --name <name> --kind <kind>
 * - orchestrate tools remove -n <name>
 * - orchestrate toolkits remove -n <name>
 * - orchestrate connections remove --app-id <app-id>
 * 
 * IMPORTANT: This route automatically activates the local CLI environment
 * before running the import command.
 */

import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import type { RepositoryComponent } from '@/types/orchestrate';

const execAsync = promisify(exec);

// Logger utility
const log = {
  info: (msg: string) => console.log(`[Import-CLI] ${msg}`),
  error: (msg: string, error?: unknown) => {
    if (error !== undefined) {
      console.error(`[Import-CLI] ${msg}`, error);
    } else {
      console.error(`[Import-CLI] ${msg}`);
    }
  },
  warn: (msg: string) => console.warn(`[Import-CLI] ${msg}`),
};

interface ImportCliRequest {
  component: RepositoryComponent;
  repositoryPath: string;
  conflictAction?: 'replace' | 'skip';
}

interface ImportCliResponse {
  success: boolean;
  message: string;
  componentName: string;
  componentType: string;
  error?: string;
  details?: Record<string, unknown>;
}

/**
 * Find matching CLI environment by API endpoint URL
 */
async function findMatchingCliEnvironment(apiEndpoint: string): Promise<string | null> {
  try {
    const { stdout } = await execAsync('orchestrate env list', { timeout: 10000 });
    
    log.info(`CLI env list output: ${stdout}`);
    log.info(`Looking for endpoint: ${apiEndpoint}`);
    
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
          if (normalizedTarget.startsWith(normalizedEnvUrl)) {
            log.info(`Found matching environment (prefix match): ${envName}`);
            return envName;
          }
        } else {
          if (normalizedTarget === normalizedEnvUrl ||
              normalizedTarget.startsWith(normalizedEnvUrl) ||
              normalizedEnvUrl.startsWith(normalizedTarget)) {
            log.info(`Found matching environment: ${envName}`);
            return envName;
          }
        }
      }
    }
    
    log.warn('No matching environment found');
    return null;
  } catch (error) {
    log.error('Failed to list CLI environments:', error);
    return null;
  }
}

/**
 * Activate a CLI environment
 */
async function activateCliEnvironment(envName: string, apiKey?: string): Promise<{ success: boolean; error?: string }> {
  try {
    let command = `orchestrate env activate ${envName}`;
    if (apiKey) {
      command += ` --api-key "${apiKey}"`;
    }
    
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
// DELETE FUNCTIONS - Used for "replace" conflict action
// =============================================================================

/**
 * Delete an agent via CLI
 * Command: orchestrate agents remove --name <name> --kind <kind>
 */
async function deleteAgentCli(name: string, kind?: string): Promise<{ success: boolean; error?: string }> {
  try {
    const agentKind = kind || 'native';
    const command = `orchestrate agents remove --name "${name}" --kind ${agentKind}`;
    log.info(`Deleting agent: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
    
    if (stderr && !stderr.includes('WARNING') && !stderr.includes('not found')) {
      log.warn(`Agent delete stderr: ${stderr}`);
    }
    
    log.info(`Agent deleted: ${stdout}`);
    return { success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    // If agent doesn't exist, that's fine for a replace operation
    if (errorMsg.includes('not found') || errorMsg.includes('does not exist')) {
      log.info(`Agent "${name}" not found, proceeding with import`);
      return { success: true };
    }
    log.error(`Failed to delete agent "${name}":`, error);
    return { success: false, error: errorMsg };
  }
}

/**
 * Delete a tool via CLI
 * Command: orchestrate tools remove -n <name>
 */
async function deleteToolCli(name: string): Promise<{ success: boolean; error?: string }> {
  try {
    const command = `orchestrate tools remove -n "${name}"`;
    log.info(`Deleting tool: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
    
    if (stderr && !stderr.includes('WARNING') && !stderr.includes('not found')) {
      log.warn(`Tool delete stderr: ${stderr}`);
    }
    
    log.info(`Tool deleted: ${stdout}`);
    return { success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    // If tool doesn't exist, that's fine for a replace operation
    if (errorMsg.includes('not found') || errorMsg.includes('does not exist')) {
      log.info(`Tool "${name}" not found, proceeding with import`);
      return { success: true };
    }
    log.error(`Failed to delete tool "${name}":`, error);
    return { success: false, error: errorMsg };
  }
}

/**
 * Delete a toolkit via CLI
 * Command: orchestrate toolkits remove -n <name>
 */
async function deleteToolkitCli(name: string): Promise<{ success: boolean; error?: string }> {
  try {
    const command = `orchestrate toolkits remove -n "${name}"`;
    log.info(`Deleting toolkit: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
    
    if (stderr && !stderr.includes('WARNING') && !stderr.includes('not found')) {
      log.warn(`Toolkit delete stderr: ${stderr}`);
    }
    
    log.info(`Toolkit deleted: ${stdout}`);
    return { success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    // If toolkit doesn't exist, that's fine for a replace operation
    if (errorMsg.includes('not found') || errorMsg.includes('does not exist')) {
      log.info(`Toolkit "${name}" not found, proceeding with import`);
      return { success: true };
    }
    log.error(`Failed to delete toolkit "${name}":`, error);
    return { success: false, error: errorMsg };
  }
}

/**
 * Delete a connection via CLI
 * Command: orchestrate connections remove --app-id <app-id>
 */
async function deleteConnectionCli(appId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const command = `orchestrate connections remove --app-id "${appId}"`;
    log.info(`Deleting connection: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
    
    if (stderr && !stderr.includes('WARNING') && !stderr.includes('not found')) {
      log.warn(`Connection delete stderr: ${stderr}`);
    }
    
    log.info(`Connection deleted: ${stdout}`);
    return { success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    // If connection doesn't exist, that's fine for a replace operation
    if (errorMsg.includes('not found') || errorMsg.includes('does not exist')) {
      log.info(`Connection "${appId}" not found, proceeding with import`);
      return { success: true };
    }
    log.error(`Failed to delete connection "${appId}":`, error);
    return { success: false, error: errorMsg };
  }
}

/**
 * Delete a component via CLI based on its type
 */
async function deleteComponentCli(
  component: RepositoryComponent
): Promise<{ success: boolean; error?: string }> {
  switch (component.type) {
    case 'agent':
      // Extract agent kind from config if available
      const agentKind = (component.config?.kind as string) || 'native';
      return deleteAgentCli(component.name, agentKind);
    case 'tool':
      return deleteToolCli(component.name);
    case 'toolkit':
      return deleteToolkitCli(component.name);
    case 'connection':
      return deleteConnectionCli(component.name);
    default:
      return { success: false, error: `Unknown component type: ${component.type}` };
  }
}

// =============================================================================
// IMPORT FUNCTIONS
// =============================================================================

/**
 * Import an agent via CLI
 */
async function importAgentCli(
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportCliResponse> {
  // Agent config file path - use component.path which has full relative path
  const configPath = path.join(repositoryPath, component.path);
  
  log.info(`Agent import: looking for config at "${configPath}"`);
  
  if (!fs.existsSync(configPath)) {
    log.error(`Agent config file not found: ${configPath}`);
    return {
      success: false,
      message: 'Agent config file not found',
      componentName: component.name,
      componentType: 'agent',
      error: `File not found: ${configPath}`,
    };
  }

  try {
    const command = `orchestrate agents import -f "${configPath}"`;
    log.info(`Executing agent import: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 60000 });
    
    if (stderr && !stderr.includes('WARNING')) {
      log.warn(`Agent import stderr: ${stderr}`);
    }
    
    log.info(`Agent import stdout: ${stdout}`);
    
    return {
      success: true,
      message: `Agent "${component.name}" imported successfully via CLI`,
      componentName: component.name,
      componentType: 'agent',
      details: { stdout, configPath },
    };
  } catch (error) {
    // Extract more detailed error info from exec error
    const execError = error as { stdout?: string; stderr?: string; message?: string };
    const errorMsg = execError.stderr || execError.message || 'Unknown error';
    const stdoutMsg = execError.stdout || '';
    
    log.error(`Failed to import agent "${component.name}". stderr: ${errorMsg}, stdout: ${stdoutMsg}`);
    
    return {
      success: false,
      message: `Failed to import agent "${component.name}"`,
      componentName: component.name,
      componentType: 'agent',
      error: errorMsg,
      details: { stderr: errorMsg, stdout: stdoutMsg, configPath },
    };
  }
}

/**
 * Import a tool via CLI
 * 
 * For Python tools that require connections (expected_credentials), we need to pass
 * the --app-id flag. The app_id can come from:
 * 1. component.toolConnection - direct connection reference
 * 2. component.dependencies - connection dependencies
 * 3. The tool's Python file (parsed for expected_credentials)
 */
async function importToolCli(
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportCliResponse> {
  // Tool file path - strip #function_name suffix
  const toolPath = path.join(repositoryPath, component.path);
  const cleanToolPath = toolPath.split('#')[0];
  
  if (!fs.existsSync(cleanToolPath)) {
    return {
      success: false,
      message: 'Tool file not found',
      componentName: component.name,
      componentType: 'tool',
      error: `File not found: ${cleanToolPath}`,
    };
  }

  const toolKind = component.toolKind || 'python';
  
  // Collect app_ids for connections this tool needs
  const appIds: string[] = [];
  
  // Check component.toolConnection
  if (component.toolConnection) {
    appIds.push(component.toolConnection);
  }
  
  // Check component.dependencies for connection types
  if (component.dependencies && component.dependencies.length > 0) {
    for (const dep of component.dependencies) {
      if (dep.type === 'connection' && dep.name) {
        appIds.push(dep.name);
      }
    }
  }
  
  // For Python tools, try to parse the file to find expected_credentials references
  if (toolKind === 'python' && appIds.length === 0) {
    try {
      const toolContent = fs.readFileSync(cleanToolPath, 'utf-8');
      const toolDir = path.dirname(cleanToolPath);
      
      // Look for common patterns like:
      // @tool(expected_credentials=ORACLE_HCM_CONNECTIONS)
      // expected_credentials=[ExpectedCredentials(app_id="...")]
      // app_id=published_app_id("oracle_hcm_basic")
      // app_id="some_connection"
      
      // Pattern 1: app_id="xxx" or app_id='xxx'
      const appIdMatches = toolContent.matchAll(/app_id\s*=\s*["']([^"']+)["']/g);
      for (const match of appIdMatches) {
        if (match[1] && !appIds.includes(match[1])) {
          appIds.push(match[1]);
        }
      }
      
      // Pattern 2: published_app_id("xxx") - extracts the base app_id
      const publishedMatches = toolContent.matchAll(/published_app_id\s*\(\s*["']([^"']+)["']/g);
      for (const match of publishedMatches) {
        if (match[1] && !appIds.includes(match[1])) {
          appIds.push(match[1]);
        }
      }
      
      // Pattern 3: Look for imported connection constants like ORACLE_HCM_CONNECTIONS
      // and search for them in related Python files
      const connectionConstantMatch = toolContent.match(/expected_credentials\s*=\s*([A-Z_]+CONNECTIONS)/);
      if (connectionConstantMatch && appIds.length === 0) {
        const constantName = connectionConstantMatch[1];
        log.info(`Found connection constant reference: ${constantName}`);
        
        // Search for tool_credentials.py or similar files that might define this constant
        const searchDirs = [toolDir];
        let currentDir = toolDir;
        // Search up to 5 levels up to find the file
        for (let i = 0; i < 5; i++) {
          currentDir = path.dirname(currentDir);
          if (!currentDir || currentDir === repositoryPath) break;
          searchDirs.push(currentDir);
        }
        
        // Also check common locations for credentials files
        const credFilenames = ['tool_credentials.py', 'credentials.py', 'connections.py'];
        
        for (const dir of searchDirs) {
          for (const filename of credFilenames) {
            const credFilePath = path.join(dir, filename);
            if (fs.existsSync(credFilePath)) {
              try {
                const credContent = fs.readFileSync(credFilePath, 'utf-8');
                
                // Look for the constant definition and extract app_ids
                // Pattern: CONSTANT_NAME = [...ExpectedCredentials(app_id=published_app_id("xxx")...)]
                const constantRegex = new RegExp(`${constantName}\\s*=\\s*\\[([\\s\\S]*?)\\]`, 'm');
                const constMatch = credContent.match(constantRegex);
                
                if (constMatch) {
                  log.info(`Found ${constantName} definition in ${credFilePath}`);
                  const constDef = constMatch[1];
                  
                  // Extract published_app_id("xxx") values
                  const pubIdMatches = constDef.matchAll(/published_app_id\s*\(\s*["']([^"']+)["']/g);
                  for (const m of pubIdMatches) {
                    if (m[1] && !appIds.includes(m[1])) {
                      appIds.push(m[1]);
                      log.info(`Extracted app_id from ${constantName}: ${m[1]}`);
                    }
                  }
                  
                  // Also check for direct app_id="xxx" values
                  const directIdMatches = constDef.matchAll(/app_id\s*=\s*["']([^"']+)["']/g);
                  for (const m of directIdMatches) {
                    if (m[1] && !appIds.includes(m[1])) {
                      appIds.push(m[1]);
                      log.info(`Extracted direct app_id from ${constantName}: ${m[1]}`);
                    }
                  }
                }
              } catch {
                // Ignore file read errors
              }
            }
          }
          
          // Also recursively search for tool_credentials.py in utils subdirectory
          const utilsDir = path.join(dir, 'utils');
          if (fs.existsSync(utilsDir)) {
            for (const filename of credFilenames) {
              const credFilePath = path.join(utilsDir, filename);
              if (fs.existsSync(credFilePath)) {
                try {
                  const credContent = fs.readFileSync(credFilePath, 'utf-8');
                  const constantRegex = new RegExp(`${constantName}\\s*=\\s*\\[([\\s\\S]*?)\\]`, 'm');
                  const constMatch = credContent.match(constantRegex);
                  
                  if (constMatch) {
                    log.info(`Found ${constantName} definition in ${credFilePath}`);
                    const constDef = constMatch[1];
                    
                    const pubIdMatches = constDef.matchAll(/published_app_id\s*\(\s*["']([^"']+)["']/g);
                    for (const m of pubIdMatches) {
                      if (m[1] && !appIds.includes(m[1])) {
                        appIds.push(m[1]);
                        log.info(`Extracted app_id from ${constantName}: ${m[1]}`);
                      }
                    }
                  }
                } catch {
                  // Ignore file read errors
                }
              }
            }
          }
        }
      }
      
      // Note: We don't add IBM-suffixed versions here - local ADK uses base app_ids only
      // The suffix is only needed for SaaS environments
    } catch (readError) {
      log.warn(`Could not parse tool file for app_ids: ${readError}`);
    }
  }

  // Check for requirements.txt file
  // Priority: 1) component.toolRequirementsFile  2) Look in tool directory  3) Look in parent dirs
  let requirementsFile: string | undefined = component.toolRequirementsFile;
  let packageRoot: string | undefined = component.toolPackageRoot;
  
  if (!requirementsFile) {
    // Try to find requirements.txt relative to the tool
    const toolDir = path.dirname(cleanToolPath);
    
    // Check in the tool's directory
    const localReqPath = path.join(toolDir, 'requirements.txt');
    if (fs.existsSync(localReqPath)) {
      requirementsFile = localReqPath;
      packageRoot = toolDir;
    } else {
      // Search up to 3 parent directories
      let searchDir = toolDir;
      for (let i = 0; i < 3; i++) {
        searchDir = path.dirname(searchDir);
        if (!searchDir || searchDir === repositoryPath) break;
        
        const parentReqPath = path.join(searchDir, 'requirements.txt');
        if (fs.existsSync(parentReqPath)) {
          requirementsFile = parentReqPath;
          packageRoot = searchDir;
          break;
        }
      }
    }
  } else {
    // Convert relative path to absolute
    requirementsFile = path.join(repositoryPath, requirementsFile);
    if (packageRoot) {
      packageRoot = path.join(repositoryPath, packageRoot);
    }
    
    // Verify the file exists
    if (!fs.existsSync(requirementsFile)) {
      log.warn(`Requirements file not found: ${requirementsFile}`);
      requirementsFile = undefined;
      packageRoot = undefined;
    }
  }

  try {
    // Build the command with optional flags
    let command = `orchestrate tools import -k ${toolKind} -f "${cleanToolPath}"`;
    
    // Add --requirements-file flag if we found one
    if (requirementsFile && fs.existsSync(requirementsFile)) {
      command += ` -r "${requirementsFile}"`;
      log.info(`Using requirements file: ${requirementsFile}`);
    }
    
    // Add --package-root flag if we have a package root
    // This is needed for tools that have local imports (like agent_ready_tools)
    if (packageRoot && fs.existsSync(packageRoot)) {
      command += ` -p "${packageRoot}"`;
      log.info(`Using package root: ${packageRoot}`);
    }
    
    // Ensure required connections are configured before importing the tool
    // The Import Wizard imports connections first, but they may not be configured for draft environment
    // Skip IBM-suffixed versions for local ADK - they're only used in SaaS
    const IBM_SUFFIX = '_ibm_184bdbd3';
    const uniqueAppIds = [...new Set(appIds)].filter(id => !id.endsWith(IBM_SUFFIX));
    
    for (const appId of uniqueAppIds) {
      // Infer auth type from the app_id name
      let inferredKind = 'basic'; // default
      const appIdLower = appId.toLowerCase();
      if (appIdLower.includes('oauth')) {
        if (appIdLower.includes('client_cred') || appIdLower.includes('client_credentials')) {
          inferredKind = 'oauth_auth_client_credentials_flow';
        } else if (appIdLower.includes('on_behalf') || appIdLower.includes('onbehalf')) {
          inferredKind = 'oauth_auth_on_behalf_of_flow';
        } else {
          inferredKind = 'oauth_auth_code_flow';
        }
      } else if (appIdLower.includes('bearer')) {
        inferredKind = 'bearer';
      } else if (appIdLower.includes('api_key') || appIdLower.includes('apikey')) {
        inferredKind = 'api_key';
      } else if (appIdLower.includes('key_value') || appIdLower.includes('keyvalue')) {
        inferredKind = 'key_value';
      } else if (appIdLower.includes('basic')) {
        inferredKind = 'basic';
      }
      
      // Configure the connection for draft environment (in case import didn't fully configure it)
      try {
        await execAsync(`orchestrate connections configure -a "${appId}" --env draft --type team --kind ${inferredKind}`, { timeout: 15000 });
        log.info(`Connection "${appId}" configured with kind: ${inferredKind}`);
      } catch (configError) {
        const configErrMsg = configError instanceof Error ? configError.message : '';
        // If already configured or other non-fatal error, continue
        if (!configErrMsg.includes('already configured')) {
          log.warn(`Could not configure connection "${appId}": ${configErrMsg}`);
        }
      }
      
      // Add the app-id flag
      command += ` -a "${appId}"`;
    }
    
    log.info(`Executing: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 60000 });
    
    if (stderr && !stderr.includes('WARNING')) {
      log.warn(`Tool import stderr: ${stderr}`);
    }
    
    log.info(`Tool import stdout: ${stdout}`);
    
    return {
      success: true,
      message: `Tool "${component.name}" imported successfully via CLI`,
      componentName: component.name,
      componentType: 'tool',
      details: { 
        stdout, 
        toolPath: cleanToolPath, 
        toolKind, 
        appIds: uniqueAppIds,
        requirementsFile: requirementsFile || undefined,
        packageRoot: packageRoot || undefined,
      },
    };
  } catch (error) {
    const execError = error as { stdout?: string; stderr?: string; message?: string };
    const errorMsg = execError.stderr || execError.stdout || execError.message || 'Unknown error';
    
    // Check if error is about missing app-id - provide better guidance
    if (errorMsg.includes('requires an app-id') || errorMsg.includes('--app-id')) {
      // Extract the required app_id from error message
      const appIdMatch = errorMsg.match(/requires an app-id ['"]?([^'".\s]+)/);
      const requiredAppId = appIdMatch ? appIdMatch[1] : 'unknown';
      
      log.error(`Tool "${component.name}" requires connection app-id "${requiredAppId}" but it was not provided or doesn't exist`);
      
      return {
        success: false,
        message: `Tool "${component.name}" requires connection "${requiredAppId}"`,
        componentName: component.name,
        componentType: 'tool',
        error: `This tool requires a connection with app_id "${requiredAppId}". Please import the connection first, then retry importing this tool.`,
        details: {
          requiredConnection: requiredAppId,
          hint: 'Import the required connection before importing this tool',
        },
      };
    }
    
    // Check for Python module import errors
    if (errorMsg.includes('No module named') || errorMsg.includes('ModuleNotFoundError')) {
      const moduleMatch = errorMsg.match(/No module named ['"]?([^'"]+)/);
      const missingModule = moduleMatch ? moduleMatch[1] : 'unknown';
      
      return {
        success: false,
        message: `Tool "${component.name}" has missing Python dependencies`,
        componentName: component.name,
        componentType: 'tool',
        error: `Python module "${missingModule}" is not installed. Install it with: pip install ${missingModule}`,
        details: {
          missingModule,
          hint: `Install the missing module: pip install ${missingModule}`,
        },
      };
    }
    
    log.error(`Failed to import tool "${component.name}":`, error);
    
    return {
      success: false,
      message: `Failed to import tool "${component.name}"`,
      componentName: component.name,
      componentType: 'tool',
      error: errorMsg,
    };
  }
}

/**
 * Import a toolkit via CLI
 */
async function importToolkitCli(
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportCliResponse> {
  // Use component.path which has full relative path
  const configPath = path.join(repositoryPath, component.path);
  
  if (!fs.existsSync(configPath)) {
    return {
      success: false,
      message: 'Toolkit config file not found',
      componentName: component.name,
      componentType: 'toolkit',
      error: `File not found: ${configPath}`,
    };
  }

  try {
    const command = `orchestrate toolkits import -f "${configPath}"`;
    log.info(`Executing: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 60000 });
    
    if (stderr && !stderr.includes('WARNING')) {
      log.warn(`Toolkit import stderr: ${stderr}`);
    }
    
    log.info(`Toolkit import stdout: ${stdout}`);
    
    return {
      success: true,
      message: `Toolkit "${component.name}" imported successfully via CLI`,
      componentName: component.name,
      componentType: 'toolkit',
      details: { stdout, configPath },
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    log.error(`Failed to import toolkit "${component.name}":`, error);
    
    return {
      success: false,
      message: `Failed to import toolkit "${component.name}"`,
      componentName: component.name,
      componentType: 'toolkit',
      error: errorMsg,
    };
  }
}

/**
 * Import a connection via CLI
 * 
 * The CLI has two approaches for connections:
 * 1. `orchestrate connections import -f <file>` - requires properly formatted YAML with environments
 * 2. `orchestrate connections add -a <app_id>` - creates a connection by app_id (recommended fallback)
 * 
 * Exported connections often have `environments: {}` which causes import to fail.
 * We try import first, then fall back to add + configure.
 */
async function importConnectionCli(
  component: RepositoryComponent,
  repositoryPath: string
): Promise<ImportCliResponse> {
  // Use component.path which has full relative path
  const configPath = path.join(repositoryPath, component.path);
  
  if (!fs.existsSync(configPath)) {
    return {
      success: false,
      message: 'Connection config file not found',
      componentName: component.name,
      componentType: 'connection',
      error: `File not found: ${configPath}`,
    };
  }

  // Read the YAML to extract app_id and check environments
  let appId = component.name;
  // 'connection' is not a valid CLI kind - it's just a generic YAML type marker
  // We need to infer the actual auth type from app_id or environment config
  let connectionKind = component.connectionKind && component.connectionKind !== 'connection' 
    ? component.connectionKind 
    : '';
  let hasEnvironments = false;
  
  try {
    const yamlContent = fs.readFileSync(configPath, 'utf-8');
    const lines = yamlContent.split('\n');
    
    for (const line of lines) {
      const appIdMatch = line.match(/^app_id:\s*(.+)$/);
      if (appIdMatch) {
        appId = appIdMatch[1].trim();
      }
      // Skip kind: connection - it's not a valid CLI auth type
      const kindMatch = line.match(/^kind:\s*(.+)$/);
      if (kindMatch && kindMatch[1].trim() !== 'connection') {
        connectionKind = kindMatch[1].trim();
      }
      // Check if environments has actual content
      const envMatch = line.match(/^environments:\s*(\{.*\})?$/);
      if (envMatch) {
        hasEnvironments = envMatch[1] !== '{}' && envMatch[1] !== undefined;
      }
      // Also check for draft/live entries and extract kind if present
      if (line.match(/^\s+draft:/) || line.match(/^\s+live:/)) {
        hasEnvironments = true;
      }
      // Try to extract kind from environment config (more specific than top-level kind)
      const envKindMatch = line.match(/^\s+kind:\s*(.+)$/);
      if (envKindMatch && envKindMatch[1].trim() !== 'connection') {
        // Environment-level kind overrides top-level kind
        connectionKind = envKindMatch[1].trim();
      }
    }
  } catch (readError) {
    log.warn(`Could not read connection YAML: ${readError}`);
  }
  
  // If no valid kind found or kind is still 'connection', infer from app_id name
  if (!connectionKind || connectionKind === 'connection') {
    const appIdLower = appId.toLowerCase();
    if (appIdLower.includes('basic')) {
      connectionKind = 'basic';
    } else if (appIdLower.includes('key_value') || appIdLower.includes('keyvalue')) {
      connectionKind = 'key_value';
    } else if (appIdLower.includes('bearer')) {
      connectionKind = 'bearer';
    } else if (appIdLower.includes('api_key') || appIdLower.includes('apikey')) {
      connectionKind = 'api_key';
    } else if (appIdLower.includes('oauth')) {
      if (appIdLower.includes('client_cred')) {
        connectionKind = 'oauth_auth_client_credentials_flow';
      } else if (appIdLower.includes('auth_code')) {
        connectionKind = 'oauth_auth_code_flow';
      } else {
        connectionKind = 'oauth_auth_code_flow';
      }
    } else {
      connectionKind = 'key_value'; // Default fallback
    }
    log.info(`Inferred connection kind "${connectionKind}" from app_id "${appId}"`);
  }

  // Try import first if we have proper environments
  if (hasEnvironments) {
    try {
      const command = `orchestrate connections import -f "${configPath}"`;
      log.info(`Attempting: ${command}`);
      
      const { stdout, stderr } = await execAsync(command, { timeout: 60000 });
      
      if (stderr && !stderr.includes('WARNING')) {
        log.warn(`Connection import stderr: ${stderr}`);
      }
      
      log.info(`Connection import stdout: ${stdout}`);
      
      return {
        success: true,
        message: `Connection "${appId}" imported successfully via CLI`,
        componentName: component.name,
        componentType: 'connection',
        details: { stdout, configPath, method: 'import' },
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      log.warn(`Connection import failed, will try add method: ${errorMsg}`);
      // Fall through to add method
    }
  }

  // Fallback: Use `orchestrate connections add` to create the connection
  try {
    // For local environments, exported connections often have IBM suffix (e.g., oracle_hcm_basic_ibm_184bdbd3)
    // But tools use published_app_id() which returns the base name in local ADK (e.g., oracle_hcm_basic)
    // So for local, we ONLY create the base version - the suffixed version is not needed
    const IBM_SUFFIX = '_ibm_184bdbd3';
    const isIbmSuffixed = appId.endsWith(IBM_SUFFIX);
    const baseAppId = isIbmSuffixed ? appId.slice(0, -IBM_SUFFIX.length) : appId;
    
    // For local ADK, only create the base version (skip suffixed versions entirely)
    const effectiveAppId = baseAppId;
    log.info(`Using connections add for "${effectiveAppId}"${isIbmSuffixed ? ` (converted from "${appId}")` : ''}`);
    
    // Step 1: Add the connection with the base app_id
    const addCommand = `orchestrate connections add -a "${effectiveAppId}"`;
    log.info(`Executing: ${addCommand}`);
    
    try {
      const { stdout: addStdout } = await execAsync(addCommand, { timeout: 30000 });
      log.info(`Connection add stdout: ${addStdout}`);
    } catch (addError) {
      const addErrorMsg = addError instanceof Error ? addError.message : '';
      // If connection already exists, that's OK - we can configure it
      if (!addErrorMsg.includes('already exists') && !addErrorMsg.includes('already registered')) {
        throw addError;
      }
      log.info(`Connection "${effectiveAppId}" already exists, will configure it`);
    }

    // Step 2: Configure the connection for draft environment
    // Map our connection kinds to CLI kinds
    const cliKindMap: Record<string, string> = {
      'basic_auth': 'basic',
      'bearer_token': 'bearer',
      'api_key': 'api_key',
      'key_value': 'key_value',
      'oauth2_auth_code': 'oauth2_auth_code',
      'oauth2_client_creds': 'oauth2_client_creds',
    };
    const cliKind = cliKindMap[connectionKind] || connectionKind;
    
    const configureCommand = `orchestrate connections configure -a "${effectiveAppId}" --env draft --type team --kind ${cliKind}`;
    log.info(`Executing: ${configureCommand}`);
    
    try {
      const { stdout: configStdout } = await execAsync(configureCommand, { timeout: 30000 });
      log.info(`Connection configure stdout: ${configStdout}`);
    } catch (configError) {
      // Configuration errors - log the full error for debugging
      const configErrMsg = configError instanceof Error ? configError.message : String(configError);
      log.warn(`Connection configure warning for "${effectiveAppId}": ${configErrMsg}`);
      // Try to continue anyway - connection exists, just may not be fully configured
    }
    
    return {
      success: true,
      message: `Connection "${effectiveAppId}" created successfully.${isIbmSuffixed ? ` (Converted from IBM-suffixed "${appId}")` : ''} Note: Credentials must be set manually.`,
      componentName: component.name,
      componentType: 'connection',
      details: { 
        appId: effectiveAppId,
        originalAppId: isIbmSuffixed ? appId : undefined,
        kind: cliKind,
        method: 'add',
        note: 'Use orchestrate connections set-credentials to set credentials',
        configPath,
      },
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    log.error(`Failed to add connection "${appId}":`, error);
    
    return {
      success: false,
      message: `Failed to create connection "${appId}"`,
      componentName: component.name,
      componentType: 'connection',
      error: errorMsg,
    };
  }
}

export async function POST(request: NextRequest) {
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment');

  try {
    const body: ImportCliRequest = await request.json();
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

    // Find and activate the matching CLI environment
    let envName = 'local'; // Default to local
    
    if (apiEndpoint) {
      const matchedEnv = await findMatchingCliEnvironment(apiEndpoint);
      if (matchedEnv) {
        envName = matchedEnv;
      }
    }

    // For non-local environments, we might need API key
    const isLocalEnv = deploymentType === 'local' || envName === 'local';
    const activateResult = await activateCliEnvironment(envName, isLocalEnv ? undefined : apiKey || undefined);
    
    if (!activateResult.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: `Failed to activate CLI environment '${envName}': ${activateResult.error}`,
          componentName: component.name,
          componentType: component.type,
          hint: `Please ensure the CLI environment '${envName}' is configured correctly.`,
        },
        { status: 500 }
      );
    }

    // Handle 'replace' conflict action - delete existing component first
    if (conflictAction === 'replace') {
      log.info(`Conflict action is 'replace', deleting existing ${component.type} "${component.name}" first`);
      const deleteResult = await deleteComponentCli(component);
      if (!deleteResult.success) {
        return NextResponse.json(
          {
            success: false,
            message: `Failed to delete existing ${component.type} "${component.name}" for replace`,
            componentName: component.name,
            componentType: component.type,
            error: deleteResult.error,
          },
          { status: 500 }
        );
      }
      log.info(`Successfully deleted existing ${component.type} "${component.name}", proceeding with import`);
    }

    // Import based on component type
    let result: ImportCliResponse;
    
    switch (component.type) {
      case 'agent':
        result = await importAgentCli(component, repositoryPath);
        break;
      case 'tool':
        result = await importToolCli(component, repositoryPath);
        break;
      case 'toolkit':
        result = await importToolkitCli(component, repositoryPath);
        break;
      case 'connection':
        result = await importConnectionCli(component, repositoryPath);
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

    // Handle conflict - if import failed with "already exists", check conflict action
    if (!result.success && (result.error?.includes('already exists') || result.error?.includes('duplicate'))) {
      if (conflictAction === 'skip') {
        return NextResponse.json({
          success: true,
          message: `Skipped - ${component.type} "${component.name}" already exists`,
          componentName: component.name,
          componentType: component.type,
          details: { skipped: true },
        });
      }
      // If replace was already attempted (delete + import) but still failed, provide clear error
      if (conflictAction === 'replace') {
        result.error = `Failed to replace ${component.type} "${component.name}". The component may be in use by another agent or toolkit.`;
      }
    }

    // Add success message enhancement for replace operations
    if (result.success && conflictAction === 'replace') {
      result.message = `Successfully replaced ${component.type} "${component.name}"`;
    }

    return NextResponse.json(result, { 
      status: result.success ? 200 : 400 
    });
  } catch (error) {
    log.error('Error in import-cli API:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to import component via CLI',
        componentName: '',
        componentType: '',
      },
      { status: 500 }
    );
  }
}
