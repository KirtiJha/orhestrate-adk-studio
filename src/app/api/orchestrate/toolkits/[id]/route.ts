/**
 * API Route: Toolkit Operations (Get, Delete)
 * GET/DELETE /api/orchestrate/toolkits/[id]
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

function createInstance(request: NextRequest): OrchestrateInstance | null {
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd';

  if (!apiEndpoint || !apiKey) {
    return null;
  }

  return {
    id: 'current',
    name: 'Current Instance',
    apiEndpoint,
    apiKey,
    deploymentType: deploymentType || 'cloud',
    createdAt: new Date().toISOString(),
  };
}

/**
 * GET /api/orchestrate/toolkits/[id]
 * Get a specific toolkit by ID
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const instance = createInstance(request);

    if (!instance) {
      return NextResponse.json(
        { success: false, error: 'Instance credentials required' },
        { status: 401 }
      );
    }

    const client = new OrchestrateClient(instance);
    const toolkit = await client.getToolkit(id);

    return NextResponse.json({
      success: true,
      data: toolkit,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch toolkit' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/orchestrate/toolkits/[id]
 * Delete a toolkit by ID
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const instance = createInstance(request);

    if (!instance) {
      return NextResponse.json(
        { success: false, error: 'Instance credentials required' },
        { status: 401 }
      );
    }

    const client = new OrchestrateClient(instance);
    await client.deleteToolkit(id);

    return NextResponse.json({
      success: true,
      message: 'Toolkit deleted successfully',
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to delete toolkit' },
      { status: 500 }
    );
  }
}
