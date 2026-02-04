/**
 * API Route: Tool Export
 * GET /api/orchestrate/tools/[id]/export
 * 
 * Returns tool data formatted as YAML for download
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
 * Convert tool data to YAML format
 */
function toolToYaml(tool: Record<string, unknown>): string {
  // Extract relevant fields for export
  const exportFields: Record<string, unknown> = {
    spec_version: 'v1',
    kind: tool.kind || tool.type || 'python',
    name: tool.name,
    display_name: tool.displayName || tool.display_name,
    description: tool.description,
  };

  // Add connection reference if present
  if (tool.connection || tool.connectionRef || tool.connection_ref) {
    exportFields.connection = tool.connection || tool.connectionRef || tool.connection_ref;
  }

  // Add Python-specific fields
  if (tool.kind === 'python' || tool.type === 'python' || tool.pythonCode || tool.python_code) {
    if (tool.pythonCode || tool.python_code || tool.code) {
      exportFields.python_code = tool.pythonCode || tool.python_code || tool.code;
    }
    if (tool.requirements) {
      exportFields.requirements = tool.requirements;
    }
  }

  // Add OpenAPI-specific fields
  if (tool.kind === 'openapi' || tool.type === 'openapi') {
    if (tool.openApiSpec || tool.openapi_spec || tool.spec) {
      exportFields.openapi_spec = tool.openApiSpec || tool.openapi_spec || tool.spec;
    }
    if (tool.operationId || tool.operation_id) {
      exportFields.operation_id = tool.operationId || tool.operation_id;
    }
    if (tool.serverUrl || tool.server_url) {
      exportFields.server_url = tool.serverUrl || tool.server_url;
    }
  }

  // Add parameters/inputs if present
  if (tool.parameters || tool.inputs) {
    exportFields.parameters = tool.parameters || tool.inputs;
  }

  // Add outputs if present
  if (tool.outputs) {
    exportFields.outputs = tool.outputs;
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
    // Check if string needs quoting or block style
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
 * GET /api/orchestrate/tools/[id]/export
 * Export tool as YAML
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
    const tool = await client.getTool(id);

    // Convert to YAML
    const yaml = toolToYaml(tool as unknown as Record<string, unknown>);
    
    // Create filename from tool name
    const filename = `${(tool.name || 'tool').replace(/[^a-zA-Z0-9-_]/g, '_')}.yaml`;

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
      { success: false, error: 'Failed to export tool' },
      { status: 500 }
    );
  }
}
