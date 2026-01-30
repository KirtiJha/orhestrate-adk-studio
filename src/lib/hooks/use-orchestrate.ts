/**
 * React Query hooks for Orchestrate API
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useInstanceStore } from '@/lib/store';
import type { Agent, Tool, Toolkit, Connection, ApiResponse } from '@/types/orchestrate';

/**
 * Get headers for authenticated Orchestrate API requests
 */
function useOrchestrateHeaders(): HeadersInit | null {
  const { getActiveInstance } = useInstanceStore();
  const instance = getActiveInstance();

  if (!instance) {
    return null;
  }

  return {
    'Content-Type': 'application/json',
    'x-orchestrate-endpoint': instance.apiEndpoint,
    'x-orchestrate-apikey': instance.apiKey,
    'x-orchestrate-deployment': instance.deploymentType || 'cloud',
  };
}

/**
 * Generic fetch function for Orchestrate API
 */
async function orchestrateFetch<T>(
  path: string,
  headers: HeadersInit,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`/api/orchestrate${path}`, {
    ...options,
    headers: {
      ...headers,
      ...options?.headers,
    },
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.error || 'Request failed');
  }

  return data.data;
}

// =============================================================================
// Agents Hooks
// =============================================================================

export function useAgents(options?: {
  query?: string;
  limit?: number;
  offset?: number;
  sort?: 'recent' | 'asc' | 'desc';
}) {
  const headers = useOrchestrateHeaders();

  return useQuery<Agent[], Error>({
    queryKey: ['agents', options],
    queryFn: async () => {
      if (!headers) throw new Error('No active instance');
      
      const params = new URLSearchParams();
      if (options?.query) params.append('query', options.query);
      if (options?.limit) params.append('limit', options.limit.toString());
      if (options?.offset) params.append('offset', options.offset.toString());
      if (options?.sort) params.append('sort', options.sort);

      const queryString = params.toString();
      return orchestrateFetch<Agent[]>(
        `/agents${queryString ? `?${queryString}` : ''}`,
        headers
      );
    },
    enabled: !!headers,
  });
}

export function useAgent(id: string) {
  const headers = useOrchestrateHeaders();

  return useQuery<Agent, Error>({
    queryKey: ['agent', id],
    queryFn: async () => {
      if (!headers) throw new Error('No active instance');
      return orchestrateFetch<Agent>(`/agents/${id}`, headers);
    },
    enabled: !!headers && !!id,
  });
}

// =============================================================================
// Toolkits Hooks
// =============================================================================

export function useToolkits() {
  const headers = useOrchestrateHeaders();

  return useQuery<Toolkit[], Error>({
    queryKey: ['toolkits'],
    queryFn: async () => {
      if (!headers) throw new Error('No active instance');
      return orchestrateFetch<Toolkit[]>('/toolkits', headers);
    },
    enabled: !!headers,
  });
}

export function useCreateToolkit() {
  const queryClient = useQueryClient();
  const headers = useOrchestrateHeaders();

  return useMutation<Toolkit, Error, Partial<Toolkit>>({
    mutationFn: async (toolkit) => {
      if (!headers) throw new Error('No active instance');
      return orchestrateFetch<Toolkit>('/toolkits', headers, {
        method: 'POST',
        body: JSON.stringify(toolkit),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['toolkits'] });
    },
  });
}

export function useDeleteToolkit() {
  const queryClient = useQueryClient();
  const headers = useOrchestrateHeaders();

  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      if (!headers) throw new Error('No active instance');
      await orchestrateFetch<void>(`/toolkits/${id}`, headers, {
        method: 'DELETE',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['toolkits'] });
    },
  });
}

// =============================================================================
// Tools Hooks
// =============================================================================

export function useTools() {
  const headers = useOrchestrateHeaders();

  return useQuery<Tool[], Error>({
    queryKey: ['tools'],
    queryFn: async () => {
      if (!headers) throw new Error('No active instance');
      return orchestrateFetch<Tool[]>('/tools', headers);
    },
    enabled: !!headers,
  });
}

// =============================================================================
// Connections Hooks
// =============================================================================

export function useConnections() {
  const headers = useOrchestrateHeaders();

  return useQuery<Connection[], Error>({
    queryKey: ['connections'],
    queryFn: async () => {
      if (!headers) throw new Error('No active instance');
      return orchestrateFetch<Connection[]>('/connections', headers);
    },
    enabled: !!headers,
  });
}

export function useCreateConnection() {
  const queryClient = useQueryClient();
  const headers = useOrchestrateHeaders();

  return useMutation<Connection, Error, Partial<Connection>>({
    mutationFn: async (connection) => {
      if (!headers) throw new Error('No active instance');
      return orchestrateFetch<Connection>('/connections', headers, {
        method: 'POST',
        body: JSON.stringify(connection),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] });
    },
  });
}

// =============================================================================
// Connection Test Hook
// =============================================================================

export function useTestConnection() {
  return useMutation<ApiResponse<{ connected: boolean }>, Error, {
    apiEndpoint: string;
    apiKey: string;
    deploymentType?: 'cloud' | 'cpd';
  }>({
    mutationFn: async (credentials) => {
      const response = await fetch('/api/orchestrate/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });
      return response.json();
    },
  });
}

// =============================================================================
// Dashboard Stats Hook
// =============================================================================

export function useDashboardStats() {
  const { data: agents, isLoading: agentsLoading } = useAgents();
  const { data: tools, isLoading: toolsLoading } = useTools();
  const { data: toolkits, isLoading: toolkitsLoading } = useToolkits();
  const { data: connections, isLoading: connectionsLoading } = useConnections();

  const isLoading = agentsLoading || toolsLoading || toolkitsLoading || connectionsLoading;

  return {
    stats: {
      totalAgents: agents?.length || 0,
      totalTools: tools?.length || 0,
      totalToolkits: toolkits?.length || 0,
      totalConnections: connections?.length || 0,
      totalKnowledgeBases: 0, // TODO: Add knowledge bases query
    },
    isLoading,
  };
}
