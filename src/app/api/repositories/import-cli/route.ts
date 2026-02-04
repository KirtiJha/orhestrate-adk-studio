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
  error: (msg: string, error?: unknown) => console.error(`[Import-CLI] ${msg}`, error),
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

  try {
    const command = `orchestrate tools import -k ${toolKind} -f "${cleanToolPath}"`;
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
      details: { stdout, toolPath: cleanToolPath, toolKind },
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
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
 * Note: Connection import might not be directly supported via CLI
 * Connections are typically configured via orchestrate connections add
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

  // Connection import via CLI may vary - try the import command if available
  try {
    // Some versions may support: orchestrate connections import -f <file>
    // If not, we return success as connections often need manual setup
    const command = `orchestrate connections import -f "${configPath}"`;
    log.info(`Attempting: ${command}`);
    
    const { stdout, stderr } = await execAsync(command, { timeout: 60000 });
    
    if (stderr && !stderr.includes('WARNING')) {
      log.warn(`Connection import stderr: ${stderr}`);
    }
    
    log.info(`Connection import stdout: ${stdout}`);
    
    return {
      success: true,
      message: `Connection "${component.name}" imported successfully via CLI`,
      componentName: component.name,
      componentType: 'connection',
      details: { stdout, configPath },
    };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    
    // If CLI doesn't support connection import, return partial success
    if (errorMsg.includes('not a command') || errorMsg.includes('unknown command')) {
      return {
        success: true,
        message: `Connection "${component.name}" config file exists. Manual configuration may be required.`,
        componentName: component.name,
        componentType: 'connection',
        details: { 
          note: 'CLI connection import not available. Use orchestrate connections add to configure.',
          configPath,
        },
      };
    }
    
    log.error(`Failed to import connection "${component.name}":`, error);
    
    return {
      success: false,
      message: `Failed to import connection "${component.name}"`,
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
