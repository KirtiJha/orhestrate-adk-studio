/**
 * API Route: List Tools
 * GET /api/orchestrate/tools
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

export async function GET(request: NextRequest) {
  try {
    // Get instance details from headers
    const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'saas' | 'onprem';

    if (!apiEndpoint || !apiKey) {
      return NextResponse.json(
        { success: false, error: 'Instance credentials required' },
        { status: 401 }
      );
    }

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey,
      deploymentType: (deploymentType as 'cloud' | 'cpd') || 'cloud',
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const tools = await client.listTools();

    // Debug: Log first tool's structure to see available fields
    if (tools && tools.length > 0) {
      console.log('[Tools API] Sample tool response structure:', JSON.stringify(tools[0], null, 2));
      console.log('[Tools API] Total tools:', tools.length);
    }

    return NextResponse.json({
      success: true,
      data: tools,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch tools' },
      { status: 500 }
    );
  }
}
