/**
 * API Route: Extract Flow Model via CLI Export
 * POST /api/orchestrate/flows/[id]/model
 * 
 * Exports a flow via CLI (`orchestrate tools export`), extracts the ZIP,
 * and parses the flow model (nodes/edges) from the exported files.
 * 
 * The REST API `listTools` returns `binding.flow.model: null` for flows.
 * The only way to get the full DAG model (nodes + edges) is via CLI export,
 * which produces a ZIP containing the flow definition with the compiled model.
 */

import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execAsync } from '@/lib/orchestrate/cli';

/**
 * Find and activate (or auto-create) the CLI environment matching the dashboard's
 * API endpoint. Dashboard environments and CLI environments are independent stores —
 * the dashboard uses IndexedDB while the CLI has its own config. When no matching
 * CLI environment exists, we auto-create one so the user doesn't have to manually
 * set up the CLI separately.
 */
async function findAndActivateEnv(
  apiEndpoint: string,
  apiKey?: string,
  deploymentType?: string
): Promise<{ envName: string | null; error?: string }> {
  const normalizedTarget = apiEndpoint.replace(/\/+$/, '').replace(/\/api\/v1$/, '').toLowerCase();

  try {
    // Step 1: List existing CLI environments and try to match
    const { stdout } = await execAsync('orchestrate env list', { timeout: 10000 });
    const lines = stdout.split('\n').filter(line => line.trim());

    for (const line of lines) {
      const match = line.match(/^\s*(\S+)\s+(https?:\/\/[^\s]+)/);
      if (match) {
        const envName = match[1];
        let envUrl = match[2].replace(/\s*\(active\)\s*$/, '').trim();
        const isTruncated = envUrl.includes('…') || envUrl.endsWith('...');
        if (isTruncated) envUrl = envUrl.replace(/…$/, '').replace(/\.\.\.$/, '');
        const normalizedEnvUrl = envUrl.replace(/\/+$/, '').replace(/\/api\/v1$/, '').toLowerCase();

        const matches = isTruncated
          ? normalizedTarget.startsWith(normalizedEnvUrl)
          : normalizedTarget === normalizedEnvUrl ||
            normalizedTarget.startsWith(normalizedEnvUrl) ||
            normalizedEnvUrl.startsWith(normalizedTarget);

        if (matches) {
          // Found a match — activate it
          let cmd = `orchestrate env activate ${envName}`;
          if (apiKey) cmd += ` --api-key "${apiKey}"`;
          await execAsync(cmd, { timeout: 30000 });
          return { envName };
        }
      }
    }

    // Step 2: No match found — auto-create a CLI environment from dashboard config
    console.log(`[flow-model] No matching CLI env found for ${normalizedTarget}, creating one...`);
    return await createCliEnv(apiEndpoint, apiKey, deploymentType);
  } catch (error) {
    // If `orchestrate env list` itself failed, still try to create
    console.log(`[flow-model] CLI env list failed, attempting to create env directly...`);
    try {
      return await createCliEnv(apiEndpoint, apiKey, deploymentType);
    } catch {
      return { envName: null, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  }
}

/**
 * Auto-create a CLI environment from the dashboard's connection configuration.
 * Generates a sanitized name from the URL hostname and creates + activates it.
 */
async function createCliEnv(
  apiEndpoint: string,
  apiKey?: string,
  deploymentType?: string
): Promise<{ envName: string | null; error?: string }> {
  try {
    // Generate a name from the URL (e.g., "jp-tok" from api.jp-tok.watson-orchestrate...)
    const url = new URL(apiEndpoint);
    const hostParts = url.hostname.split('.');
    // Pick the most descriptive part: for api.XX.watson-orchestrate... use XX
    // For api.cio.watson-orchestrate... use cio, etc.
    let envName = 'dashboard';
    if (hostParts.length >= 2 && hostParts[0] === 'api') {
      envName = hostParts[1]; // e.g., "cio", "jp-tok", "us-south"
    } else {
      envName = hostParts[0]; // fallback to first part
    }
    // Sanitize: only allow alphanumeric, dash, underscore
    envName = `adk-${envName.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

    // Strip /api/v1 suffix for the base URL
    const baseUrl = apiEndpoint.replace(/\/+$/, '').replace(/\/api\/v1$/, '');

    // Map dashboard deployment type to CLI auth type
    let authTypeFlag = '';
    if (deploymentType) {
      const typeMap: Record<string, string> = {
        'ibm_iam': 'ibm_iam',
        'IBM_IAM': 'ibm_iam',
        'mcsp': 'mcsp',
        'MCSP': 'mcsp',
        'cpd': 'cpd',
        'CPD': 'cpd',
      };
      const cliType = typeMap[deploymentType];
      if (cliType) authTypeFlag = ` --type ${cliType}`;
    }

    // Check if this name already exists (collision) — if so, remove it first
    try {
      const { stdout: listOut } = await execAsync('orchestrate env list', { timeout: 10000 });
      if (listOut.includes(envName)) {
        await execAsync(`orchestrate env remove ${envName}`, { timeout: 10000 }).catch(() => {});
      }
    } catch {
      // env list failed, proceed anyway
    }

    // Create the environment (without --activate to avoid interactive API key prompt)
    const addCmd = `orchestrate env add --name ${envName} --url "${baseUrl}"${authTypeFlag}`;
    await execAsync(addCmd, { timeout: 30000 });

    // Activate separately with API key to avoid interactive getpass prompt
    let activateCmd = `orchestrate env activate ${envName}`;
    if (apiKey) activateCmd += ` --api-key "${apiKey}"`;
    await execAsync(activateCmd, { timeout: 30000 });

    console.log(`[flow-model] Auto-created CLI environment: ${envName} → ${baseUrl}`);
    return { envName };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return { envName: null, error: `Failed to auto-create CLI environment: ${msg}` };
  }
}

/**
 * Recursively search for flow model JSON in extracted files
 */
async function findFlowModel(dir: string): Promise<Record<string, unknown> | null> {
  try {
    const entries = await fs.promises.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        const result = await findFlowModel(fullPath);
        if (result) return result;
      } else if (entry.name.endsWith('.json') || entry.name.endsWith('.yaml') || entry.name.endsWith('.yml')) {
        try {
          const content = await fs.promises.readFile(fullPath, 'utf-8');
          const parsed = JSON.parse(content);

          // Check if this is a flow definition with a model
          if (parsed?.binding?.flow?.model) {
            return parsed.binding.flow.model;
          }

          // Check if this IS the model directly (has nodes and edges)
          if (parsed?.nodes && parsed?.edges) {
            return parsed;
          }

          // Check if top-level has flow_model or model key
          if (parsed?.flow_model) {
            return parsed.flow_model;
          }
          if (parsed?.model?.nodes && parsed?.model?.edges) {
            return parsed.model;
          }
        } catch {
          // Not valid JSON, try YAML-like parsing for simple cases
          // or skip YAML files (would need a YAML parser)
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment');

  try {
    const body = await request.json();
    const { toolName } = body as { toolName: string };

    if (!toolName) {
      return NextResponse.json(
        { success: false, error: 'Tool name is required' },
        { status: 400 }
      );
    }

    // Step 1: Activate matching CLI environment (or auto-create one)
    if (apiEndpoint && !apiEndpoint.includes('localhost')) {
      const { envName, error } = await findAndActivateEnv(apiEndpoint, apiKey || undefined, deploymentType || undefined);
      if (!envName) {
        return NextResponse.json(
          { success: false, error: `CLI environment setup failed: ${error}` },
          { status: 400 }
        );
      }
    }

    // Step 2: Export to temp directory
    const tempDir = path.join(os.tmpdir(), 'orchestrate-flow-model');
    await fs.promises.mkdir(tempDir, { recursive: true });
    const timestamp = Date.now();
    const zipFile = path.join(tempDir, `${toolName}-${timestamp}.zip`);
    const extractDir = path.join(tempDir, `${toolName}-${timestamp}`);

    const exportCmd = `orchestrate tools export -n "${toolName}" -o "${zipFile}"`;
    await execAsync(exportCmd, { timeout: 120000 });

    // Verify ZIP exists
    const zipExists = await fs.promises.access(zipFile).then(() => true).catch(() => false);
    if (!zipExists) {
      return NextResponse.json(
        { success: false, error: 'CLI export did not produce a file' },
        { status: 500 }
      );
    }

    // Step 3: Extract ZIP
    // CIO-exported ZIPs may contain absolute paths (//file.json, /connections/, etc.)
    // unzip strips these and writes warnings to stderr, returning exit code 1
    // The extraction still succeeds, so we tolerate exit code 1
    await fs.promises.mkdir(extractDir, { recursive: true });
    try {
      await execAsync(`unzip -o "${zipFile}" -d "${extractDir}"`, { timeout: 60000 });
    } catch (unzipError: unknown) {
      const err = unzipError as { code?: number; stdout?: string; stderr?: string; message?: string };
      const stderr = err.stderr || err.message || '';
      if (err.code === 1 && stderr.includes('stripped absolute path spec')) {
        // Extraction succeeded despite warnings — continue
      } else {
        throw unzipError;
      }
    }

    // Step 4: Find flow model in extracted files
    const model = await findFlowModel(extractDir);

    // Step 5: Cleanup temp files
    await fs.promises.rm(zipFile, { force: true }).catch(() => {});
    await fs.promises.rm(extractDir, { recursive: true, force: true }).catch(() => {});

    if (!model) {
      // List what was extracted for debugging
      let extractedFiles: string[] = [];
      try {
        const listFiles = async (dir: string, prefix = ''): Promise<string[]> => {
          const files: string[] = [];
          const entries = await fs.promises.readdir(dir, { withFileTypes: true });
          for (const e of entries) {
            if (e.isDirectory()) {
              files.push(...await listFiles(path.join(dir, e.name), `${prefix}${e.name}/`));
            } else {
              files.push(`${prefix}${e.name}`);
            }
          }
          return files;
        };
        extractedFiles = await listFiles(extractDir);
      } catch { /* ignore */ }

      return NextResponse.json({
        success: false,
        error: 'Flow model (nodes/edges) not found in exported files. The export may contain only Python source code without a compiled model.',
        extractedFiles,
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        model,
        source: 'cli-export',
      },
    });
  } catch (error) {
    if (error instanceof Error) {
      const msg = error.message;
      if (msg.includes('command not found') || msg.includes('ENOENT')) {
        return NextResponse.json(
          { success: false, error: 'Orchestrate CLI not found. Install it or use a local environment.' },
          { status: 500 }
        );
      }
      if (msg.includes('not found') || msg.includes('No tool')) {
        return NextResponse.json(
          { success: false, error: 'Flow not found in the active CLI environment.' },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { success: false, error: msg },
        { status: 500 }
      );
    }
    return NextResponse.json(
      { success: false, error: 'Failed to extract flow model via CLI' },
      { status: 500 }
    );
  }
}
