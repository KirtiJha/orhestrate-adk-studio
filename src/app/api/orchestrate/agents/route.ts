/**
 * API Route: List Agents
 * GET /api/orchestrate/agents
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

export async function GET(request: NextRequest) {
  try {
    // Get instance details from headers (passed from client)
    const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd';

    if (!apiEndpoint || !apiKey) {
      return NextResponse.json(
        { success: false, error: 'Instance credentials required' },
        { status: 401 }
      );
    }

    // Parse query params
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('query') || undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined;
    const offset = searchParams.get('offset') ? parseInt(searchParams.get('offset')!) : undefined;
    const sort = searchParams.get('sort') as 'recent' | 'asc' | 'desc' | undefined;

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey,
      deploymentType: deploymentType || 'cloud',
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const agents = await client.listAgents({ query, limit, offset, sort });

    // Debug: Log first agent's structure to see available fields
    if (agents && agents.length > 0) {
      console.log('[Agents API] Sample agent response structure:', JSON.stringify(agents[0], null, 2));
      console.log('[Agents API] Total agents:', agents.length);
    }

    return NextResponse.json({
      success: true,
      data: agents,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch agents' },
      { status: 500 }
    );
  }
}
