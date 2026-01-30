"use client";

/**
 * DataProvider - Initializes and manages dashboard data fetching
 * Wraps the dashboard layout to ensure data is fetched once on load
 */

import { useEffect, useRef, ReactNode } from "react";
import { useDashboardData } from "@/lib/hooks/use-dashboard-data";
import { useInstanceStore } from "@/lib/store";
import { useDashboardStore } from "@/lib/store/dashboard-store";
import { Loader2 } from "lucide-react";

interface DataProviderProps {
  children: ReactNode;
}

export function DataProvider({ children }: DataProviderProps) {
  const { getActiveInstance } = useInstanceStore();
  const activeInstance = getActiveInstance();
  const fetchingRef = useRef(false);
  const lastInstanceIdRef = useRef<string | null>(null);
  
  const { 
    isInitializing, 
    isInitialized,
    fetchAllData,
  } = useDashboardData();
  
  const { invalidateAllCaches } = useDashboardStore();

  // Fetch all data when instance becomes available
  useEffect(() => {
    // Check if instance changed
    const currentInstanceId = activeInstance?.id || null;
    if (currentInstanceId !== lastInstanceIdRef.current) {
      lastInstanceIdRef.current = currentInstanceId;
      // Reset when instance changes
      if (currentInstanceId) {
        invalidateAllCaches();
        fetchingRef.current = false;
      }
    }

    // Only fetch if we have an instance and haven't started fetching yet
    if (activeInstance && !isInitialized && !fetchingRef.current) {
      fetchingRef.current = true;
      fetchAllData().finally(() => {
        // Keep fetchingRef true to prevent re-fetching
      });
    }
  }, [activeInstance, isInitialized, fetchAllData, invalidateAllCaches]);

  // Show loading indicator only on initial load
  if (activeInstance && isInitializing && !isInitialized) {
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
