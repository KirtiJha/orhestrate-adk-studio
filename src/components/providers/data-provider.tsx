"use client";

/**
 * DataProvider - Initializes and manages dashboard data fetching
 * Wraps the dashboard layout to ensure data is fetched once on load
 */

import { useEffect, useRef, ReactNode, useMemo } from "react";
import { useDashboardData } from "@/lib/hooks/use-dashboard-data";
import { useEnvironmentStore } from "@/lib/store/environment-store";
import { useDashboardStore } from "@/lib/store/dashboard-store";
import { Loader2 } from "lucide-react";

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

  // Fetch all data when environment becomes available or connection state changes
  useEffect(() => {
    // Check if environment key changed (name, apiKey, or isConnected)
    if (envKey !== lastEnvKeyRef.current) {
      lastEnvKeyRef.current = envKey;
      // Reset when environment changes
      if (envKey && activeEnv?.isConnected && activeEnv?.apiKey) {
        invalidateAllCaches();
        fetchingRef.current = false;
      }
    }

    // Only fetch if we have a connected environment with API key
    const canFetch = activeEnv?.isConnected && activeEnv?.apiKey;
    if (canFetch && !isInitialized && !fetchingRef.current) {
      fetchingRef.current = true;
      fetchAllData().finally(() => {
        // Keep fetchingRef true to prevent re-fetching
      });
    }
  }, [activeEnv, envKey, isInitialized, fetchAllData, invalidateAllCaches]);

  // Show loading indicator only on initial load when connected
  if (activeEnv?.isConnected && isInitializing && !isInitialized) {
    return (
      <div className="flex items-center justify-center h-[calc(100vh-4rem)]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Loading dashboard data...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
