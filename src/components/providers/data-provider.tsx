"use client";

/**
 * DataProvider - Initializes and manages dashboard data fetching
 * Wraps the dashboard layout to ensure data is fetched once on load
 * 
 * NOTE: This provider no longer blocks rendering - individual pages
 * show their own skeleton loading states for better UX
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
  const lastEnvKeyRef = useRef<string | null>(null);
  
  const { 
    isInitializing, 
    isInitialized,
    fetchAllData,
  } = useDashboardData();
  
  const { invalidateAllCaches } = useDashboardStore();

  // Create a key that changes when the environment connection state changes
  const envKey = activeEnv ? `${activeEnv.name}-${activeEnv.apiKey || ''}-${activeEnv.isConnected}` : null;

  // Check if this is a local environment (no API key required)
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');

  // Fetch all data when environment becomes available or connection state changes
  useEffect(() => {
    // Check if environment key changed (name, apiKey, or isConnected)
    if (envKey !== lastEnvKeyRef.current) {
      lastEnvKeyRef.current = envKey;
      // Reset when environment changes - local envs don't need API key
      const hasAuth = isLocalEnv || activeEnv?.apiKey;
      if (envKey && activeEnv?.isConnected && hasAuth) {
        invalidateAllCaches();
        fetchingRef.current = false;
      }
    }

    // Only fetch if we have a connected environment (local envs don't need API key)
    const hasAuth = isLocalEnv || activeEnv?.apiKey;
    const canFetch = activeEnv?.isConnected && hasAuth;
    if (canFetch && !isInitialized && !fetchingRef.current) {
      fetchingRef.current = true;
      fetchAllData().finally(() => {
        // Keep fetchingRef true to prevent re-fetching
      });
    }
  }, [activeEnv, envKey, isInitialized, fetchAllData, invalidateAllCaches, isLocalEnv]);

  // Don't block rendering - let individual pages show their own skeletons
  return <>{children}</>;
}
