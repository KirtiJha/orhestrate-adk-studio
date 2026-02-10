/**
 * API Route: Transfer Import
 * POST /api/orchestrate/transfer/import
 * 
 * Imports a component (from YAML) into the target environment.
 * Used by the Transfer feature to import components exported from another environment.
 */

import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';
import * as yaml from 'yaml';
import { execAsync } from '@/lib/orchestrate/cli';

interface TransferImportRequest {
  componentType: 'agent' | 'tool' | 'toolkit' | 'connection';
  componentName: string;
  yamlContent: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: TransferImportRequest = await request.json();
    const { componentType, componentName, yamlContent } = body;

    if (!componentType || !componentName || !yamlContent) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: componentType, componentName, yamlContent' },
        { status: 400 }
      );
    }

    // Get target environment headers
    const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

    if (!apiEndpoint) {
      return NextResponse.json(
        { success: false, error: 'Target environment endpoint is required' },
        { status: 400 }
      );
    }

    const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');

    // For local environments, use CLI
    if (isLocalEnv) {
      return await importViaCli(componentType, componentName, yamlContent);
    }

    // For cloud/cpd environments, use API
    if (!apiKey) {
      return NextResponse.json(
        { success: false, error: 'API key is required for cloud/cpd environments' },
        { status: 400 }
      );
    }

    return await importViaApi(componentType, componentName, yamlContent, apiEndpoint, apiKey, deploymentType || 'cloud');
  } catch (error) {
    console.error('[Transfer Import] Error:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Import failed'
      },
      { status: 500 }
    );
  }
}

/**
 * Import via CLI for local environments
 * 
 * Uses the correct CLI commands matching the working import-cli/route.ts:
 * - Agents: orchestrate agents import -f <file>
 * - Tools: orchestrate tools import -k yaml -f <file> [-a <app_id>]
 * - Toolkits: orchestrate toolkits import -f <file>
 * - Connections: orchestrate connections add -a <app_id> + configure
 */
async function importViaCli(
  componentType: string,
  componentName: string,
  yamlContent: string
): Promise<NextResponse> {
  // Create temp directory and file
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'orchestrate-transfer-'));
  const tempFile = path.join(tempDir, `${componentName}.yaml`);

  try {
    // Parse YAML for component-specific fields
    const parsedYaml = yaml.parse(yamlContent);

    // Normalize agent kind before writing - CIO API may return 'agent' as resource type
    // but CLI expects 'native' or 'external'
    let normalizedYamlContent = yamlContent;
    if (componentType === 'agent') {
      const validAgentKinds = ['native', 'external'];
      if (parsedYaml.kind && !validAgentKinds.includes(parsedYaml.kind)) {
        console.log(`[Transfer Import CLI] Normalizing agent kind from "${parsedYaml.kind}" to "native"`);
        parsedYaml.kind = 'native';
        normalizedYamlContent = yaml.stringify(parsedYaml);
      }
    }

    // Write YAML to temp file (use normalized content)
    await fs.writeFile(tempFile, normalizedYamlContent, 'utf-8');
    console.log(`[Transfer Import CLI] Wrote temp file: ${tempFile}`);

    // Build CLI command based on component type
    let command: string;
    switch (componentType) {
      case 'agent':
        // Agent import: just -f flag, no -r
        command = `orchestrate agents import -f "${tempFile}"`;
        break;
        
      case 'tool':
        // Tool import: -k yaml -f <file> [-a <app_id>]
        // For YAML tools exported from the API, we import them as kind=yaml
        command = `orchestrate tools import -k yaml -f "${tempFile}"`;
        
        // Extract ALL app_id references — the tool may need connections configured
        const toolAppIds: string[] = [];
        
        // Direct app_id field
        if (parsedYaml.app_id) {
          toolAppIds.push(parsedYaml.app_id as string);
        }
        
        // Check connection_name / connection fields
        if (parsedYaml.connection_name && !toolAppIds.includes(parsedYaml.connection_name as string)) {
          toolAppIds.push(parsedYaml.connection_name as string);
        }
        if (parsedYaml.connection && typeof parsedYaml.connection === 'string' && !toolAppIds.includes(parsedYaml.connection as string)) {
          toolAppIds.push(parsedYaml.connection as string);
        }
        
        // Filter out IBM-suffixed versions for local ADK
        const IBM_SUFFIX = '_ibm_184bdbd3';
        const uniqueToolAppIds = [...new Set(toolAppIds)].filter(id => !id.endsWith(IBM_SUFFIX));
        
        // Ensure required connections are configured before importing the tool
        // (Matching the logic from import-cli/route.ts)
        for (const appId of uniqueToolAppIds) {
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
          
          // Configure the connection for draft environment (in case it doesn't exist or isn't configured)
          try {
            await execAsync(`orchestrate connections add -a "${appId}"`, { timeout: 15000 });
            console.log(`[Transfer Import CLI] Connection "${appId}" added`);
          } catch (addErr) {
            const addErrMsg = addErr instanceof Error ? addErr.message : '';
            if (!addErrMsg.includes('already exists') && !addErrMsg.includes('already registered')) {
              console.warn(`[Transfer Import CLI] Could not add connection "${appId}": ${addErrMsg}`);
            }
          }
          
          try {
            await execAsync(`orchestrate connections configure -a "${appId}" --env draft --type team --kind ${inferredKind}`, { timeout: 15000 });
            console.log(`[Transfer Import CLI] Connection "${appId}" configured with kind: ${inferredKind}`);
          } catch (configErr) {
            const configErrMsg = configErr instanceof Error ? configErr.message : '';
            if (!configErrMsg.includes('already configured')) {
              console.warn(`[Transfer Import CLI] Could not configure connection "${appId}": ${configErrMsg}`);
            }
          }
          
          // Add the app-id flag to the import command
          command += ` -a "${appId}"`;
        }
        
        if (uniqueToolAppIds.length > 0) {
          console.log(`[Transfer Import CLI] Tool "${componentName}" using app_ids: ${uniqueToolAppIds.join(', ')}`);
        }
        break;
        
      case 'toolkit':
        // Toolkit import: just -f flag, no -r
        command = `orchestrate toolkits import -f "${tempFile}"`;
        break;
        
      case 'connection':
        // For connections, use 'add' + 'configure' approach
        // This matches the working logic in import-cli/route.ts
        return await importConnectionViaCli(parsedYaml, componentName, tempFile);
        
      default:
        throw new Error(`Unsupported component type: ${componentType}`);
    }

    console.log(`[Transfer Import CLI] Running: ${command}`);
    const { stdout, stderr } = await execAsync(command, { timeout: 60000 });

    if (stderr && !stderr.includes('already exists') && !stderr.includes('Warning') && !stderr.includes('WARNING')) {
      console.warn(`[Transfer Import CLI] stderr: ${stderr}`);
    }

    console.log(`[Transfer Import CLI] Success: ${componentName}`);

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${componentType}: ${componentName}`,
      output: stdout,
    });
  } catch (error) {
    console.error(`[Transfer Import CLI] Error:`, error);
    
    // Extract detailed error information including stderr
    let errorMessage = 'CLI import failed';
    let stderr = '';
    
    if (error && typeof error === 'object') {
      const execError = error as { message?: string; stderr?: string; stdout?: string };
      errorMessage = execError.message || errorMessage;
      stderr = execError.stderr || '';
      
      // If stderr has more details than the message, append it
      if (stderr && !errorMessage.includes(stderr)) {
        errorMessage = `${errorMessage}\n\nCLI Error Details:\n${stderr}`;
      }
    } else if (error instanceof Error) {
      errorMessage = error.message;
    }
    
    // Check if it's an "already exists" error (which is okay for transfers)
    if (errorMessage.includes('already exists')) {
      return NextResponse.json({
        success: true,
        message: `${componentType} ${componentName} already exists in target environment`,
        warning: 'Component already exists',
      });
    }

    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  } finally {
    // Cleanup temp files
    try {
      await fs.rm(tempDir, { recursive: true });
    } catch (e) {
      console.warn('[Transfer Import CLI] Failed to cleanup temp dir:', e);
    }
  }
}

/**
 * Import a connection via CLI using add + configure approach
 * Matches the working logic in import-cli/route.ts
 */
async function importConnectionViaCli(
  parsedYaml: Record<string, unknown>,
  componentName: string,
  tempFile: string
): Promise<NextResponse> {
  // Extract app_id from YAML
  const appId = (parsedYaml.app_id as string) || componentName;
  
  // For local ADK, strip IBM suffix if present (only needed in SaaS)
  const IBM_SUFFIX = '_ibm_184bdbd3';
  const isIbmSuffixed = appId.endsWith(IBM_SUFFIX);
  const effectiveAppId = isIbmSuffixed ? appId.slice(0, -IBM_SUFFIX.length) : appId;
  
  // Infer connection kind from app_id name or YAML kind field
  let connectionKind = (parsedYaml.kind as string) || '';
  
  // Skip 'connection' as a kind - it's not a valid CLI auth type
  if (!connectionKind || connectionKind === 'connection') {
    const appIdLower = effectiveAppId.toLowerCase();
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
    console.log(`[Transfer Import CLI] Inferred connection kind "${connectionKind}" from app_id "${effectiveAppId}"`);
  }

  console.log(`[Transfer Import CLI] Importing connection "${effectiveAppId}"${isIbmSuffixed ? ` (converted from "${appId}")` : ''}`);

  try {
    // Step 1: Add the connection
    const addCommand = `orchestrate connections add -a "${effectiveAppId}"`;
    console.log(`[Transfer Import CLI] Running: ${addCommand}`);
    
    try {
      const { stdout: addStdout } = await execAsync(addCommand, { timeout: 30000 });
      console.log(`[Transfer Import CLI] Connection add stdout: ${addStdout}`);
    } catch (addError) {
      const addErrorMsg = addError instanceof Error ? addError.message : '';
      // If connection already exists, that's OK - we can configure it
      if (!addErrorMsg.includes('already exists') && !addErrorMsg.includes('already registered')) {
        throw addError;
      }
      console.log(`[Transfer Import CLI] Connection "${effectiveAppId}" already exists, will configure it`);
    }

    // Step 2: Configure the connection for draft environment
    const configureCommand = `orchestrate connections configure -a "${effectiveAppId}" --env draft --type team --kind ${connectionKind}`;
    console.log(`[Transfer Import CLI] Running: ${configureCommand}`);
    
    try {
      const { stdout: configStdout } = await execAsync(configureCommand, { timeout: 30000 });
      console.log(`[Transfer Import CLI] Connection configure stdout: ${configStdout}`);
    } catch (configError) {
      // Configuration errors - log but don't fail
      const configErrMsg = configError instanceof Error ? configError.message : String(configError);
      console.warn(`[Transfer Import CLI] Connection configure warning for "${effectiveAppId}": ${configErrMsg}`);
      // Continue anyway - connection exists, just may not be fully configured
    }

    return NextResponse.json({
      success: true,
      message: `Connection "${effectiveAppId}" created successfully.${isIbmSuffixed ? ` (Converted from IBM-suffixed "${appId}")` : ''} Note: Credentials must be set manually.`,
      details: {
        appId: effectiveAppId,
        originalAppId: isIbmSuffixed ? appId : undefined,
        kind: connectionKind,
        method: 'add',
        note: 'Use orchestrate connections set-credentials to set credentials',
      },
    });
  } catch (error) {
    console.error(`[Transfer Import CLI] Failed to add connection "${effectiveAppId}":`, error);
    const errorMessage = error instanceof Error ? error.message : 'Connection import failed';
    
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}

/**
 * Exchange API key for access token
 * For MCSP (cloud) environments, the API key needs to be exchanged for an access token
 */
async function exchangeApiKeyForToken(
  apiEndpoint: string,
  apiKey: string,
  deploymentType: string
): Promise<string> {
  // Determine auth type based on endpoint
  const isCPD = apiEndpoint.includes('cpd-') || apiEndpoint.includes('/zen/') || deploymentType === 'cpd';
  
  if (isCPD) {
    // CPD uses IBM IAM
    const authUrl = 'https://iam.cloud.ibm.com/identity/token';
    const response = await fetch(authUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'urn:ibm:params:oauth:grant-type:apikey',
        apikey: apiKey,
      }).toString(),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`IAM token exchange failed: ${errorText}`);
    }

    const data = await response.json();
    return data.access_token;
  } else {
    // SaaS/MCSP uses MCSP token endpoint
    const authUrl = 'https://iam.platform.saas.ibm.com/siusermgr/api/1.0/apikeys/token';
    const response = await fetch(authUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        apikey: apiKey,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`MCSP token exchange failed: ${errorText}`);
    }

    const data = await response.json();
    // MCSP returns 'token' instead of 'access_token'
    return data.token || data.access_token;
  }
}

/**
 * Import via API for cloud/cpd environments
 * Uses proper token exchange for MCSP/IAM authentication
 */
async function importViaApi(
  componentType: string,
  componentName: string,
  yamlContent: string,
  apiEndpoint: string,
  apiKey: string,
  deploymentType: string = 'cloud'
): Promise<NextResponse> {
  // Parse the YAML to get the component data
  const parsedYaml = yaml.parse(yamlContent);

  try {
    // Exchange API key for access token
    console.log(`[Transfer Import API] Exchanging API key for token (${deploymentType})...`);
    const accessToken = await exchangeApiKeyForToken(apiEndpoint, apiKey, deploymentType);
    console.log(`[Transfer Import API] Token exchange successful`);

    // Build API URL based on component type
    // Remote API format: {base_url}/v1/orchestrate/{resource}
    let apiUrl: string;
    let payload: Record<string, unknown>;

    switch (componentType) {
      case 'agent':
        apiUrl = `${apiEndpoint}/v1/orchestrate/agents`;
        // Normalize kind - CIO API may return 'agent' as resource type
        const validAgentKinds = ['native', 'external'];
        const normalizedKind = (typeof parsedYaml.kind === 'string' && validAgentKinds.includes(parsedYaml.kind))
          ? parsedYaml.kind : 'native';
        payload = {
          name: parsedYaml.name || componentName,
          description: parsedYaml.description,
          instructions: parsedYaml.instructions || parsedYaml.system_prompt,
          llm: parsedYaml.llm,
          tools: parsedYaml.tools,
          toolkits: parsedYaml.toolkits,
          knowledge_bases: parsedYaml.knowledge_bases,
          collaborators: parsedYaml.collaborators,
          kind: normalizedKind,
          style: parsedYaml.style,
          spec_version: parsedYaml.spec_version,
          grounding: parsedYaml.grounding,
        };
        break;

      case 'tool':
        apiUrl = `${apiEndpoint}/v1/orchestrate/tools`;
        // For tools, we need to preserve the original structure
        payload = {
          app_id: parsedYaml.app_id || componentName,
          name: parsedYaml.name || componentName,
          description: parsedYaml.description,
          kind: parsedYaml.kind,
          spec: parsedYaml.spec,
          source: parsedYaml.source,
          operations: parsedYaml.operations,
          connection: parsedYaml.connection,
          authentication: parsedYaml.authentication,
        };
        break;

      case 'toolkit':
        apiUrl = `${apiEndpoint}/v1/orchestrate/toolkits`;
        payload = {
          name: parsedYaml.name || componentName,
          description: parsedYaml.description,
          tools: parsedYaml.tools,
          mcp: parsedYaml.mcp,
        };
        break;

      case 'connection':
        apiUrl = `${apiEndpoint}/v1/orchestrate/connections`;
        payload = {
          app_id: parsedYaml.app_id || componentName,
          name: parsedYaml.name || componentName,
          description: parsedYaml.description,
          kind: parsedYaml.kind,
          credentials: parsedYaml.credentials,
          config: parsedYaml.config,
        };
        break;

      default:
        throw new Error(`Unsupported component type: ${componentType}`);
    }

    // Remove undefined values from payload
    Object.keys(payload).forEach(key => {
      if (payload[key] === undefined) {
        delete payload[key];
      }
    });

    console.log(`[Transfer Import API] POST ${apiUrl}`);
    
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorMessage = errorData.message || errorData.error || errorData.detail || `API returned ${response.status}`;
      
      // Check if it's a "already exists" error
      if (response.status === 409 || errorMessage.includes('already exists')) {
        return NextResponse.json({
          success: true,
          message: `${componentType} ${componentName} already exists in target environment`,
          warning: 'Component already exists',
        });
      }
      
      throw new Error(errorMessage);
    }

    const data = await response.json();

    return NextResponse.json({
      success: true,
      message: `Successfully imported ${componentType}: ${componentName}`,
      data,
    });
  } catch (error) {
    console.error(`[Transfer Import API] Error:`, error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'API import failed'
      },
      { status: 500 }
    );
  }
}
