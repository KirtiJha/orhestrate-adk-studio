/**
 * Observability Store
 * Comprehensive operation tracking per environment with detailed request/response logging,
 * error capture, performance metrics, and audit trail functionality.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// ---- Types ----

export type OperationCategory =
  | 'api'        // REST API calls
  | 'cli'        // CLI command executions
  | 'navigation' // Page/route navigation
  | 'auth'       // Authentication & token operations
  | 'data'       // Data fetch/cache operations
  | 'config'     // Configuration changes
  | 'system';    // System/internal operations

export type OperationMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'CLI' | 'INTERNAL';

export type OperationStatus = 'pending' | 'success' | 'error' | 'timeout' | 'cancelled';

export type SeverityLevel = 'info' | 'warning' | 'error' | 'critical' | 'debug';

export interface OperationRequest {
  url?: string;
  method?: OperationMethod;
  headers?: Record<string, string>;
  params?: Record<string, unknown>;
  body?: unknown;
  command?: string; // For CLI operations
  args?: string[];  // For CLI operations
}

export interface OperationResponse {
  status?: number;
  statusText?: string;
  headers?: Record<string, string>;
  body?: unknown;
  size?: number; // Response size in bytes
}

export interface OperationError {
  code?: string;
  message: string;
  stack?: string;
  details?: unknown;
}

export interface OperationLog {
  level: SeverityLevel;
  message: string;
  timestamp: string;
  data?: unknown;
}

export interface ObservabilityEvent {
  id: string;
  // Categorization
  category: OperationCategory;
  operationType: string;       // e.g., 'listAgents', 'createTool', 'deployAgent'
  componentType?: string;      // e.g., 'agent', 'tool', 'toolkit', 'connection'
  componentName?: string;      // e.g., 'my-agent'
  
  // Request/Response
  request?: OperationRequest;
  response?: OperationResponse;
  error?: OperationError;
  
  // Status & Timing
  status: OperationStatus;
  severity: SeverityLevel;
  startTime: string;
  endTime?: string;
  duration?: number; // ms
  
  // Context
  environment: string;
  initiatedBy: 'user' | 'system' | 'auto-refresh';
  source: string;              // e.g., 'agents-page', 'data-provider', 'cli'
  correlationId?: string;      // Group related operations
  parentId?: string;           // For nested operations
  
  // Logs
  logs: OperationLog[];
  
  // Metadata
  tags: string[];
  metadata?: Record<string, unknown>;
  
  // UI state
  isRead: boolean;
  isBookmarked: boolean;
}

// Aggregate stats per environment
export interface EnvironmentStats {
  totalOperations: number;
  successCount: number;
  errorCount: number;
  avgDuration: number;
  lastActivity: string;
  operationsByCategory: Record<OperationCategory, number>;
  operationsByStatus: Record<OperationStatus, number>;
  errorRate: number;
}

export interface ObservabilityFilters {
  search: string;
  categories: OperationCategory[];
  statuses: OperationStatus[];
  severities: SeverityLevel[];
  componentTypes: string[];
  methods: OperationMethod[];
  dateRange: { from?: string; to?: string };
  initiatedBy: ('user' | 'system' | 'auto-refresh')[];
  bookmarkedOnly: boolean;
  tags: string[];
}

interface ObservabilityState {
  // Per-environment event storage: { envName: events[] }
  eventsByEnvironment: Record<string, ObservabilityEvent[]>;
  maxEventsPerEnvironment: number;
  
  // Global settings
  isEnabled: boolean;
  captureHeaders: boolean;
  captureRequestBody: boolean;
  captureResponseBody: boolean;
  autoRefreshEventsVisible: boolean; // Whether to show auto-refresh events
  
  // Actions
  addEvent: (event: Omit<ObservabilityEvent, 'id' | 'isRead' | 'isBookmarked' | 'logs'> & { logs?: OperationLog[] }) => string;
  updateEvent: (id: string, environment: string, updates: Partial<ObservabilityEvent>) => void;
  completeEvent: (id: string, environment: string, result: {
    status: OperationStatus;
    response?: OperationResponse;
    error?: OperationError;
    duration?: number;
    endTime?: string;
    logs?: OperationLog[];
  }) => void;
  appendLog: (id: string, environment: string, log: OperationLog) => void;
  
  // Bulk actions
  clearEnvironmentEvents: (environment: string) => void;
  clearAllEvents: () => void;
  markAllAsRead: (environment: string) => void;
  toggleBookmark: (id: string, environment: string) => void;
  removeEvent: (id: string, environment: string) => void;
  
  // Settings
  setEnabled: (enabled: boolean) => void;
  setCaptureHeaders: (capture: boolean) => void;
  setCaptureRequestBody: (capture: boolean) => void;
  setCaptureResponseBody: (capture: boolean) => void;
  setAutoRefreshEventsVisible: (visible: boolean) => void;
  setMaxEventsPerEnvironment: (max: number) => void;
  
  // Queries
  getEventsForEnvironment: (environment: string) => ObservabilityEvent[];
  getFilteredEvents: (environment: string, filters: Partial<ObservabilityFilters>) => ObservabilityEvent[];
  getEnvironmentStats: (environment: string) => EnvironmentStats;
  getUnreadCount: (environment: string) => number;
  getErrorCount: (environment: string) => number;
  getEventById: (id: string, environment: string) => ObservabilityEvent | undefined;
}

function generateEventId(): string {
  return `obs-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Sanitize sensitive headers
function sanitizeHeaders(headers?: Record<string, string>): Record<string, string> | undefined {
  if (!headers) return undefined;
  const sensitive = ['x-orchestrate-apikey', 'authorization', 'x-api-key', 'cookie'];
  return Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [
      k,
      sensitive.includes(k.toLowerCase()) ? '***REDACTED***' : v,
    ])
  );
}

export const useObservabilityStore = create<ObservabilityState>()(
  persist(
    (set, get) => ({
      eventsByEnvironment: {},
      maxEventsPerEnvironment: 500,
      isEnabled: true,
      captureHeaders: true,
      captureRequestBody: true,
      captureResponseBody: true,
      autoRefreshEventsVisible: false,
      
      addEvent: (eventInput) => {
        if (!get().isEnabled) return '';
        
        const id = generateEventId();
        const event: ObservabilityEvent = {
          ...eventInput,
          id,
          isRead: false,
          isBookmarked: false,
          logs: eventInput.logs || [],
          request: eventInput.request
            ? {
                ...eventInput.request,
                headers: get().captureHeaders
                  ? sanitizeHeaders(eventInput.request.headers)
                  : undefined,
                body: get().captureRequestBody ? eventInput.request.body : undefined,
              }
            : undefined,
        };
        
        set((state) => {
          const envEvents = state.eventsByEnvironment[event.environment] || [];
          const updated = [event, ...envEvents].slice(0, state.maxEventsPerEnvironment);
          return {
            eventsByEnvironment: {
              ...state.eventsByEnvironment,
              [event.environment]: updated,
            },
          };
        });
        
        return id;
      },
      
      updateEvent: (id, environment, updates) => {
        set((state) => {
          const envEvents = state.eventsByEnvironment[environment] || [];
          return {
            eventsByEnvironment: {
              ...state.eventsByEnvironment,
              [environment]: envEvents.map((e) =>
                e.id === id ? { ...e, ...updates } : e
              ),
            },
          };
        });
      },
      
      completeEvent: (id, environment, result) => {
        set((state) => {
          const envEvents = state.eventsByEnvironment[environment] || [];
          return {
            eventsByEnvironment: {
              ...state.eventsByEnvironment,
              [environment]: envEvents.map((e) => {
                if (e.id !== id) return e;
                const endTime = result.endTime || new Date().toISOString();
                const duration = result.duration ?? (new Date(endTime).getTime() - new Date(e.startTime).getTime());
                return {
                  ...e,
                  status: result.status,
                  response: result.response
                    ? {
                        ...result.response,
                        body: get().captureResponseBody ? result.response.body : undefined,
                      }
                    : e.response,
                  error: result.error || e.error,
                  endTime,
                  duration,
                  severity: result.status === 'error' ? 'error' : result.status === 'timeout' ? 'warning' : e.severity,
                  logs: [...(e.logs || []), ...(result.logs || [])],
                };
              }),
            },
          };
        });
      },
      
      appendLog: (id, environment, log) => {
        set((state) => {
          const envEvents = state.eventsByEnvironment[environment] || [];
          return {
            eventsByEnvironment: {
              ...state.eventsByEnvironment,
              [environment]: envEvents.map((e) =>
                e.id === id ? { ...e, logs: [...(e.logs || []), log] } : e
              ),
            },
          };
        });
      },
      
      clearEnvironmentEvents: (environment) => {
        set((state) => ({
          eventsByEnvironment: {
            ...state.eventsByEnvironment,
            [environment]: [],
          },
        }));
      },
      
      clearAllEvents: () => {
        set({ eventsByEnvironment: {} });
      },
      
      markAllAsRead: (environment) => {
        set((state) => {
          const envEvents = state.eventsByEnvironment[environment] || [];
          return {
            eventsByEnvironment: {
              ...state.eventsByEnvironment,
              [environment]: envEvents.map((e) => ({ ...e, isRead: true })),
            },
          };
        });
      },
      
      toggleBookmark: (id, environment) => {
        set((state) => {
          const envEvents = state.eventsByEnvironment[environment] || [];
          return {
            eventsByEnvironment: {
              ...state.eventsByEnvironment,
              [environment]: envEvents.map((e) =>
                e.id === id ? { ...e, isBookmarked: !e.isBookmarked } : e
              ),
            },
          };
        });
      },
      
      removeEvent: (id, environment) => {
        set((state) => {
          const envEvents = state.eventsByEnvironment[environment] || [];
          return {
            eventsByEnvironment: {
              ...state.eventsByEnvironment,
              [environment]: envEvents.filter((e) => e.id !== id),
            },
          };
        });
      },
      
      // Settings
      setEnabled: (enabled) => set({ isEnabled: enabled }),
      setCaptureHeaders: (capture) => set({ captureHeaders: capture }),
      setCaptureRequestBody: (capture) => set({ captureRequestBody: capture }),
      setCaptureResponseBody: (capture) => set({ captureResponseBody: capture }),
      setAutoRefreshEventsVisible: (visible) => set({ autoRefreshEventsVisible: visible }),
      setMaxEventsPerEnvironment: (max) => set({ maxEventsPerEnvironment: max }),
      
      // Queries
      getEventsForEnvironment: (environment) => {
        const events = get().eventsByEnvironment[environment] || [];
        if (!get().autoRefreshEventsVisible) {
          return events.filter((e) => e.initiatedBy !== 'auto-refresh');
        }
        return events;
      },
      
      getFilteredEvents: (environment, filters) => {
        let events = get().getEventsForEnvironment(environment);
        
        if (filters.search) {
          const search = filters.search.toLowerCase();
          events = events.filter(
            (e) =>
              e.operationType.toLowerCase().includes(search) ||
              e.componentName?.toLowerCase().includes(search) ||
              e.componentType?.toLowerCase().includes(search) ||
              e.request?.url?.toLowerCase().includes(search) ||
              e.request?.command?.toLowerCase().includes(search) ||
              e.error?.message.toLowerCase().includes(search) ||
              e.tags.some((t) => t.toLowerCase().includes(search)) ||
              e.source.toLowerCase().includes(search)
          );
        }
        
        if (filters.categories?.length) {
          events = events.filter((e) => filters.categories!.includes(e.category));
        }
        
        if (filters.statuses?.length) {
          events = events.filter((e) => filters.statuses!.includes(e.status));
        }
        
        if (filters.severities?.length) {
          events = events.filter((e) => filters.severities!.includes(e.severity));
        }
        
        if (filters.componentTypes?.length) {
          events = events.filter((e) => e.componentType && filters.componentTypes!.includes(e.componentType));
        }
        
        if (filters.methods?.length) {
          events = events.filter((e) => e.request?.method && filters.methods!.includes(e.request.method));
        }
        
        if (filters.dateRange?.from) {
          events = events.filter((e) => e.startTime >= filters.dateRange!.from!);
        }
        
        if (filters.dateRange?.to) {
          events = events.filter((e) => e.startTime <= filters.dateRange!.to!);
        }
        
        if (filters.initiatedBy?.length) {
          events = events.filter((e) => filters.initiatedBy!.includes(e.initiatedBy));
        }
        
        if (filters.bookmarkedOnly) {
          events = events.filter((e) => e.isBookmarked);
        }
        
        if (filters.tags?.length) {
          events = events.filter((e) => filters.tags!.some((t) => e.tags.includes(t)));
        }
        
        return events;
      },
      
      getEnvironmentStats: (environment) => {
        const events = get().getEventsForEnvironment(environment);
        const completed = events.filter((e) => e.status !== 'pending');
        const errors = events.filter((e) => e.status === 'error');
        const durations = completed.filter((e) => e.duration != null).map((e) => e.duration!);
        
        const operationsByCategory = {} as Record<OperationCategory, number>;
        const operationsByStatus = {} as Record<OperationStatus, number>;
        
        for (const e of events) {
          operationsByCategory[e.category] = (operationsByCategory[e.category] || 0) + 1;
          operationsByStatus[e.status] = (operationsByStatus[e.status] || 0) + 1;
        }
        
        return {
          totalOperations: events.length,
          successCount: events.filter((e) => e.status === 'success').length,
          errorCount: errors.length,
          avgDuration: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0,
          lastActivity: events[0]?.startTime || '',
          operationsByCategory,
          operationsByStatus,
          errorRate: completed.length ? Math.round((errors.length / completed.length) * 100) : 0,
        };
      },
      
      getUnreadCount: (environment) => {
        return get().getEventsForEnvironment(environment).filter((e) => !e.isRead).length;
      },
      
      getErrorCount: (environment) => {
        return get().getEventsForEnvironment(environment).filter((e) => e.status === 'error').length;
      },
      
      getEventById: (id, environment) => {
        return (get().eventsByEnvironment[environment] || []).find((e) => e.id === id);
      },
    }),
    {
      name: 'orchestrate-observability',
      partialize: (state) => ({
        eventsByEnvironment: state.eventsByEnvironment,
        isEnabled: state.isEnabled,
        captureHeaders: state.captureHeaders,
        captureRequestBody: state.captureRequestBody,
        captureResponseBody: state.captureResponseBody,
        autoRefreshEventsVisible: state.autoRefreshEventsVisible,
        maxEventsPerEnvironment: state.maxEventsPerEnvironment,
      }),
    }
  )
);

// ---- Standalone helpers for use outside React components ----

/**
 * Start tracking an operation. Returns the event ID and helpers.
 */
export function trackOperation(opts: {
  category: OperationCategory;
  operationType: string;
  environment: string;
  source: string;
  componentType?: string;
  componentName?: string;
  request?: OperationRequest;
  initiatedBy?: 'user' | 'system' | 'auto-refresh';
  tags?: string[];
  correlationId?: string;
  parentId?: string;
  metadata?: Record<string, unknown>;
}) {
  const store = useObservabilityStore.getState();
  const id = store.addEvent({
    category: opts.category,
    operationType: opts.operationType,
    environment: opts.environment,
    source: opts.source,
    componentType: opts.componentType,
    componentName: opts.componentName,
    request: opts.request,
    status: 'pending',
    severity: 'info',
    startTime: new Date().toISOString(),
    initiatedBy: opts.initiatedBy || 'user',
    tags: opts.tags || [],
    correlationId: opts.correlationId,
    parentId: opts.parentId,
    metadata: opts.metadata,
  });
  
  return {
    id,
    complete: (result: {
      status?: OperationStatus;
      response?: OperationResponse;
      error?: OperationError;
    }) => {
      store.completeEvent(id, opts.environment, {
        status: result.status || (result.error ? 'error' : 'success'),
        response: result.response,
        error: result.error,
      });
    },
    succeed: (response?: OperationResponse) => {
      store.completeEvent(id, opts.environment, {
        status: 'success',
        response,
      });
    },
    fail: (error: OperationError, response?: OperationResponse) => {
      store.completeEvent(id, opts.environment, {
        status: 'error',
        error,
        response,
      });
    },
    log: (level: SeverityLevel, message: string, data?: unknown) => {
      store.appendLog(id, opts.environment, {
        level,
        message,
        timestamp: new Date().toISOString(),
        data,
      });
    },
  };
}

/**
 * Wrap an async operation with full observability tracking.
 */
export async function withObservability<T>(
  opts: Parameters<typeof trackOperation>[0],
  operation: () => Promise<T>
): Promise<T> {
  const tracker = trackOperation(opts);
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
}
