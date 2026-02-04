/**
 * API Route: Models
 * GET /api/orchestrate/models
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

// Common watsonx.ai models as fallback when API is not available
const COMMON_WATSONX_MODELS = [
  { id: 'watsonx/ibm/granite-3-8b-instruct', name: 'watsonx/ibm/granite-3-8b-instruct', label: 'IBM Granite 3 8B Instruct', type: 'chat', tags: ['preferred', 'granite'] },
  { id: 'watsonx/ibm/granite-3-2b-instruct', name: 'watsonx/ibm/granite-3-2b-instruct', label: 'IBM Granite 3 2B Instruct', type: 'chat', tags: ['granite'] },
  { id: 'watsonx/meta-llama/llama-3-1-70b-instruct', name: 'watsonx/meta-llama/llama-3-1-70b-instruct', label: 'Llama 3.1 70B Instruct', type: 'chat', tags: ['preferred', 'llama'] },
  { id: 'watsonx/meta-llama/llama-3-1-8b-instruct', name: 'watsonx/meta-llama/llama-3-1-8b-instruct', label: 'Llama 3.1 8B Instruct', type: 'chat', tags: ['llama'] },
  { id: 'watsonx/mistralai/mistral-large', name: 'watsonx/mistralai/mistral-large', label: 'Mistral Large', type: 'chat', tags: ['preferred', 'mistral'] },
  { id: 'watsonx/mistralai/mixtral-8x7b-instruct-v01', name: 'watsonx/mistralai/mixtral-8x7b-instruct-v01', label: 'Mixtral 8x7B Instruct', type: 'chat', tags: ['mistral'] },
];

export async function GET(request: NextRequest) {
  try {
    // Get instance details from headers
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

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : ((deploymentType as 'cloud' | 'cpd') || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);

    // Fetch chat models
    try {
      const response = await client.listModels();
      return NextResponse.json({
        success: true,
        data: response.resources || [],
      });
    } catch {
      // Models API not available - return common models as fallback
      return NextResponse.json({
        success: true,
        data: COMMON_WATSONX_MODELS,
        note: 'Models API not available - showing common watsonx.ai models',
        fallback: true,
      });
    }
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch models' },
      { status: 500 }
    );
  }
}
