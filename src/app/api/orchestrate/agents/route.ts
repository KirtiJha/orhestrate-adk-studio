/**
 * API Route: List Agents
 * GET /api/orchestrate/agents
 * 
 * SECURITY:
 * - Rate limited (standard: 100 requests/minute)
 * - Requires authenticated headers
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';
import { withRateLimit, standardRateLimit } from '@/lib/security/rate-limit';

async function handler(request: NextRequest) {
  try {
    // Get instance details from headers (passed from client)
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
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const agents = await client.listAgents({ query, limit, offset, sort });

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

export const GET = withRateLimit(handler, standardRateLimit);
