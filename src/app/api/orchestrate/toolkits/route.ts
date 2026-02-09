/**
 * API Route: List Toolkits
 * GET /api/orchestrate/toolkits
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import { listToolkitsCli } from '@/lib/orchestrate/cli';
import type { OrchestrateInstance } from '@/types/orchestrate';

export async function GET(request: NextRequest) {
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

    // For local environments, try REST API first then fall back to CLI
    if (isLocalEnv) {
      // Try REST API first (may work on newer ADK versions)
      try {
        console.log('[Toolkits API] Trying REST API for local environment');
        const instance: OrchestrateInstance = {
          id: 'local',
          name: 'Local Developer Edition',
          apiEndpoint,
          apiKey: '',
          deploymentType: 'local',
          createdAt: new Date().toISOString(),
        };

        const client = new OrchestrateClient(instance);
        const toolkits = await client.listToolkits();
        
        if (toolkits && toolkits.length > 0) {
          console.log(`[Toolkits API] REST API returned ${toolkits.length} toolkits`);
          return NextResponse.json({
            success: true,
            data: toolkits,
          });
        }
        console.log('[Toolkits API] REST API returned empty, trying CLI fallback');
      } catch (restError) {
        console.log('[Toolkits API] REST API failed, falling back to CLI:',
          restError instanceof Error ? restError.message : restError);
      }

      // Fall back to CLI
      console.log('[Toolkits API] Using CLI for local environment');
      const cliToolkits = await listToolkitsCli();
      
      // Transform CLI output to match expected Toolkit interface
      const toolkits = cliToolkits.map(t => ({
        name: t.name,
        description: t.description,
        kind: t.kind,
        tools_count: t.tools_count,
      }));
      
      return NextResponse.json({
        success: true,
        data: toolkits,
      });
    }

    // For remote environments, use REST API
    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: (deploymentType as 'cloud' | 'cpd') || 'cloud',
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const toolkits = await client.listToolkits();

    return NextResponse.json({
      success: true,
      data: toolkits,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch toolkits' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/orchestrate/toolkits - Create a new toolkit
 */
export async function POST(request: NextRequest) {
  try {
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

    const body = await request.json();

    const instance: OrchestrateInstance = {
      id: 'current',
      name: 'Current Instance',
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : ((deploymentType as 'cloud' | 'cpd') || 'cloud'),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const toolkit = await client.createToolkit(body);

    return NextResponse.json({
      success: true,
      data: toolkit,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to create toolkit' },
      { status: 500 }
    );
  }
}
