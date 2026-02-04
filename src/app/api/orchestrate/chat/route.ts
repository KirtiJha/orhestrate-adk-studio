/**
 * API Route: Chat with Agent
 * POST /api/orchestrate/chat
 * 
 * Sends a message to an agent and returns the response.
 * Uses the Orchestrate runs API to communicate with agents.
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

interface ChatRequest {
  agentId: string;
  message: string;
  threadId?: string;
}

interface ChatResponse {
  threadId: string;
  runId: string;
  messages: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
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

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : ((deploymentType as 'cloud' | 'cpd') || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    
    // Create a run to send the message
    const runResponse = await client.createRun(agentId, message, threadId);

    // Wait for the run to complete
    const runStatus = await client.waitForRunCompletion(runResponse.run_id);

    // Get thread messages
    const messages = await client.getThreadMessages(runResponse.thread_id);

    return NextResponse.json({
      success: true,
      data: {
        threadId: runResponse.thread_id,
        runId: runResponse.run_id,
        status: runStatus.status,
        messages: messages,
      } as ChatResponse
    });

  } catch (error) {
    console.error('Chat error:', error);
    
    if (error instanceof OrchestrateApiError) {
      // For local environments, handle specific errors gracefully
      if (isLocalEnv && error.statusCode === 404) {
        return NextResponse.json(
          { success: false, error: 'Agent not found or not available for chat' },
          { status: 404 }
        );
      }
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to chat with agent' },
      { status: 500 }
    );
  }
}
