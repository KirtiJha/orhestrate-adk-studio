/**
 * API Route: Toolkit Export
 * GET /api/orchestrate/toolkits/[id]/export
 * 
 * Returns toolkit data formatted as YAML for download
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
 * Convert toolkit data to YAML format
 */
function toolkitToYaml(toolkit: Record<string, unknown>): string {
  // Extract relevant fields for export
  const exportFields: Record<string, unknown> = {
    spec_version: 'v1',
    kind: toolkit.kind || toolkit.type || 'toolkit',
    name: toolkit.name,
    display_name: toolkit.displayName || toolkit.display_name,
    description: toolkit.description,
  };

  // Add tools list
  if (toolkit.tools && Array.isArray(toolkit.tools) && toolkit.tools.length > 0) {
    exportFields.tools = toolkit.tools;
  }

  // Add MCP-specific configuration
  if (toolkit.kind === 'mcp' || toolkit.type === 'mcp') {
    const mcpConfig: Record<string, unknown> = {};
    
    if (toolkit.serverUrl || toolkit.server_url) {
      mcpConfig.server_url = toolkit.serverUrl || toolkit.server_url;
    }
    if (toolkit.transport) {
      mcpConfig.transport = toolkit.transport;
    }
    if (toolkit.command) {
      mcpConfig.command = toolkit.command;
    }
    if (toolkit.args) {
      mcpConfig.args = toolkit.args;
    }
    if (toolkit.env) {
      mcpConfig.env = toolkit.env;
    }
    
    if (Object.keys(mcpConfig).length > 0) {
      exportFields.mcp = mcpConfig;
    }
  }

  // Add connection reference if present
  if (toolkit.connection || toolkit.connectionRef || toolkit.connection_ref) {
    exportFields.connection = toolkit.connection || toolkit.connectionRef || toolkit.connection_ref;
  }

  // Convert to YAML format
  return objectToYaml(exportFields, 0);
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
 * GET /api/orchestrate/toolkits/[id]/export
 * Export toolkit as YAML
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
    const toolkit = await client.getToolkit(id);

    // Convert to YAML
    const yaml = toolkitToYaml(toolkit as unknown as Record<string, unknown>);
    
    // Create filename from toolkit name
    const filename = `${(toolkit.name || 'toolkit').replace(/[^a-zA-Z0-9-_]/g, '_')}.yaml`;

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
      { success: false, error: 'Failed to export toolkit' },
      { status: 500 }
    );
  }
}
