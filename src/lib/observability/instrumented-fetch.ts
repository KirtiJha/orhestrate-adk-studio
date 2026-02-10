/**
 * Observability-Instrumented Fetch
 * 
 * Drop-in replacement for `fetch()` that automatically tracks all
 * API calls in the observability store. Used by data fetching hooks
 * and page components to ensure complete operation visibility.
 */

import {
  useObservabilityStore,
  type OperationMethod,
  type OperationCategory,
} from '@/lib/store/observability-store';
import { useEnvironmentStore } from '@/lib/store/environment-store';

interface InstrumentedFetchOptions {
  operationType: string;
  category?: OperationCategory;
  componentType?: string;
  componentName?: string;
  source?: string;
  initiatedBy?: 'user' | 'system' | 'auto-refresh';
  tags?: string[];
  metadata?: Record<string, unknown>;
}

/**
 * Perform a fetch with automatic observability tracking.
 * Captures request, response, timing, errors, and status.
 */
export async function instrumentedFetch(
  url: string,
  init?: RequestInit,
  observabilityOptions?: InstrumentedFetchOptions
): Promise<Response> {
  const store = useObservabilityStore.getState();
  
  if (!store.isEnabled || !observabilityOptions) {
    return fetch(url, init);
  }

  // Derive environment from active env store
  const envStore = useEnvironmentStore.getState();
  const activeEnv = envStore.environments.find(e => e.name === envStore.activeEnvironmentName);
  const envName = activeEnv?.name || 'unknown';

  const method = (init?.method?.toUpperCase() || 'GET') as OperationMethod;
  
  // Parse headers
  const headers: Record<string, string> = {};
  if (init?.headers) {
    if (init.headers instanceof Headers) {
      init.headers.forEach((v, k) => { headers[k] = v; });
    } else if (Array.isArray(init.headers)) {
      init.headers.forEach(([k, v]) => { headers[k] = v; });
    } else {
      Object.entries(init.headers).forEach(([k, v]) => { headers[k] = v; });
    }
  }

  // Parse body
  let body: unknown = undefined;
  if (init?.body && typeof init.body === 'string') {
    try {
      body = JSON.parse(init.body);
    } catch {
      body = init.body;
    }
  }

  const id = store.addEvent({
    category: observabilityOptions.category || 'api',
    operationType: observabilityOptions.operationType,
    environment: envName,
    source: observabilityOptions.source || 'client',
    componentType: observabilityOptions.componentType,
    componentName: observabilityOptions.componentName,
    status: 'pending',
    severity: 'info',
    startTime: new Date().toISOString(),
    initiatedBy: observabilityOptions.initiatedBy || 'user',
    tags: [method, ...(observabilityOptions.tags || [])],
    metadata: observabilityOptions.metadata,
    request: {
      url,
      method,
      headers,
      body,
    },
  });

  try {
    const response = await fetch(url, init);
    
    // Clone the response so we can read the body for observability
    // without consuming it for the caller
    const cloned = response.clone();
    let responseBody: unknown = undefined;
    try {
      responseBody = await cloned.json();
    } catch {
      try {
        responseBody = await cloned.text();
      } catch {
        // Unable to read response body
      }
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
              ? (responseBody as Record<string, string>).error || response.statusText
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
}

/**
 * Create a pre-configured instrumented fetch for a specific data domain.
 * Useful for creating domain-specific fetch wrappers.
 */
export function createInstrumentedFetcher(defaults: InstrumentedFetchOptions) {
  return (url: string, init?: RequestInit, overrides?: Partial<InstrumentedFetchOptions>) => {
    return instrumentedFetch(url, init, { ...defaults, ...overrides });
  };
}

// Pre-configured fetchers for common domains
export const agentsFetcher = createInstrumentedFetcher({
  operationType: 'fetchAgents',
  componentType: 'agent',
  source: 'data-provider',
  initiatedBy: 'system',
  tags: ['data-fetch'],
});

export const toolsFetcher = createInstrumentedFetcher({
  operationType: 'fetchTools',
  componentType: 'tool',
  source: 'data-provider',
  initiatedBy: 'system',
  tags: ['data-fetch'],
});

export const toolkitsFetcher = createInstrumentedFetcher({
  operationType: 'fetchToolkits',
  componentType: 'toolkit',
  source: 'data-provider',
  initiatedBy: 'system',
  tags: ['data-fetch'],
});

export const connectionsFetcher = createInstrumentedFetcher({
  operationType: 'fetchConnections',
  componentType: 'connection',
  source: 'data-provider',
  initiatedBy: 'system',
  tags: ['data-fetch'],
});

export const knowledgeBasesFetcher = createInstrumentedFetcher({
  operationType: 'fetchKnowledgeBases',
  componentType: 'knowledge-base',
  source: 'data-provider',
  initiatedBy: 'system',
  tags: ['data-fetch'],
});

export const modelsFetcher = createInstrumentedFetcher({
  operationType: 'fetchModels',
  componentType: 'model',
  source: 'data-provider',
  initiatedBy: 'system',
  tags: ['data-fetch'],
});
