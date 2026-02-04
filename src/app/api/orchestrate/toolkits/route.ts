/**
 * API Route: List Toolkits
 * GET /api/orchestrate/toolkits
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

export async function GET(request: NextRequest) {
  // Get instance details from headers
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

  // Local environments don't require API key
  const isLocalEnv = deploymentType === 'local' || apiEndpoint?.includes('localhost');

  try {
    if (!apiEndpoint) {
      return NextResponse.json(
        { success: false, error: 'API endpoint required' },
        { status: 401 }
      );
    }
    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { success: false, error: 'API key required for remote environments' },
        { status: 401 }
      );
    }

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : ((deploymentType as 'cloud' | 'cpd') || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const toolkits = await client.listToolkits();

    return NextResponse.json({
      success: true,
      data: toolkits,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      // For local environments, 404 means no resources exist yet - return empty array
      if (isLocalEnv && error.statusCode === 404) {
        return NextResponse.json({
          success: true,
          data: [],
        });
      }
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch toolkits' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/orchestrate/toolkits - Create a new toolkit
 */
export async function POST(request: NextRequest) {
  try {
    const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

    if (!apiEndpoint) {
      return NextResponse.json(
        { success: false, error: 'API endpoint required' },
        { status: 401 }
      );
    }

    // Local environments don't require API key
    const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');
    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { success: false, error: 'API key required for remote environments' },
        { status: 401 }
      );
    }

    const body = await request.json();

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : ((deploymentType as 'cloud' | 'cpd') || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const toolkit = await client.createToolkit(body);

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
      { success: false, error: 'Failed to create toolkit' },
      { status: 500 }
    );
  }
}
