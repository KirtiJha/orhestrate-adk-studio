/**
 * API Route: Import Agent
 * POST /api/orchestrate/agents/import
 * 
 * Accepts agent definition in YAML or JSON format
 * 
 * SECURITY:
 * - Standard rate limiting (100 requests/minute)
 * - Requires authenticated headers
 * - Input validation on content
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';
import * as yaml from 'yaml';
import { withRateLimit, standardRateLimit } from '@/lib/security/rate-limit';
import { sanitizeString } from '@/lib/security';

function createInstance(request: NextRequest): OrchestrateInstance | { error: string } | null {
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

  if (!apiEndpoint) {
    return { error: 'API endpoint is required' };
  }

  // Check if this is a local environment
  const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');

  // Only require API key for non-local environments
  if (!isLocalEnv && !apiKey) {
    return { error: 'API key is required for cloud/cpd environments' };
  }

  return {
    id: 'current',
    name: 'Current Instance',
    apiEndpoint,
    apiKey: apiKey || '',
    deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
    createdAt: new Date().toISOString(),
  };
}

/**
 * Parse agent definition from various formats
 */
function parseAgentDefinition(content: string, format: string): Record<string, unknown> {
  if (format === 'yaml' || format === 'yml') {
    return yaml.parse(content) as Record<string, unknown>;
  } else if (format === 'json') {
    return JSON.parse(content) as Record<string, unknown>;
  }
  
  // Try to auto-detect format
  try {
    // Try JSON first
    return JSON.parse(content) as Record<string, unknown>;
  } catch {
    // Try YAML
    try {
      return yaml.parse(content) as Record<string, unknown>;
    } catch {
      throw new Error('Unable to parse agent definition. Please provide valid YAML or JSON.');
    }
  }
}

/**
 * POST /api/orchestrate/agents/import
 * Import an agent from YAML/JSON definition
 */
async function handler(request: NextRequest) {
  try {
    const instance = createInstance(request);

    if (!instance || 'error' in instance) {
      return NextResponse.json(
        { success: false, error: instance && 'error' in instance ? instance.error : 'Instance credentials required' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { content, format = 'auto', filename } = body;

    if (!content) {
      return NextResponse.json(
        { success: false, error: 'Agent definition content is required' },
        { status: 400 }
      );
    }

    // Sanitize filename to prevent log injection
    const safeFilename = filename ? sanitizeString(filename) : undefined;

    // Determine format from filename if provided
    let detectedFormat = format;
    if (format === 'auto' && safeFilename) {
      if (safeFilename.endsWith('.yaml') || safeFilename.endsWith('.yml')) {
        detectedFormat = 'yaml';
      } else if (safeFilename.endsWith('.json')) {
        detectedFormat = 'json';
      }
    }

    // Parse the agent definition
    let agentDef: Record<string, unknown>;
    try {
      agentDef = parseAgentDefinition(content, detectedFormat);
    } catch (parseError) {
      return NextResponse.json(
        { 
          success: false, 
          error: parseError instanceof Error ? parseError.message : 'Failed to parse agent definition' 
        },
        { status: 400 }
      );
    }

    // Validate required fields
    if (!agentDef.name) {
      return NextResponse.json(
        { success: false, error: 'Agent definition must include a "name" field' },
        { status: 400 }
      );
    }

    // Prepare agent payload for API
    const agentPayload = {
      name: agentDef.name as string,
      kind: agentDef.kind as string || 'native',
      spec_version: agentDef.spec_version as string || 'v1',
      description: agentDef.description as string,
      instructions: agentDef.instructions as string,
      llm: agentDef.llm as string,
      style: agentDef.style as string,
      tools: agentDef.tools as string[],
      collaborators: agentDef.collaborators as string[],
      grounding: agentDef.grounding,
    };

    const client = new OrchestrateClient(instance);
    const agent = await client.createAgent(agentPayload);

    return NextResponse.json({
      success: true,
      message: `Agent "${sanitizeString(agentPayload.name)}" imported successfully`,
      data: agent,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    // Sanitize error message in production
    const errorMessage = process.env.NODE_ENV === 'production' 
      ? 'Failed to import agent' 
      : error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}

export const POST = withRateLimit(handler, standardRateLimit);
