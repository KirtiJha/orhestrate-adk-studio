/**
 * API Route: Agent Export via CLI
 * POST /api/orchestrate/agents/[id]/export-cli
 * 
 * Executes `orchestrate agents export` CLI command to export agent with all dependencies
 * This exports a ZIP file containing:
 * - Agent YAML spec
 * - Collaborators
 * - Knowledge bases
 * - Python tools code
 * 
 * IMPORTANT: This route automatically activates the matching CLI environment
 * before running the export command to ensure consistency with the dashboard.
 * 
 * After export, the ZIP is automatically extracted to a folder that can be
 * added as a repository in the Repositories page.
 */

import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

const execAsync = promisify(exec);

/**
 * Extract a ZIP file to a folder using the unzip command
 * Handles ZIP files that contain a single root folder by flattening the structure
 */
async function extractZip(zipPath: string, destDir: string): Promise<{ success: boolean; extractedPath?: string; error?: string }> {
  try {
    // Create a temp directory for initial extraction
    const tempDir = `${destDir}_temp`;
    await fs.promises.mkdir(tempDir, { recursive: true });
    
    // Use unzip command (available on macOS and most Linux)
    await execAsync(`unzip -o "${zipPath}" -d "${tempDir}"`, { timeout: 60000 });
    
    // Check if the ZIP extracted to a single subfolder
    const entries = await fs.promises.readdir(tempDir);
    const nonHiddenEntries = entries.filter(e => !e.startsWith('.'));
    
    const finalPath = destDir;
    
    if (nonHiddenEntries.length === 1) {
      const singleEntry = path.join(tempDir, nonHiddenEntries[0]);
      const stat = await fs.promises.stat(singleEntry);
      
      if (stat.isDirectory()) {
        // ZIP had a single root folder - move its contents to destDir
        await fs.promises.mkdir(destDir, { recursive: true });
        
        // Move all contents from the nested folder to destDir
        const nestedEntries = await fs.promises.readdir(singleEntry);
        for (const entry of nestedEntries) {
          const srcPath = path.join(singleEntry, entry);
          const dstPath = path.join(destDir, entry);
          await fs.promises.rename(srcPath, dstPath);
        }
        
        // Clean up temp directory
        await fs.promises.rm(tempDir, { recursive: true, force: true });
        
        return { success: true, extractedPath: destDir };
      }
    }
    
    // Multiple entries or single file - just rename temp to final
    await fs.promises.rm(destDir, { recursive: true, force: true }).catch(() => {});
    await fs.promises.rename(tempDir, destDir);
    
    return { success: true, extractedPath: finalPath };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error('Failed to extract ZIP:', errorMsg);
    return { success: false, error: errorMsg };
  }
}

interface ExportRequest {
  agentName: string;
  agentKind: 'native' | 'external';
  outputDir?: string;
  agentOnly?: boolean;
  environmentName?: string; // Name of the environment in CLI (e.g., 'local', 'cio', 'phase2')
}

/**
 * Find matching CLI environment by API endpoint URL
 * Returns the environment name if found
 */
async function findMatchingCliEnvironment(apiEndpoint: string): Promise<string | null> {
  try {
    const { stdout } = await execAsync('orchestrate env list', { timeout: 10000 });
    
    console.log('CLI env list output:', stdout);
    console.log('Looking for endpoint:', apiEndpoint);
    
    // Parse the env list output
    // Format: " local   http://localhost:4321                              (active)"
    // or: " cio     https://api.cio.watson-orchestrate.ibm.com/instances/xxx"
    // NOTE: URLs may be truncated with … (ellipsis) in the output
    const lines = stdout.split('\n').filter(line => line.trim());
    
    // Normalize the target endpoint for comparison
    const normalizedTarget = apiEndpoint
      .replace(/\/+$/, '')
      .replace(/\/api\/v1$/, '')
      .toLowerCase();
    
    console.log('Normalized target:', normalizedTarget);
    
    for (const line of lines) {
      // Extract environment name and URL from the line
      // The URL ends before any whitespace followed by (active) or end of line
      const match = line.match(/^\s*(\S+)\s+(https?:\/\/[^\s]+)/);
      if (match) {
        const envName = match[1];
        // Clean the URL - remove any trailing markers like (active)
        let envUrl = match[2].replace(/\s*\(active\)\s*$/, '').trim();
        
        // Handle truncated URLs (ending with … or ...)
        const isTruncated = envUrl.includes('…') || envUrl.endsWith('...');
        if (isTruncated) {
          // Remove the ellipsis to get the prefix
          envUrl = envUrl.replace(/…$/, '').replace(/\.\.\.$/, '');
        }
        
        // Normalize the environment URL
        const normalizedEnvUrl = envUrl
          .replace(/\/+$/, '')
          .replace(/\/api\/v1$/, '')
          .toLowerCase();
        
        console.log(`Checking env '${envName}': ${normalizedEnvUrl} (truncated: ${isTruncated})`);
        
        // Compare URLs
        // If truncated, check if target starts with the truncated prefix
        // Otherwise, do exact match or startsWith comparison
        if (isTruncated) {
          // The truncated URL is a prefix - check if target starts with it
          if (normalizedTarget.startsWith(normalizedEnvUrl)) {
            console.log(`Found matching environment (prefix match): ${envName}`);
            return envName;
          }
        } else {
          // Full URL comparison
          if (normalizedTarget === normalizedEnvUrl ||
              normalizedTarget.startsWith(normalizedEnvUrl) ||
              normalizedEnvUrl.startsWith(normalizedTarget)) {
            console.log(`Found matching environment: ${envName}`);
            return envName;
          }
        }
      }
    }
    
    console.log('No matching environment found');
    return null;
  } catch (error) {
    console.error('Failed to list CLI environments:', error);
    return null;
  }
}

/**
 * Activate a CLI environment
 * For remote environments, pass the API key to authenticate
 */
async function activateCliEnvironment(envName: string, apiKey?: string): Promise<{ success: boolean; error?: string }> {
  try {
    // Build command with optional API key for remote environments
    let command = `orchestrate env activate ${envName}`;
    if (apiKey) {
      // Pass API key via flag for non-local environments
      command += ` --api-key "${apiKey}"`;
    }
    
    await execAsync(command, { timeout: 30000 }); // Longer timeout for auth
    console.log(`Activated CLI environment: ${envName}`);
    return { success: true };
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error';
    console.error(`Failed to activate CLI environment '${envName}':`, errorMsg);
    return { success: false, error: errorMsg };
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Get deployment info from headers
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  
  try {
    // Agent ID from URL params (not used directly as CLI uses agent name)
    await params;
    const body: ExportRequest = await request.json();
    const { agentName, agentKind, outputDir, agentOnly, environmentName } = body;

    if (!agentName || !agentKind) {
      return NextResponse.json(
        { success: false, error: 'Agent name and kind are required' },
        { status: 400 }
      );
    }

    // Step 1: Find and activate the matching CLI environment
    let targetEnvName = environmentName;
    
    if (!targetEnvName && apiEndpoint) {
      // Try to find matching environment from CLI's env list
      targetEnvName = await findMatchingCliEnvironment(apiEndpoint) || undefined;
    }
    
    if (targetEnvName) {
      console.log(`Activating CLI environment '${targetEnvName}' to match dashboard...`);
      // Pass API key for remote environments
      const activateResult = await activateCliEnvironment(targetEnvName, apiKey || undefined);
      
      if (!activateResult.success) {
        return NextResponse.json(
          { 
            success: false, 
            error: `Failed to activate CLI environment '${targetEnvName}': ${activateResult.error}`,
            hint: `Run 'orchestrate env activate ${targetEnvName}' manually and try again`
          },
          { status: 500 }
        );
      }
    } else if (apiEndpoint && !apiEndpoint.includes('localhost')) {
      // Non-local environment but couldn't find matching CLI env
      return NextResponse.json(
        { 
          success: false, 
          error: `Could not find a CLI environment matching '${apiEndpoint}'.`,
          hint: `Please add this environment to CLI first:\n1. Run 'orchestrate env add <name> --url ${apiEndpoint} --api-key <your-api-key>'\n2. Then try exporting again`
        },
        { status: 400 }
      );
    }

    // Step 2: Determine output directory
    const exportDir = outputDir || path.join(os.homedir(), 'orchestrate-exports', 'agents');
    
    // Ensure export directory exists
    await fs.promises.mkdir(exportDir, { recursive: true });

    // Generate output filename
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const extension = agentOnly ? 'yaml' : 'zip';
    const outputFile = path.join(exportDir, `${agentName}-${timestamp}.${extension}`);

    // Step 3: Build and execute CLI export command
    let command = `orchestrate agents export -n "${agentName}" -k ${agentKind} -o "${outputFile}"`;
    if (agentOnly) {
      command += ' --agent-only';
    }

    console.log(`Executing CLI export command: ${command}`);

    // Execute CLI command
    const { stdout, stderr } = await execAsync(command, {
      timeout: 120000, // 2 minute timeout
      env: {
        ...process.env,
      }
    });

    // Check if file was created
    const fileExists = await fs.promises.access(outputFile).then(() => true).catch(() => false);

    if (!fileExists) {
      console.error('Export command stderr:', stderr);
      return NextResponse.json(
        { 
          success: false, 
          error: 'Export completed but file was not created',
          details: stderr || stdout
        },
        { status: 500 }
      );
    }

    // Get file stats
    const stats = await fs.promises.stat(outputFile);

    // Step 4: If ZIP file, extract it to a folder for repository access
    let extractedFolder: string | undefined;
    let extractError: string | undefined;
    
    if (!agentOnly && outputFile.endsWith('.zip')) {
      // Create extracted folder name (without .zip extension)
      extractedFolder = outputFile.replace(/\.zip$/, '');
      
      const extractResult = await extractZip(outputFile, extractedFolder);
      if (!extractResult.success) {
        extractError = extractResult.error;
        extractedFolder = undefined; // Don't report folder if extraction failed
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        exportPath: outputFile,
        fileName: path.basename(outputFile),
        fileSize: stats.size,
        exportType: agentOnly ? 'yaml' : 'zip-with-dependencies',
        activatedEnvironment: targetEnvName,
        // Include extracted folder info for repository integration
        extractedFolder,
        extractError,
        message: agentOnly 
          ? 'Agent YAML exported successfully' 
          : extractedFolder
            ? 'Agent exported and extracted. Add the extracted folder as a repository to see components.'
            : 'Agent exported with all dependencies (collaborators, knowledge bases, Python tools)',
        stdout,
        stderr: stderr || undefined
      }
    });

  } catch (error) {
    console.error('CLI export error:', error);
    
    // Handle specific error types
    if (error instanceof Error) {
      const errorMessage = error.message;
      const errorOutput = (error as { stdout?: string; stderr?: string }).stdout || '';
      
      // Check for common CLI errors
      if (errorMessage.includes('command not found') || errorMessage.includes('not recognized')) {
        return NextResponse.json(
          { 
            success: false, 
            error: 'Orchestrate CLI not found. Please ensure the ADK is installed.',
            details: 'Run: pip install ibm-watsonx-orchestrate-adk'
          },
          { status: 500 }
        );
      }

      // Check for "agent not found" error
      if (errorOutput.includes('No agents with the name') || errorOutput.includes('not found')) {
        return NextResponse.json(
          { 
            success: false, 
            error: `Agent '${errorOutput.match(/name '([^']+)'/)?.[1] || 'unknown'}' not found in the active CLI environment.`,
            details: errorOutput,
            hint: 'The agent may not exist in this environment, or the environment sync failed.'
          },
          { status: 404 }
        );
      }

      return NextResponse.json(
        { success: false, error: errorMessage, details: errorOutput },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to export agent via CLI' },
      { status: 500 }
    );
  }
}
