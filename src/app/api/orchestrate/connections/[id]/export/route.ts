/**
 * API Route: Connection Export
 * GET /api/orchestrate/connections/[id]/export
 * 
 * Returns connection data formatted as YAML for download
 * Note: Credentials are NOT exported for security
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

function createInstance(request: NextRequest): OrchestrateInstance | { error: string } | null {
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

  if (!apiEndpoint) {
    return { error: 'API endpoint is required' };
  }

  // Check if this is a local environment
  const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');

  // Only require API key for non-local environments
  if (!isLocalEnv && !apiKey) {
    return { error: 'API key is required for cloud/cpd environments' };
  }

  return {
    id: 'current',
    name: 'Current Instance',
    apiEndpoint,
    apiKey: apiKey || '',
    deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
    createdAt: new Date().toISOString(),
  };
}

/**
 * Convert connection data to YAML format
 * NOTE: Credentials are intentionally excluded for security
 */
function connectionToYaml(connection: Record<string, unknown>): string {
  // Extract relevant fields for export (excluding sensitive data)
  const exportFields: Record<string, unknown> = {
    spec_version: 'v1',
    kind: 'connection',
    name: connection.name,
    display_name: connection.displayName || connection.display_name,
    description: connection.description,
  };

  // Add app type
  if (connection.appType || connection.app_type || connection.type) {
    exportFields.app_type = connection.appType || connection.app_type || connection.type;
  }

  // Add base URL
  if (connection.baseUrl || connection.base_url) {
    exportFields.base_url = connection.baseUrl || connection.base_url;
  }

  // Add auth configuration (without actual credentials)
  const authConfig: Record<string, unknown> = {};
  
  if (connection.authType || connection.auth_type) {
    authConfig.type = connection.authType || connection.auth_type;
  }
  
  if (connection.tokenUrl || connection.token_url) {
    authConfig.token_url = connection.tokenUrl || connection.token_url;
  }
  
  if (connection.authorizationUrl || connection.authorization_url) {
    authConfig.authorization_url = connection.authorizationUrl || connection.authorization_url;
  }
  
  if (connection.scopes && Array.isArray(connection.scopes)) {
    authConfig.scopes = connection.scopes;
  }

  if (Object.keys(authConfig).length > 0) {
    exportFields.auth = authConfig;
  }

  // Add comment about credentials
  const yamlContent = objectToYaml(exportFields, 0);
  const securityNotice = `# Connection Export
# NOTE: Credentials (API keys, client secrets, etc.) are NOT included for security.
# You will need to configure credentials after importing this connection.

`;
  
  return securityNotice + yamlContent;
}

/**
 * Simple YAML serializer
 */
function objectToYaml(obj: unknown, indent: number = 0): string {
  const spaces = '  '.repeat(indent);
  
  if (obj === null || obj === undefined) {
    return 'null';
  }
  
  if (typeof obj === 'string') {
    if (obj.includes('\n')) {
      const lines = obj.split('\n').map(line => spaces + '  ' + line).join('\n');
      return '|\n' + lines;
    }
    if (obj.includes(':') || obj.includes('#') || obj.includes("'") || 
        obj.includes('"') || obj.startsWith(' ') || obj.endsWith(' ') || 
        obj === '' || obj.includes('{{')) {
      return `"${obj.replace(/"/g, '\\"')}"`;
    }
    return obj;
  }
  
  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return String(obj);
  }
  
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    
    const isSimple = obj.every(item => typeof item !== 'object' || item === null);
    if (isSimple) {
      return obj.map(item => `\n${spaces}- ${objectToYaml(item, 0)}`).join('');
    }
    
    return obj.map(item => {
      if (typeof item === 'object' && item !== null) {
        const content = objectToYaml(item, indent + 1);
        const lines = content.split('\n').filter(l => l.trim());
        if (lines.length > 0) {
          const firstLine = lines[0].trim();
          const rest = lines.slice(1).join('\n');
          return `\n${spaces}- ${firstLine}${rest ? '\n' + rest : ''}`;
        }
      }
      return `\n${spaces}- ${objectToYaml(item, 0)}`;
    }).join('');
  }
  
  if (typeof obj === 'object') {
    const entries = Object.entries(obj as Record<string, unknown>)
      .filter(([, value]) => value !== undefined && value !== null);
    
    if (entries.length === 0) return '{}';
    
    return entries.map(([key, value]) => {
      const yamlValue = objectToYaml(value, indent + 1);
      
      if (typeof value === 'object' && value !== null) {
        if (Array.isArray(value) && value.length > 0) {
          return `${spaces}${key}:${yamlValue}`;
        }
        if (Object.keys(value).length > 0) {
          return `${spaces}${key}:\n${yamlValue}`;
        }
        return `${spaces}${key}: {}`;
      }
      
      if (yamlValue.startsWith('|')) {
        return `${spaces}${key}: ${yamlValue}`;
      }
      
      return `${spaces}${key}: ${yamlValue}`;
    }).join('\n');
  }
  
  return String(obj);
}

/**
 * GET /api/orchestrate/connections/[id]/export
 * Export connection as YAML (without credentials)
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const instance = createInstance(request);

    if (!instance || 'error' in instance) {
      return NextResponse.json(
        { success: false, error: instance && 'error' in instance ? instance.error : 'Instance credentials required' },
        { status: 401 }
      );
    }

    const client = new OrchestrateClient(instance);
    const connection = await client.getConnection(id);

    // Convert to YAML
    const yaml = connectionToYaml(connection as unknown as Record<string, unknown>);
    
    // Create filename from connection name
    const filename = `${(connection.name || 'connection').replace(/[^a-zA-Z0-9-_]/g, '_')}.yaml`;

    // Return as downloadable YAML file
    return new NextResponse(yaml, {
      headers: {
        'Content-Type': 'application/x-yaml',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to export connection' },
      { status: 500 }
    );
  }
}
