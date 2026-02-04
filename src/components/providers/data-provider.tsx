"use client";

/**
 * DataProvider - Initializes and manages dashboard data fetching
 * Wraps the dashboard layout to ensure data is fetched once on load
 * 
 * Key behaviors:
 * - Automatically fetches data when environment is connected
 * - Invalidates cache and re-fetches when switching environments
 * - Local environments don't require API keys
 * - Does not block rendering - pages show their own loading states
 */

import { useEffect, useRef, ReactNode, useMemo } from "react";
import { useDashboardData } from "@/lib/hooks/use-dashboard-data";
import { useEnvironmentStore } from "@/lib/store/environment-store";
import { useDashboardStore } from "@/lib/store/dashboard-store";

interface DataProviderProps {
  children: ReactNode;
}

export function DataProvider({ children }: DataProviderProps) {
  // Use reactive selectors for environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  
  const fetchingRef = useRef(false);
  const lastEnvNameRef = useRef<string | null>(null);
  
  const { 
    isInitializing, 
    isInitialized,
    fetchAllData,
  } = useDashboardData();
  
  const { invalidateAllCaches } = useDashboardStore();

  // Check if this is a local environment (no API key required)
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  
  // Check if we have valid auth for this environment
  const hasAuth = isLocalEnv || !!activeEnv?.apiKey;

  // Handle environment switching - invalidate cache when switching to different env
  useEffect(() => {
    const currentEnvName = activeEnv?.name || null;
    
    // Environment changed - invalidate cache and reset fetch state
    if (currentEnvName !== lastEnvNameRef.current) {
      console.log(`[DataProvider] Environment changed from "${lastEnvNameRef.current}" to "${currentEnvName}"`);
      lastEnvNameRef.current = currentEnvName;
      
      // Invalidate cache when switching environments
      if (currentEnvName) {
        invalidateAllCaches();
        fetchingRef.current = false;
      }
    }
  }, [activeEnv?.name, invalidateAllCaches]);

  // Fetch data when connected environment is available
  useEffect(() => {
    const canFetch = activeEnv?.isConnected && hasAuth;
    
    if (canFetch && !isInitialized && !isInitializing && !fetchingRef.current) {
      console.log(`[DataProvider] Starting data fetch for environment: ${activeEnv.name}`);
      fetchingRef.current = true;
      fetchAllData().finally(() => {
        // Keep fetchingRef true to prevent re-fetching until environment changes
        console.log(`[DataProvider] Data fetch completed for environment: ${activeEnv?.name}`);
      });
    }
  }, [activeEnv, hasAuth, isInitialized, isInitializing, fetchAllData]);

  // Don't block rendering - let individual pages show their own skeletons
  return <>{children}</>;
}
