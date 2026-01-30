/**
 * API Route: Tool Operations (Get, Delete)
 * GET/DELETE /api/orchestrate/tools/[id]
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
 * GET /api/orchestrate/tools/[id]
 * Get a specific tool by ID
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
      { success: false, error: 'Failed to fetch tool' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/orchestrate/tools/[id]
 * Delete a tool by ID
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
    await client.deleteTool(id);

    return NextResponse.json({
      success: true,
      message: 'Tool deleted successfully',
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to delete tool' },
      { status: 500 }
    );
  }
}
