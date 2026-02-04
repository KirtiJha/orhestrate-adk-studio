/**
 * API Route: Deploy/Undeploy Agent
 * POST /api/orchestrate/agents/[id]/deploy
 * 
 * Body: { action: 'deploy' | 'undeploy' }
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
 * POST /api/orchestrate/agents/[id]/deploy
 * Deploy or undeploy an agent
 */
export async function POST(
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

    const body = await request.json();
    const { action } = body;

    if (!action || !['deploy', 'undeploy'].includes(action)) {
      return NextResponse.json(
        { success: false, error: 'Invalid action. Must be "deploy" or "undeploy"' },
        { status: 400 }
      );
    }

    const client = new OrchestrateClient(instance);

    if (action === 'deploy') {
      const result = await client.deployAgent(id);
      return NextResponse.json({
        success: true,
        message: 'Agent deployed successfully',
        data: result,
      });
    } else {
      const result = await client.undeployAgent(id);
      return NextResponse.json({
        success: true,
        message: 'Agent undeployed successfully',
        data: result,
      });
    }
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: `Failed to perform deploy action: ${errorMessage}` },
      { status: 500 }
    );
  }
}

/**
 * GET /api/orchestrate/agents/[id]/deploy
 * Get deployment status of an agent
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
    const status = await client.getAgentDeploymentStatus(id);

    return NextResponse.json({
      success: true,
      data: status,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to get deployment status' },
      { status: 500 }
    );
  }
}
