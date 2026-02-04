/**
 * API Route: Chat with Agent
 * POST /api/orchestrate/chat
 * 
 * Sends a message to an agent and returns the response.
 * Uses the Orchestrate agent chat completions API:
 * POST /v1/orchestrate/{agent_id}/chat/completions
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

interface ChatRequest {
  agentId: string;
  message: string;
  threadId?: string; // For conversation continuity
}

export async function POST(request: NextRequest) {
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

    const body: ChatRequest = await request.json();
    const { agentId, message, threadId } = body;

    if (!agentId || !message) {
      return NextResponse.json(
        { success: false, error: 'Agent ID and message are required' },
        { status: 400 }
      );
    }

    // Create instance config for the client
    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    // Use OrchestrateClient which handles auth properly
    const client = new OrchestrateClient(instance);
    
    const result = await client.chatWithAgent(agentId, message, {
      threadId,
      stream: false,
    });

    return NextResponse.json({
      success: true,
      data: {
        threadId: result.threadId,
        response: result.response,
        model: result.model,
      }
    });

  } catch (error) {
    console.error('Chat error:', error);
    
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Chat failed' },
      { status: 500 }
    );
  }
}
