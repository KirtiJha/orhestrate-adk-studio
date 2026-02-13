/**
 * API Route: Flow Export
 * GET /api/orchestrate/flows/[id]/export
 * 
 * Exports a flow (which is a tool with kind=flow) as YAML.
 * The flow model (nodes/edges DAG) is included in the export.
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

  const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');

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
 * GET /api/orchestrate/flows/[id]/export
 * Export flow as JSON (includes flow model with nodes/edges)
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

    // Build export payload with flow model
    const exportData = {
      spec_version: 'v1',
      kind: 'flow',
      name: tool.name,
      display_name: tool.display_name || tool.displayName,
      description: tool.description,
      input_schema: tool.input_schema || tool.inputSchema,
      output_schema: tool.output_schema || tool.outputSchema,
      binding: tool.binding,
    };

    const filename = `${(tool.name || 'flow').replace(/[^a-zA-Z0-9-_]/g, '_')}.json`;

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      headers: {
        'Content-Type': 'application/json',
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
      { success: false, error: 'Failed to export flow' },
      { status: 500 }
    );
  }
}
