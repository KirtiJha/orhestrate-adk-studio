/**
 * API Route: Streaming Chat with Agent using Runs API
 * POST /api/orchestrate/chat/stream
 * 
 * Uses the Orchestrate runs/stream API for enhanced chat with:
 * - Real-time streaming responses
 * - Tool call visibility
 * - Reasoning steps
 * - Guardrails support
 * 
 * Endpoint: POST /v1/orchestrate/runs/stream
 */

import { NextRequest } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

interface StreamChatRequest {
  agentId: string;
  message: string;
  threadId?: string;
  environmentId?: string;
  llmParams?: {
    temperature?: number;
    maxNewTokens?: number;
    topK?: number;
    topP?: number;
  };
  guardrails?: {
    hap?: { input?: { enabled: boolean }; output?: { enabled: boolean } };
    pii?: { input?: { enabled: boolean }; output?: { enabled: boolean } };
  };
  contextVariables?: Record<string, unknown>;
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
      return new Response(
        JSON.stringify({ success: false, error: 'API endpoint required' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!isLocalEnv && !apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'API key required for remote environments' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const body: StreamChatRequest = await request.json();
    const { agentId, message, threadId, environmentId, llmParams, guardrails, contextVariables } = body;

    if (!agentId || !message) {
      return new Response(
        JSON.stringify({ success: false, error: 'Agent ID and message are required' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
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
    
    // Get the streaming response from the client
    const streamResponse = await client.streamChatWithAgent(agentId, message, {
      threadId,
      environmentId,
      llmParams,
      guardrails,
      contextVariables,
    });

    // Return the streaming response directly
    return new Response(streamResponse.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Thread-ID': streamResponse.threadId || '',
      },
    });

  } catch (error) {
    console.error('Streaming chat error:', error);
    
    if (error instanceof OrchestrateApiError) {
      return new Response(
        JSON.stringify({ success: false, error: error.message, details: error.details }),
        { status: error.statusCode || 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Streaming chat failed' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
