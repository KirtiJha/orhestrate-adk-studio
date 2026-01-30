/**
 * Hook for centralized dashboard data fetching with caching
 * Fetches all data once and caches it in the Zustand store
 */

import { useCallback, useMemo } from 'react';
import { useDashboardStore } from '@/lib/store/dashboard-store';
import { useEnvironmentStore } from '@/lib/store/environment-store';

interface FetchOptions {
  force?: boolean; // Force refresh even if cache is valid
}

export function useDashboardData() {
  // Use reactive selectors instead of getActiveEnvironment() snapshot
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  const {
    // Data
    agents,
    tools,
    toolkits,
    connections,
    stats,
    
    // Cache metadata
    agentsCache,
    toolsCache,
    toolkitsCache,
    connectionsCache,
    
    // Cache validators
    isAgentsCacheValid,
    isToolsCacheValid,
    isToolkitsCacheValid,
    isConnectionsCacheValid,
    
    // State
    isInitializing,
    isInitialized,
    
    // Actions
    setAgents,
    setTools,
    setToolkits,
    setConnections,
    setAgentsCacheState,
    setToolsCacheState,
    setToolkitsCacheState,
    setConnectionsCacheState,
    setInitializing,
    setInitialized,
    invalidateAllCaches,
  } = useDashboardStore();

  // Build headers for API requests
  const getHeaders = useCallback((): HeadersInit | null => {
    if (!activeEnv || !activeEnv.apiKey) return null;
    return {
      'Content-Type': 'application/json',
      'x-orchestrate-endpoint': activeEnv.url,
      'x-orchestrate-apikey': activeEnv.apiKey,
      'x-orchestrate-deployment': activeEnv.type || 'local',
    };
  }, [activeEnv]);

  // Fetch agents
  const fetchAgents = useCallback(async (options?: FetchOptions) => {
    const headers = getHeaders();
    if (!headers) return;
    
    // Skip if cache is valid and not forcing refresh
    if (!options?.force && isAgentsCacheValid()) {
      return;
    }

    // Skip if already fetching
    if (agentsCache.isFetching) return;

    setAgentsCacheState({ isFetching: true, error: null });

    try {
      const response = await fetch('/api/orchestrate/agents', { headers });
      const data = await response.json();
      
      if (response.ok && data.success) {
        setAgents(data.data || []);
      } else {
        setAgentsCacheState({ 
          isFetching: false, 
          error: data.error || 'Failed to fetch agents' 
        });
      }
    } catch (error) {
      setAgentsCacheState({ 
        isFetching: false, 
        error: error instanceof Error ? error.message : 'Failed to fetch agents' 
      });
    }
  }, [getHeaders, isAgentsCacheValid, agentsCache.isFetching, setAgents, setAgentsCacheState]);

  // Fetch tools
  const fetchTools = useCallback(async (options?: FetchOptions) => {
    const headers = getHeaders();
    if (!headers) return;
    
    if (!options?.force && isToolsCacheValid()) {
      return;
    }

    if (toolsCache.isFetching) return;

    setToolsCacheState({ isFetching: true, error: null });

    try {
      const response = await fetch('/api/orchestrate/tools', { headers });
      const data = await response.json();
      
      if (response.ok && data.success) {
        setTools(data.data || []);
      } else {
        setToolsCacheState({ 
          isFetching: false, 
          error: data.error || 'Failed to fetch tools' 
        });
      }
    } catch (error) {
      setToolsCacheState({ 
        isFetching: false, 
        error: error instanceof Error ? error.message : 'Failed to fetch tools' 
      });
    }
  }, [getHeaders, isToolsCacheValid, toolsCache.isFetching, setTools, setToolsCacheState]);

  // Fetch toolkits
  const fetchToolkits = useCallback(async (options?: FetchOptions) => {
    const headers = getHeaders();
    if (!headers) return;
    
    if (!options?.force && isToolkitsCacheValid()) {
      return;
    }

    if (toolkitsCache.isFetching) return;

    setToolkitsCacheState({ isFetching: true, error: null });

    try {
      const response = await fetch('/api/orchestrate/toolkits', { headers });
      const data = await response.json();
      
      if (response.ok && data.success) {
        setToolkits(data.data || []);
      } else {
        setToolkitsCacheState({ 
          isFetching: false, 
          error: data.error || 'Failed to fetch toolkits' 
        });
      }
    } catch (error) {
      setToolkitsCacheState({ 
        isFetching: false, 
        error: error instanceof Error ? error.message : 'Failed to fetch toolkits' 
      });
    }
  }, [getHeaders, isToolkitsCacheValid, toolkitsCache.isFetching, setToolkits, setToolkitsCacheState]);

  // Fetch connections
  const fetchConnections = useCallback(async (options?: FetchOptions) => {
    const headers = getHeaders();
    if (!headers) return;
    
    if (!options?.force && isConnectionsCacheValid()) {
      return;
    }

    if (connectionsCache.isFetching) return;

    setConnectionsCacheState({ isFetching: true, error: null });

    try {
      const response = await fetch('/api/orchestrate/connections', { headers });
      const data = await response.json();
      
      if (response.ok && data.success) {
        setConnections(data.data || []);
      } else {
        setConnectionsCacheState({ 
          isFetching: false, 
          error: data.error || 'Failed to fetch connections' 
        });
      }
    } catch (error) {
      setConnectionsCacheState({ 
        isFetching: false, 
        error: error instanceof Error ? error.message : 'Failed to fetch connections' 
      });
    }
  }, [getHeaders, isConnectionsCacheValid, connectionsCache.isFetching, setConnections, setConnectionsCacheState]);

  // Fetch all data
  const fetchAllData = useCallback(async (options?: FetchOptions) => {
    if (!activeEnv?.apiKey) return;
    
    setInitializing(true);
    
    // Fetch all in parallel
    await Promise.all([
      fetchAgents(options),
      fetchTools(options),
      fetchToolkits(options),
      fetchConnections(options),
    ]);
    
    setInitializing(false);
    setInitialized(true);
  }, [activeEnv, fetchAgents, fetchTools, fetchToolkits, fetchConnections, setInitializing, setInitialized]);

  // Refresh all data (force fetch)
  const refreshAllData = useCallback(() => {
    return fetchAllData({ force: true });
  }, [fetchAllData]);

  // Note: Data initialization is handled by DataProvider component
  // No useEffect here to avoid duplicate calls

  return {
    // Data
    agents,
    tools,
    toolkits,
    connections,
    stats,
    
    // Loading states
    isInitializing,
    isInitialized,
    isAgentsLoading: agentsCache.isFetching,
    isToolsLoading: toolsCache.isFetching,
    isToolkitsLoading: toolkitsCache.isFetching,
    isConnectionsLoading: connectionsCache.isFetching,
    
    // Errors
    agentsError: agentsCache.error,
    toolsError: toolsCache.error,
    toolkitsError: toolkitsCache.error,
    connectionsError: connectionsCache.error,
    
    // Actions
    fetchAgents,
    fetchTools,
    fetchToolkits,
    fetchConnections,
    fetchAllData,
    refreshAllData,
    invalidateAllCaches,
  };
}

// Individual hooks that use cached data
export function useCachedAgents() {
  const { 
    agents, 
    isAgentsLoading, 
    agentsError, 
    fetchAgents 
  } = useDashboardData();
  
  return {
    data: agents,
    isLoading: isAgentsLoading,
    error: agentsError ? new Error(agentsError) : null,
    refetch: () => fetchAgents({ force: true }),
  };
}

export function useCachedTools() {
  const { 
    tools, 
    isToolsLoading, 
    toolsError, 
    fetchTools 
  } = useDashboardData();
  
  return {
    data: tools,
    isLoading: isToolsLoading,
    error: toolsError ? new Error(toolsError) : null,
    refetch: () => fetchTools({ force: true }),
  };
}

export function useCachedToolkits() {
  const { 
    toolkits, 
    isToolkitsLoading, 
    toolkitsError, 
    fetchToolkits 
  } = useDashboardData();
  
  return {
    data: toolkits,
    isLoading: isToolkitsLoading,
    error: toolkitsError ? new Error(toolkitsError) : null,
    refetch: () => fetchToolkits({ force: true }),
  };
}

export function useCachedConnections() {
  const { 
    connections, 
    isConnectionsLoading, 
    connectionsError, 
    fetchConnections 
  } = useDashboardData();
  
  return {
    data: connections,
    isLoading: isConnectionsLoading,
    error: connectionsError ? new Error(connectionsError) : null,
    refetch: () => fetchConnections({ force: true }),
  };
}

// Export direct cache invalidation functions for use outside of hooks
export function invalidateAgentsCache() {
  useDashboardStore.getState().setAgentsCacheState({ 
    lastFetched: null,
    isFetching: false,
    error: null 
  });
}

export function invalidateToolsCache() {
  useDashboardStore.getState().setToolsCacheState({ 
    lastFetched: null,
    isFetching: false,
    error: null 
  });
}

export function invalidateToolkitsCache() {
  useDashboardStore.getState().setToolkitsCacheState({ 
    lastFetched: null,
    isFetching: false,
    error: null 
  });
}

export function invalidateConnectionsCache() {
  useDashboardStore.getState().setConnectionsCacheState({ 
    lastFetched: null,
    isFetching: false,
    error: null 
  });
}

export function invalidateAllCaches() {
  invalidateAgentsCache();
  invalidateToolsCache();
  invalidateToolkitsCache();
  invalidateConnectionsCache();
}
