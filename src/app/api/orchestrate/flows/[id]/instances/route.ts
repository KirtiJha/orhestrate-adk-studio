/**
 * API Route: Flow Instances (Runs)
 * GET /api/orchestrate/flows/[id]/instances
 * 
 * Fetches flow run instances from the Orchestrate API.
 * Uses OrchestrateClient.authenticatedRequest() for proper auth
 * (handles IAM, MCSP, CPD, and local auth flows).
 * 
 * Endpoint: GET /v1/orchestrate/flows/?flow_id={id}
 * Returns execution history: status, instance_id, timestamps.
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient } from '@/lib/orchestrate/client';
import type { OrchestrateInstance } from '@/types/orchestrate';

function createInstance(request: NextRequest): OrchestrateInstance | { error: string } {
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

  if (!apiEndpoint) return { error: 'API endpoint is required' };
  const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');
  if (!isLocalEnv && !apiKey) return { error: 'API key is required for cloud/cpd environments' };

  return {
    id: 'current',
    name: 'Current Instance',
    apiEndpoint,
    apiKey: apiKey || '',
    deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
    createdAt: new Date().toISOString(),
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await params; // consume params (route segment not used directly)
    const instance = createInstance(request);

    if ('error' in instance) {
      return NextResponse.json(
        { success: false, error: instance.error },
        { status: 401 }
      );
    }

    // The flow_id from binding.flow.flow_id is passed as a query param
    // because the tool ID !== flow ID
    const url = new URL(request.url);
    const actualFlowId = url.searchParams.get('flow_id');
    const page = url.searchParams.get('page') || '1';
    const pageSize = url.searchParams.get('page_size') || '20';
    const state = url.searchParams.get('state') || '';

    if (!actualFlowId) {
      return NextResponse.json({
        success: true,
        data: [],
        message: 'No flow_id available — cannot fetch instances',
      });
    }

    const client = new OrchestrateClient(instance);

    try {
      // Build query params per the API spec
      let queryStr = `flow_id=${encodeURIComponent(actualFlowId)}&page=${page}&page_size=${pageSize}&root_only=true`;
      if (state) queryStr += `&state=${encodeURIComponent(state)}`;

      // Use the client's authenticated request — handles IAM, MCSP, CPD, and local auth
      // The API returns an array directly per the OpenAPI spec
      const data = await client.authenticatedRequest<unknown>(
        'GET',
        `/orchestrate/flows/?${queryStr}`,
      );

      // Handle both array response (per spec) and object wrapper
      let instances: unknown[];
      if (Array.isArray(data)) {
        instances = data;
      } else if (data && typeof data === 'object') {
        const obj = data as Record<string, unknown>;
        instances = (obj.data || obj.results || []) as unknown[];
      } else {
        instances = [];
      }

      return NextResponse.json({
        success: true,
        data: instances,
      });
    } catch (apiError) {
      // Flow instances API may not be available in all environments
      const statusCode = (apiError as { statusCode?: number }).statusCode;
      if (statusCode === 404) {
        return NextResponse.json({
          success: true,
          data: [],
          message: 'Flow instances API not available in this environment',
        });
      }
      const errorMsg = apiError instanceof Error ? apiError.message : 'Unknown API error';
      return NextResponse.json(
        { success: false, error: errorMsg },
        { status: statusCode || 500 }
      );
    }
  } catch (error) {
    // Don't fail hard — instances are supplementary data
    return NextResponse.json({
      success: true,
      data: [],
      message: error instanceof Error ? error.message : 'Flow instances not available',
    });
  }
}
