/**
 * API Route: List Flows (Agentic Workflows)
 * GET /api/orchestrate/flows
 * 
 * Flows are tools with type/kind === 'flow'.
 * This route fetches all tools and filters to flow-type tools only.
 */

import { NextRequest, NextResponse } from "next/server";
import { OrchestrateClient, OrchestrateApiError } from "@/lib/orchestrate";
import { listToolsCli } from "@/lib/orchestrate/cli";
import type { OrchestrateInstance } from "@/types/orchestrate";

export async function GET(request: NextRequest) {
  const apiEndpoint = request.headers.get("x-orchestrate-endpoint");
  const apiKey = request.headers.get("x-orchestrate-apikey");
  const deploymentType = request.headers.get("x-orchestrate-deployment") as
    | "cloud"
    | "cpd"
    | "local";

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

    let allTools: Record<string, unknown>[] = [];

    if (isLocalEnv) {
      // Try REST API first, fall back to CLI
      try {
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
          allTools = tools as unknown as Record<string, unknown>[];
        }
      } catch {
        // Fall back to CLI
        const cliTools = await listToolsCli();
        allTools = cliTools.map(t => ({
          id: t.id || '',
          name: t.name,
          displayName: t.display_name || t.name,
          description: t.description,
          kind: t.kind || 'python',
          app_id: t.app_id,
          toolkit_id: t.toolkit_id,
          input_schema: t.input_schema,
          output_schema: t.output_schema,
          binding: (t as unknown as Record<string, unknown>).binding,
          createdOn: t.createdOn,
          updatedAt: t.updatedAt,
        }));
      }
    } else {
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
      allTools = tools as unknown as Record<string, unknown>[];
    }

    // Filter to flow-type tools only
    // Flows can be identified by type/kind fields OR by having a binding.flow object
    const flows = allTools.filter(
      (t) => t.type === 'flow' || t.kind === 'flow' || !!(t.binding as Record<string, unknown>)?.flow
    );

    return NextResponse.json({
      success: true,
      data: flows,
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 },
      );
    }

    return NextResponse.json(
      { success: false, error: "Failed to fetch flows" },
      { status: 500 },
    );
  }
}
