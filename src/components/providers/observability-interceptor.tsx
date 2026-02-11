'use client';

/**
 * Global Fetch Interceptor for Observability
 * 
 * Automatically instruments all fetch calls to /api/orchestrate/* endpoints
 * without requiring changes to individual page components. This is installed
 * once in the root providers and intercepts operations transparently.
 */

import { useEffect, useRef } from 'react';
import { useObservabilityStore, type OperationMethod } from '@/lib/store/observability-store';
import { useEnvironmentStore } from '@/lib/store/environment-store';

// Map URL paths to operation types and component types
const ROUTE_OPERATION_MAP: Record<string, { operationType: string; componentType: string }> = {
  '/api/orchestrate/agents': { operationType: 'listAgents', componentType: 'agent' },
  '/api/orchestrate/tools': { operationType: 'listTools', componentType: 'tool' },
  '/api/orchestrate/toolkits': { operationType: 'listToolkits', componentType: 'toolkit' },
  '/api/orchestrate/connections': { operationType: 'listConnections', componentType: 'connection' },
  '/api/orchestrate/knowledge-bases': { operationType: 'listKnowledgeBases', componentType: 'knowledge-base' },
  '/api/orchestrate/models': { operationType: 'listModels', componentType: 'model' },
  '/api/orchestrate/chat': { operationType: 'chat', componentType: 'agent' },
  '/api/orchestrate/test-connection': { operationType: 'testConnection', componentType: 'connection' },
  '/api/orchestrate/sync-env': { operationType: 'syncEnvironment', componentType: 'environment' },
  '/api/orchestrate/compare': { operationType: 'compareEnvironments', componentType: 'environment' },
  '/api/orchestrate/transfer': { operationType: 'transfer', componentType: 'environment' },
  '/api/repositories': { operationType: 'repositories', componentType: 'repository' },
  '/api/health': { operationType: 'healthCheck', componentType: 'system' },
};

function deriveOperationInfo(url: string, method: string) {
  // Try exact match first
  const pathname = url.startsWith('http') ? new URL(url).pathname : url.split('?')[0];
  
  if (ROUTE_OPERATION_MAP[pathname]) {
    const info = ROUTE_OPERATION_MAP[pathname];
    // Adjust operation type based on HTTP method
    if (method === 'DELETE') return { ...info, operationType: `delete${info.componentType.charAt(0).toUpperCase() + info.componentType.slice(1).replace(/-([a-z])/g, (_, c) => c.toUpperCase())}` };
    if (method === 'POST') return { ...info, operationType: `create${info.componentType.charAt(0).toUpperCase() + info.componentType.slice(1).replace(/-([a-z])/g, (_, c) => c.toUpperCase())}` };
    if (method === 'PUT' || method === 'PATCH') return { ...info, operationType: `update${info.componentType.charAt(0).toUpperCase() + info.componentType.slice(1).replace(/-([a-z])/g, (_, c) => c.toUpperCase())}` };
    return info;
  }
  
  // Pattern match for resource-specific URLs like /api/orchestrate/agents/{id}/deploy
  const segments = pathname.split('/').filter(Boolean);
  if (segments[0] === 'api' && segments[1] === 'orchestrate') {
    const resource = segments[2]; // e.g., 'agents'
    const action = segments.length > 4 ? segments[4] : undefined; // e.g., 'deploy', 'export'
    
    const componentType = resource?.replace(/s$/, '') || 'unknown'; // 'agents' -> 'agent'
    
    let operationType = method === 'GET' ? `get${capitalize(componentType)}` : `${method.toLowerCase()}${capitalize(componentType)}`;
    
    if (action) {
      operationType = `${action}${capitalize(componentType)}`;
    }
    
    return { operationType, componentType };
  }
  
  return { operationType: `${method} ${pathname}`, componentType: 'unknown' };
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

/**
 * Install a global fetch interceptor that tracks all /api/* calls.
 * This component should be mounted once in the provider tree.
 */
export function ObservabilityInterceptor() {
  const interceptorInstalled = useRef(false);

  // Initialize IndexedDB on mount (migrate from localStorage, enforce retention)
  useEffect(() => {
    useObservabilityStore.getState().initializeDb();
  }, []);

  useEffect(() => {
    if (interceptorInstalled.current) return;
    if (typeof window === 'undefined') return;
    
    const originalFetch = window.fetch;
    
    window.fetch = async function interceptedFetch(
      input: RequestInfo | URL,
      init?: RequestInit
    ): Promise<Response> {
      const url = typeof input === 'string'
        ? input
        : input instanceof URL
        ? input.toString()
        : input.url;
      
      // Only intercept our API calls
      const shouldIntercept = url.includes('/api/orchestrate') || 
                              url.includes('/api/repositories') || 
                              url.includes('/api/filesystem');
      
      const store = useObservabilityStore.getState();
      
      if (!shouldIntercept || !store.isEnabled) {
        return originalFetch(input, init);
      }

      const method = (init?.method?.toUpperCase() || 'GET') as OperationMethod;
      const { operationType, componentType } = deriveOperationInfo(url, method);
      
      // Get active environment name
      const envStore = useEnvironmentStore.getState();
      const envName = envStore.activeEnvironmentName || 'unknown';
      
      // Parse headers for observability
      const headers: Record<string, string> = {};
      if (init?.headers) {
        if (init.headers instanceof Headers) {
          init.headers.forEach((v, k) => { headers[k] = v; });
        } else if (typeof init.headers === 'object' && !Array.isArray(init.headers)) {
          Object.entries(init.headers).forEach(([k, v]) => { headers[k] = v as string; });
        }
      }
      
      // Parse body
      let body: unknown = undefined;
      if (init?.body && typeof init.body === 'string') {
        try { body = JSON.parse(init.body); } catch { body = init.body; }
      }

      // Extract component name from body or URL
      let componentName: string | undefined;
      if (typeof body === 'object' && body !== null) {
        const b = body as Record<string, unknown>;
        componentName = (b.name || b.agent_name || b.tool_name) as string | undefined;
      }
      
      // Determine if this is user-initiated
      // Auto-refresh data-provider calls were already instrumented via instrumentedFetch
      // This interceptor catches direct page-level fetch calls which are user-initiated
      const initiatedBy: 'user' | 'system' = 'user';
      
      const id = store.addEvent({
        category: 'api',
        operationType,
        environment: envName,
        source: 'page-operation',
        componentType,
        componentName,
        status: 'pending',
        severity: 'info',
        startTime: new Date().toISOString(),
        initiatedBy,
        tags: [method, componentType],
        request: {
          url: url.startsWith('http') ? new URL(url).pathname + new URL(url).search : url,
          method,
          headers,
          body,
        },
      });
      
      try {
        const response = await originalFetch(input, init);
        
        // Read response body for observability (clone so original is untouched)
        let responseBody: unknown = undefined;
        try {
          const cloned = response.clone();
          responseBody = await cloned.json();
        } catch {
          // Not JSON
        }
        
        store.completeEvent(id, envName, {
          status: response.ok ? 'success' : 'error',
          response: {
            status: response.status,
            statusText: response.statusText,
            body: responseBody,
          },
          error: !response.ok
            ? {
                code: String(response.status),
                message: typeof responseBody === 'object' && responseBody !== null
                  ? ((responseBody as Record<string, string>).error || response.statusText)
                  : response.statusText,
                details: responseBody,
              }
            : undefined,
        });
        
        return response;
      } catch (error) {
        store.completeEvent(id, envName, {
          status: 'error',
          error: {
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
            code: 'NETWORK_ERROR',
          },
        });
        throw error;
      }
    };
    
    interceptorInstalled.current = true;
    
    return () => {
      window.fetch = originalFetch;
      interceptorInstalled.current = false;
    };
  }, []);
  
  return null;
}

export default ObservabilityInterceptor;
