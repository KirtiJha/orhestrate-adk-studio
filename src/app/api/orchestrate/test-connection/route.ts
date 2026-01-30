/**
 * API Route: Test Connection to Orchestrate Instance
 * POST /api/orchestrate/test-connection
 */

import { NextRequest, NextResponse } from "next/server";
import { OrchestrateClient, OrchestrateApiError } from "@/lib/orchestrate";
import type { OrchestrateInstance } from "@/types/orchestrate";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate required fields
    const { apiEndpoint, apiKey, deploymentType } =
      body as Partial<OrchestrateInstance>;

    if (!apiEndpoint || !apiKey) {
      return NextResponse.json(
        { success: false, error: "API endpoint and API key are required" },
        { status: 400 },
      );
    }

    // Create a temporary instance for testing
    const testInstance: OrchestrateInstance = {
      id: "test",
      name: "Test Connection",
      apiEndpoint,
      apiKey,
      deploymentType: deploymentType || "cloud",
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(testInstance);
    const result = await client.testConnection();

    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 },
      );
    }

    return NextResponse.json(
      { success: false, error: "Failed to test connection" },
      { status: 500 },
    );
  }
}
