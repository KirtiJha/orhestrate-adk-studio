/**
 * API Route: List Connections
 * GET /api/orchestrate/connections
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import { listConnectionsCli } from '@/lib/orchestrate/cli';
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
        console.log('[Connections API] Trying REST API for local environment');
        const instance: OrchestrateInstance = {
          id: 'local',
          name: 'Local Developer Edition',
          apiEndpoint,
          apiKey: '',
          deploymentType: 'local',
          createdAt: new Date().toISOString(),
        };

        const client = new OrchestrateClient(instance);
        const connections = await client.listConnections();
        
        if (connections && connections.length > 0) {
          console.log(`[Connections API] REST API returned ${connections.length} connections`);
          return NextResponse.json({
            success: true,
            data: connections,
          });
        }
        console.log('[Connections API] REST API returned empty, trying CLI fallback');
      } catch (restError) {
        console.log('[Connections API] REST API failed, falling back to CLI:',
          restError instanceof Error ? restError.message : restError);
      }

      // Fall back to CLI
      console.log('[Connections API] Using CLI for local environment');
      const cliConnections = await listConnectionsCli();
      
      // Transform CLI output to match expected Connection interface
      const connections = cliConnections.map(c => ({
        id: c.connection_id,
        connection_id: c.connection_id,
        app_id: c.app_id,
        name: c.name || c.app_id,
        // Map auth_type or kind to type field
        type: c.auth_type || c.kind || c.security_scheme || undefined,
        kind: c.auth_type || c.kind || c.security_scheme || undefined,
        auth_type: c.auth_type || c.security_scheme || undefined,
        environment: c.environment,
        preference: c.preference,
        credentials_entered: c.credentials_entered,
        status: c.credentials_entered ? 'connected' : (c.status || 'pending'),
      }));
      
      return NextResponse.json({
        success: true,
        data: connections,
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
    const connections = await client.listConnections();

    return NextResponse.json({
      success: true,
      data: connections,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to fetch connections' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/orchestrate/connections - Create a new connection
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
    const connection = await client.createConnection(body);

    return NextResponse.json({
      success: true,
      data: connection,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to create connection' },
      { status: 500 }
    );
  }
}
