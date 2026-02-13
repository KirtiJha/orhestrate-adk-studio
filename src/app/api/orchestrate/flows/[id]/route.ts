/**
 * API Route: Flow Operations (Get)
 * GET /api/orchestrate/flows/[id]
 * 
 * Flows are tools with type/kind === 'flow'. The flow model (nodes/edges)
 * is stored in binding.flow.model.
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
 * GET /api/orchestrate/flows/[id]
 * Get a specific flow by ID (fetches tool details which includes binding.flow.model)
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

    return NextResponse.json({
      success: true,
      data: tool,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch flow details' },
      { status: 500 }
    );
  }
}
