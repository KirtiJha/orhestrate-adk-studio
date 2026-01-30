/**
 * API Route: Test Connection to Orchestrate Instance
 * POST /api/orchestrate/test-connection
 * 
 * Accepts connection details via:
 * - Request body: { apiEndpoint, apiKey, deploymentType }
 * - OR Headers: x-orchestrate-endpoint, x-orchestrate-apikey, x-orchestrate-deployment
 */

import { NextRequest, NextResponse } from "next/server";
import { OrchestrateClient, OrchestrateApiError } from "@/lib/orchestrate";
import type { OrchestrateInstance } from "@/types/orchestrate";

type DeploymentType = OrchestrateInstance['deploymentType'];

export async function POST(request: NextRequest) {
  try {
    // Try to get connection details from headers first (new method)
    const headerEndpoint = request.headers.get("x-orchestrate-endpoint");
    const headerApiKey = request.headers.get("x-orchestrate-apikey");
    const headerDeployment = request.headers.get("x-orchestrate-deployment");

    let apiEndpoint: string | undefined;
    let apiKey: string | undefined;
    let deploymentType: DeploymentType = "cloud";

    if (headerEndpoint && headerApiKey) {
      // Use headers
      apiEndpoint = headerEndpoint;
      apiKey = headerApiKey;
      deploymentType = (headerDeployment as DeploymentType) || "cloud";
    } else {
      // Fall back to body (legacy method)
      const body = await request.json().catch(() => ({}));
      const bodyData = body as Partial<OrchestrateInstance>;
      apiEndpoint = bodyData.apiEndpoint;
      apiKey = bodyData.apiKey;
      deploymentType = bodyData.deploymentType || "cloud";
    }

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
    console.error("Test connection error:", error);
    
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 },
      );
    }

    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "Failed to test connection" },
      { status: 500 },
    );
  }
}
