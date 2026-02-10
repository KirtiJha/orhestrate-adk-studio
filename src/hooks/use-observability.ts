'use client';

import { useCallback, useMemo } from 'react';
import {
  useObservabilityStore,
  type OperationCategory,
  type OperationMethod,
  type OperationRequest,
  type OperationResponse,
  type OperationError,
  type OperationStatus,
  type SeverityLevel,
  type ObservabilityFilters,
} from '@/lib/store/observability-store';
import { useEnvironmentStore } from '@/lib/store/environment-store';

interface UseObservabilityOptions {
  source: string; // e.g., 'agents-page', 'tools-page'
  componentType?: string;
}

/**
 * React hook for observability tracking within components.
 * Automatically binds to the current active environment.
 */
export function useObservability(options: UseObservabilityOptions) {
  const store = useObservabilityStore();
  const environments = useEnvironmentStore((s) => s.environments);
  const activeEnvironmentName = useEnvironmentStore((s) => s.activeEnvironmentName);
  
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  
  const envName = activeEnv?.name || 'unknown';

  /**
   * Track the start of an operation
   */
  const track = useCallback(
    (opts: {
      category: OperationCategory;
      operationType: string;
      componentName?: string;
      request?: OperationRequest;
      initiatedBy?: 'user' | 'system' | 'auto-refresh';
      tags?: string[];
      correlationId?: string;
      metadata?: Record<string, unknown>;
    }) => {
      const id = store.addEvent({
        category: opts.category,
        operationType: opts.operationType,
        environment: envName,
        source: options.source,
        componentType: options.componentType || opts.request?.url?.split('/').filter(Boolean).pop() || undefined,
        componentName: opts.componentName,
        request: opts.request,
        status: 'pending',
        severity: 'info',
        startTime: new Date().toISOString(),
        initiatedBy: opts.initiatedBy || 'user',
        tags: opts.tags || [],
        correlationId: opts.correlationId,
        metadata: opts.metadata,
      });

      return {
        id,
        succeed: (response?: OperationResponse) => {
          store.completeEvent(id, envName, { status: 'success', response });
        },
        fail: (error: OperationError, response?: OperationResponse) => {
          store.completeEvent(id, envName, { status: 'error', error, response });
        },
        complete: (result: {
          status?: OperationStatus;
          response?: OperationResponse;
          error?: OperationError;
        }) => {
          store.completeEvent(id, envName, {
            status: result.status || (result.error ? 'error' : 'success'),
            response: result.response,
            error: result.error,
          });
        },
        log: (level: SeverityLevel, message: string, data?: unknown) => {
          store.appendLog(id, envName, {
            level,
            message,
            timestamp: new Date().toISOString(),
            data,
          });
        },
      };
    },
    [store, envName, options.source, options.componentType]
  );

  /**
   * Wrap an async fetch/API operation with observability tracking
   */
  const trackApiCall = useCallback(
    async <T>(
      operationType: string,
      url: string,
      fetchOptions: RequestInit,
      opts?: {
        componentName?: string;
        initiatedBy?: 'user' | 'system' | 'auto-refresh';
        tags?: string[];
        parseResponse?: (res: Response) => Promise<T>;
      }
    ): Promise<T> => {
      const tracker = track({
        category: 'api',
        operationType,
        componentName: opts?.componentName,
        initiatedBy: opts?.initiatedBy,
        tags: opts?.tags,
        request: {
          url,
          method: (fetchOptions.method?.toUpperCase() || 'GET') as OperationMethod,
          headers: fetchOptions.headers as Record<string, string>,
          body: fetchOptions.body ? tryParseJSON(fetchOptions.body as string) : undefined,
        },
      });

      try {
        const response = await fetch(url, fetchOptions);
        const responseData = opts?.parseResponse
          ? await opts.parseResponse(response)
          : await response.json();

        if (!response.ok) {
          tracker.fail(
            {
              code: String(response.status),
              message: (responseData as Record<string, string>)?.error || response.statusText,
              details: responseData,
            },
            {
              status: response.status,
              statusText: response.statusText,
              body: responseData,
            }
          );
          throw new Error((responseData as Record<string, string>)?.error || response.statusText);
        }

        tracker.succeed({
          status: response.status,
          statusText: response.statusText,
          body: responseData,
        });

        return responseData as T;
      } catch (error) {
        if (!(error instanceof Error && (error as Error & { _tracked?: boolean })._tracked)) {
          tracker.fail({
            message: error instanceof Error ? error.message : String(error),
            stack: error instanceof Error ? error.stack : undefined,
          });
        }
        throw error;
      }
    },
    [track]
  );

  /**
   * Wrap any async operation with observability (non-API)
   */
  const trackOperation = useCallback(
    async <T>(
      category: OperationCategory,
      operationType: string,
      operation: () => Promise<T>,
      opts?: {
        componentName?: string;
        initiatedBy?: 'user' | 'system' | 'auto-refresh';
        tags?: string[];
        request?: OperationRequest;
        metadata?: Record<string, unknown>;
      }
    ): Promise<T> => {
      const tracker = track({
        category,
        operationType,
        componentName: opts?.componentName,
        initiatedBy: opts?.initiatedBy,
        tags: opts?.tags,
        request: opts?.request,
        metadata: opts?.metadata,
      });

      try {
        const result = await operation();
        tracker.succeed();
        return result;
      } catch (error) {
        tracker.fail({
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        });
        throw error;
      }
    },
    [track]
  );

  // Query helpers for current environment
  const events = useMemo(
    () => store.getEventsForEnvironment(envName),
    [store, envName]
  );

  const getFiltered = useCallback(
    (filters: Partial<ObservabilityFilters>) => store.getFilteredEvents(envName, filters),
    [store, envName]
  );

  const stats = useMemo(
    () => store.getEnvironmentStats(envName),
    [store, envName]
  );

  return {
    track,
    trackApiCall,
    trackOperation,
    events,
    stats,
    getFiltered,
    envName,
    isEnabled: store.isEnabled,
  };
}

function tryParseJSON(str: string): unknown {
  try {
    return JSON.parse(str);
  } catch {
    return str;
  }
}

export default useObservability;
