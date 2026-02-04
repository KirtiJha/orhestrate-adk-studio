/**
 * API Route: Knowledge Base Operations by ID
 * GET/DELETE /api/orchestrate/knowledge-bases/[id]
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Get instance details from headers
    const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

    if (!apiEndpoint) {
      return NextResponse.json(
        { success: false, error: 'API endpoint is required' },
        { status: 401 }
      );
    }

    // Check if this is a local environment
    const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');

    // Only require API key for non-local environments
    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { success: false, error: 'API key is required for cloud/cpd environments' },
        { status: 401 }
      );
    }

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const knowledgeBase = await client.getKnowledgeBase(id);

    return NextResponse.json({
      success: true,
      data: knowledgeBase,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch knowledge base' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    // Get instance details from headers
    const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

    if (!apiEndpoint) {
      return NextResponse.json(
        { success: false, error: 'API endpoint is required' },
        { status: 401 }
      );
    }

    // Check if this is a local environment
    const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');

    // Only require API key for non-local environments
    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { success: false, error: 'API key is required for cloud/cpd environments' },
        { status: 401 }
      );
    }

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    await client.deleteKnowledgeBase(id);

    return NextResponse.json({
      success: true,
      message: 'Knowledge base deleted successfully',
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to delete knowledge base' },
      { status: 500 }
    );
  }
}
