/**
 * API Route: Connection Operations
 * DELETE /api/orchestrate/connections/[id]
 * 
 * Handles individual connection operations like delete.
 */

import { NextRequest, NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

const execAsync = promisify(exec);

/**
 * DELETE /api/orchestrate/connections/[id]
 * Delete a connection by ID or app_id
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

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

    // For local environments, use CLI
    if (isLocalEnv) {
      console.log(`[Connections API] Deleting connection via CLI: ${id}`);
      
      try {
        // The CLI uses --app-id for deletion
        const command = `orchestrate connections remove --app-id "${id}"`;
        console.log(`[Connections API] Executing: ${command}`);
        
        const { stdout, stderr } = await execAsync(command, { timeout: 30000 });
        
        if (stderr && !stderr.includes('WARNING') && !stderr.includes('[INFO]')) {
          console.warn(`[Connections API] CLI stderr: ${stderr}`);
        }
        
        console.log(`[Connections API] Connection deleted successfully: ${stdout}`);
        
        return NextResponse.json({
          success: true,
          message: `Connection "${id}" deleted successfully`,
        });
      } catch (error) {
        const execError = error as { stdout?: string; stderr?: string; message?: string };
        const errorMsg = execError.stderr || execError.stdout || execError.message || 'Unknown error';
        
        // Check if connection doesn't exist
        if (errorMsg.includes('not found') || errorMsg.includes('does not exist')) {
          return NextResponse.json(
            { success: false, error: `Connection "${id}" not found` },
            { status: 404 }
          );
        }
        
        console.error(`[Connections API] Failed to delete connection: ${errorMsg}`);
        return NextResponse.json(
          { success: false, error: `Failed to delete connection: ${errorMsg}` },
          { status: 500 }
        );
      }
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
    await client.deleteConnection(id);

    return NextResponse.json({
      success: true,
      message: `Connection "${id}" deleted successfully`,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to delete connection' },
      { status: 500 }
    );
  }
}
