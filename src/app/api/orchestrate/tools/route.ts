/**
 * API Route: List Tools
 * GET /api/orchestrate/tools
 * 
 * For local environments: tries REST API first, falls back to CLI.
 * For remote environments: uses REST API via OrchestrateClient.
 */

import { NextRequest, NextResponse } from "next/server";
import { OrchestrateClient, OrchestrateApiError } from "@/lib/orchestrate";
import { listToolsCli } from "@/lib/orchestrate/cli";
import type { OrchestrateInstance } from "@/types/orchestrate";

export async function GET(request: NextRequest) {
  // Get instance details from headers
  const apiEndpoint = request.headers.get("x-orchestrate-endpoint");
  const apiKey = request.headers.get("x-orchestrate-apikey");
  const deploymentType = request.headers.get("x-orchestrate-deployment") as
    | "cloud"
    | "cpd"
    | "local";

  // Local environments don't require API key
  const isLocalEnv = deploymentType === 'local' || apiEndpoint?.includes('localhost');

  try {
    if (!apiEndpoint) {
      return NextResponse.json(
        { success: false, error: "API endpoint required" },
        { status: 401 },
      );
    }
    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { success: false, error: "API key required for remote environments" },
        { status: 401 },
      );
    }

    // For local environments, try REST API first then fall back to CLI
    if (isLocalEnv) {
      // Try REST API first (may work on newer ADK versions)
      try {
        console.log('[Tools API] Trying REST API for local environment');
        const instance: OrchestrateInstance = {
          id: "local",
          name: "Local Developer Edition",
          apiEndpoint,
          apiKey: '',
          deploymentType: "local",
          createdAt: new Date().toISOString(),
        };

        const client = new OrchestrateClient(instance);
        const tools = await client.listTools();
        
        if (tools && tools.length > 0) {
          console.log(`[Tools API] REST API returned ${tools.length} tools`);
          return NextResponse.json({
            success: true,
            data: tools,
          });
        }
        console.log('[Tools API] REST API returned empty, trying CLI fallback');
      } catch (restError) {
        console.log('[Tools API] REST API failed, falling back to CLI:', 
          restError instanceof Error ? restError.message : restError);
      }

      // Fall back to CLI
      console.log('[Tools API] Using CLI for local environment');
      const cliTools = await listToolsCli();
      
      // Transform CLI output to match expected Tool interface
      // Include id field for tool lookup (agent tools reference by ID)
      const tools = cliTools.map(t => ({
        id: t.id || '',
        name: t.name,
        displayName: t.display_name || t.name,
        description: t.description,
        kind: t.kind || 'python',
        app_id: t.app_id,
        connection: t.connection,
        toolkit_id: t.toolkit_id,
        input_schema: t.input_schema,
        output_schema: t.output_schema,
        createdOn: t.createdOn,
        updatedAt: t.updatedAt,
      }));
      
      return NextResponse.json({
        success: true,
        data: tools,
      });
    }

    // For remote environments, use REST API
    const instance: OrchestrateInstance = {
      id: "current",
      name: "Current Instance",
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: (deploymentType as "cloud" | "cpd") || "cloud",
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(instance);
    const tools = await client.listTools();

    return NextResponse.json({
      success: true,
      data: tools,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 },
      );
    }

    return NextResponse.json(
      { success: false, error: "Failed to fetch tools" },
      { status: 500 },
    );
  }
}
