/**
 * API Route: List Tools
 * GET /api/orchestrate/tools
 */

import { NextRequest, NextResponse } from "next/server";
import { OrchestrateClient, OrchestrateApiError } from "@/lib/orchestrate";
import type { OrchestrateInstance } from "@/types/orchestrate";

export async function GET(request: NextRequest) {
  try {
    // Get instance details from headers
    const apiEndpoint = request.headers.get("x-orchestrate-endpoint");
    const apiKey = request.headers.get("x-orchestrate-apikey");
    const deploymentType = request.headers.get("x-orchestrate-deployment") as
      | "cloud"
      | "cpd"
      | "local";

    if (!apiEndpoint) {
      return NextResponse.json(
        { success: false, error: "API endpoint required" },
        { status: 401 },
      );
    }

    // Local environments don't require API key
    const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');
    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { success: false, error: "API key required for remote environments" },
        { status: 401 },
      );
    }

    const instance: OrchestrateInstance = {
      id: "current",
      name: "Current Instance",
      apiEndpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : ((deploymentType as "cloud" | "cpd") || "cloud"),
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
