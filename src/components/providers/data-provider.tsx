"use client";

/**
 * DataProvider - Initializes and manages dashboard data fetching
 * Wraps the dashboard layout to ensure data is fetched once on load
 * 
 * Key behaviors:
 * - Waits for environment store hydration before fetching
 * - Automatically fetches data when environment is connected
 * - Invalidates cache and re-fetches when switching environments
 * - Local environments don't require API keys
 * - For local envs, waits for actual server health before fetching
 * - Retries data fetch when local server transitions to 'running'
 * - Does not block rendering - pages show their own loading states
 */

import { useEffect, useRef, ReactNode, useMemo, useState } from "react";
import { useDashboardData } from "@/lib/hooks/use-dashboard-data";
import { useEnvironmentStore } from "@/lib/store/environment-store";
import { useDashboardStore } from "@/lib/store/dashboard-store";
import { useDeveloperEditionStore } from "@/lib/store/developer-edition-store";

interface DataProviderProps {
  children: ReactNode;
}

export function DataProvider({ children }: DataProviderProps) {
  // Track hydration state - wait for persisted state to load
  const [isHydrated, setIsHydrated] = useState(false);
  
  // Use reactive selectors for environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  
  // Track Developer Edition server status for local environments
  const serverStatus = useDeveloperEditionStore((state) => state.serverStatus);
  const prevServerStatusRef = useRef(serverStatus);
  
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

  // Wait for Zustand store hydration to complete
  useEffect(() => {
    // Zustand persist middleware sets this after hydration
    const unsubscribe = useEnvironmentStore.persist.onFinishHydration(() => {
      console.log('[DataProvider] Environment store hydration complete');
      setIsHydrated(true);
    });
    
    // Check if already hydrated (in case hydration finished before effect ran)
    if (useEnvironmentStore.persist.hasHydrated()) {
      setIsHydrated(true);
    }
    
    return unsubscribe;
  }, []);

  // Handle environment switching - invalidate cache when switching to different env
  useEffect(() => {
    // Don't process until hydration is complete
    if (!isHydrated) return;
    
    const currentEnvName = activeEnv?.name || null;
    
    // Initialize lastEnvNameRef on first hydrated render
    if (lastEnvNameRef.current === null) {
      console.log(`[DataProvider] Initial environment after hydration: "${currentEnvName}"`);
      lastEnvNameRef.current = currentEnvName;
      return; // Don't invalidate on initial load
    }
    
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
  }, [activeEnv?.name, invalidateAllCaches, isHydrated]);

  // Fetch data when connected environment is available
  useEffect(() => {
    // Don't fetch until hydration is complete
    if (!isHydrated) return;
    
    // For local environments, only fetch when server is confirmed running
    // For remote environments, use the stored isConnected + auth check
    const canFetch = isLocalEnv 
      ? (serverStatus === 'running' && hasAuth)
      : (activeEnv?.isConnected && hasAuth);
    
    if (canFetch && !isInitialized && !isInitializing && !fetchingRef.current) {
      console.log(`[DataProvider] Starting data fetch for environment: ${activeEnv?.name}`);
      fetchingRef.current = true;
      fetchAllData().finally(() => {
        // Keep fetchingRef true to prevent re-fetching until environment changes
        console.log(`[DataProvider] Data fetch completed for environment: ${activeEnv?.name}`);
      });
    }
  }, [activeEnv, hasAuth, isInitialized, isInitializing, fetchAllData, isHydrated, isLocalEnv, serverStatus]);

  // Watch for local server status transitions: when server becomes 'running',
  // wait a moment for all internal services to initialize, then fetch data.
  // This handles the case where server just started and internal services (port 3001)
  // need a few extra seconds after the gateway (port 4321) is ready.
  useEffect(() => {
    if (!isHydrated || !isLocalEnv) return;
    
    const prevStatus = prevServerStatusRef.current;
    prevServerStatusRef.current = serverStatus;
    
    // Server just transitioned to 'running'
    if (serverStatus === 'running' && prevStatus !== 'running') {
      console.log('[DataProvider] Local server just started, scheduling data fetch with delay...');
      invalidateAllCaches();
      fetchingRef.current = false;
      
      // Wait for internal services (wxo-server on port 3001) to fully initialize
      const timer = setTimeout(() => {
        console.log('[DataProvider] Delayed fetch after server start...');
        fetchAllData({ force: true });
      }, 5000); // 5 second delay for services to settle
      
      return () => clearTimeout(timer);
    }
  }, [serverStatus, isLocalEnv, isHydrated, invalidateAllCaches, fetchAllData]);

  // Don't block rendering - let individual pages show their own skeletons
  return <>{children}</>;
}
