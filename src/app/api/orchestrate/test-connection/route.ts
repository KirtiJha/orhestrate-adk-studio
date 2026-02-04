/**
 * API Route: Test Connection to Orchestrate Instance
 * POST /api/orchestrate/test-connection
 * 
 * Accepts connection details via:
 * - Request body: { apiEndpoint, apiKey, deploymentType }
 * - OR Headers: x-orchestrate-endpoint, x-orchestrate-apikey, x-orchestrate-deployment
 * 
 * SECURITY:
 * - Strict rate limiting (10 requests/minute) to prevent credential brute-forcing
 * - Error messages sanitized in production
 */

import { NextRequest, NextResponse } from "next/server";
import { OrchestrateClient, OrchestrateApiError } from "@/lib/orchestrate";
import type { OrchestrateInstance } from "@/types/orchestrate";
import { withRateLimit, strictRateLimit } from "@/lib/security/rate-limit";

type DeploymentType = OrchestrateInstance['deploymentType'];

async function handler(request: NextRequest) {
  try {
    // Try to get connection details from headers first (new method)
    const headerEndpoint = request.headers.get("x-orchestrate-endpoint");
    const headerApiKey = request.headers.get("x-orchestrate-apikey");
    const headerDeployment = request.headers.get("x-orchestrate-deployment");

    let apiEndpoint: string | undefined;
    let apiKey: string | undefined;
    let deploymentType: DeploymentType = "cloud";

    if (headerEndpoint) {
      // Use headers - API key is optional for local environments
      apiEndpoint = headerEndpoint;
      apiKey = headerApiKey || undefined;
      deploymentType = (headerDeployment as DeploymentType) || "cloud";
    } else {
      // Fall back to body (legacy method)
      const body = await request.json().catch(() => ({}));
      const bodyData = body as Partial<OrchestrateInstance>;
      apiEndpoint = bodyData.apiEndpoint;
      apiKey = bodyData.apiKey;
      deploymentType = bodyData.deploymentType || "cloud";
    }

    if (!apiEndpoint) {
      return NextResponse.json(
        { success: false, error: "API endpoint is required" },
        { status: 400 },
      );
    }

    // Local environments don't require API key
    const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');
    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { success: false, error: "API key is required for remote environments" },
        { status: 400 },
      );
    }

    // Create a temporary instance for testing
    const testInstance: OrchestrateInstance = {
      id: "test",
      name: "Test Connection",
      apiEndpoint,
      apiKey: apiKey || '',  // Empty string for local environments
      deploymentType: isLocalEnv ? 'local' : (deploymentType || "cloud"),
      createdAt: new Date().toISOString(),
    };

    const client = new OrchestrateClient(testInstance);
    const result = await client.testConnection();

    return NextResponse.json(result);
  } catch (error) {
    // Don't log sensitive data
    if (process.env.NODE_ENV === 'development') {
      console.error("Test connection error:", error instanceof Error ? error.message : 'Unknown error');
    }
    
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { 
          success: false, 
          error: error.message, 
          // Don't include details in production
          ...(process.env.NODE_ENV === 'development' && { details: error.details }),
        },
        { status: error.statusCode || 500 },
      );
    }

    return NextResponse.json(
      { success: false, error: "Failed to test connection" },
      { status: 500 },
    );
  }
}

// Apply strict rate limiting to prevent brute force attacks
export const POST = withRateLimit(handler, strictRateLimit);
