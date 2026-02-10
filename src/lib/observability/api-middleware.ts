/**
 * Observability Middleware for Next.js API Routes
 * 
 * Wraps API route handlers to automatically track all operations
 * in the observability store with full request/response details.
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  useObservabilityStore,
  trackOperation,
  type OperationCategory,
  type OperationMethod,
} from '@/lib/store/observability-store';

interface ObservabilityRouteOptions {
  operationType: string;
  category?: OperationCategory;
  componentType?: string;
  /** Extract component name from request */
  getComponentName?: (request: NextRequest) => string | undefined;
  /** Extract tags from request */
  getTags?: (request: NextRequest) => string[];
}

/**
 * Wrap a Next.js API route handler with observability tracking.
 * This tracks the operation from the server-side proxy layer.
 */
export function withObservabilityTracking(
  handler: (request: NextRequest) => Promise<NextResponse>,
  options: ObservabilityRouteOptions
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    const store = useObservabilityStore.getState();
    if (!store.isEnabled) {
      return handler(request);
    }

    const method = request.method as OperationMethod;
    const url = request.url;
    const environment = request.headers.get('x-orchestrate-endpoint') || 'unknown';
    const envName = request.headers.get('x-environment-name') || deriveEnvName(environment);
    
    // Extract headers (filtered for observability)
    const headerEntries: Record<string, string> = {};
    request.headers.forEach((value, key) => {
      if (key.startsWith('x-orchestrate') || key === 'content-type') {
        headerEntries[key] = value;
      }
    });

    let body: unknown = undefined;
    if (['POST', 'PUT', 'PATCH'].includes(method)) {
      try {
        body = await request.clone().json();
      } catch {
        // Not JSON body
      }
    }

    // Extract URL params
    const params: Record<string, string> = {};
    const urlObj = new URL(url);
    urlObj.searchParams.forEach((value, key) => {
      params[key] = value;
    });

    const componentName = options.getComponentName?.(request);
    const tags = options.getTags?.(request) || [];

    const tracker = trackOperation({
      category: options.category || 'api',
      operationType: options.operationType,
      environment: envName,
      source: 'api-route',
      componentType: options.componentType,
      componentName,
      initiatedBy: 'system',
      tags: [method, ...tags],
      request: {
        url: urlObj.pathname + urlObj.search,
        method,
        headers: headerEntries,
        params: Object.keys(params).length ? params : undefined,
        body,
      },
    });

    try {
      const response = await handler(request);
      const responseBody = await response.clone().json().catch(() => null);
      
      tracker.complete({
        status: response.ok ? 'success' : 'error',
        response: {
          status: response.status,
          statusText: response.statusText,
          body: responseBody,
        },
        error: !response.ok && responseBody
          ? { code: String(response.status), message: responseBody.error || response.statusText, details: responseBody }
          : undefined,
      });

      return response;
    } catch (error) {
      tracker.fail({
        message: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  };
}

function deriveEnvName(endpoint: string): string {
  if (endpoint.includes('localhost')) return 'local';
  try {
    const url = new URL(endpoint);
    return url.hostname.split('.')[0] || 'unknown';
  } catch {
    return 'unknown';
  }
}
