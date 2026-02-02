/**
 * API Route: Models
 * GET /api/orchestrate/models
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

export async function GET(request: NextRequest) {
  try {
    // Get instance details from headers
    const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd';

    // Check if we want embeddings models
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');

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
    
    if (type === 'embeddings') {
      const response = await client.listEmbeddingsModels();
      return NextResponse.json({
        success: true,
        data: response.resources || [],
      });
    }

    // Default: return all models
    const models = await client.listModels();

    return NextResponse.json({
      success: true,
      data: models,
    });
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
