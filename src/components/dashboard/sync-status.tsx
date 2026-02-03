"use client";

/**
 * SyncStatus Component
 * Shows cache status indicator and provides sync controls
 * Features:
 * - Visual indicator of last sync time
 * - Manual sync all button
 * - Auto-sync toggle with configurable interval
 */

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { 
  RefreshCw, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Settings2,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { useDashboardStore } from "@/lib/store/dashboard-store";
import { useEnvironmentStore } from "@/lib/store/environment-store";
import { useDashboardData } from "@/lib/hooks/use-dashboard-data";

// Auto-sync intervals in milliseconds
const SYNC_INTERVALS = {
  "1": 1 * 60 * 1000,      // 1 minute
  "5": 5 * 60 * 1000,      // 5 minutes
  "10": 10 * 60 * 1000,    // 10 minutes
  "15": 15 * 60 * 1000,    // 15 minutes
  "30": 30 * 60 * 1000,    // 30 minutes
} as const;

type SyncIntervalKey = keyof typeof SYNC_INTERVALS;

// Store auto-sync settings in localStorage
const AUTOSYNC_STORAGE_KEY = "orchestrate-autosync-settings";

interface AutoSyncSettings {
  enabled: boolean;
  interval: SyncIntervalKey;
}

function getStoredSettings(): AutoSyncSettings {
  if (typeof window === "undefined") {
    return { enabled: false, interval: "5" };
  }
  try {
    const stored = localStorage.getItem(AUTOSYNC_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore errors
  }
  return { enabled: false, interval: "5" };
}

function saveSettings(settings: AutoSyncSettings) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(AUTOSYNC_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore errors
  }
}

function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return "Never";
  
  const now = Date.now();
  const diff = now - timestamp;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  
  if (seconds < 10) return "Just now";
  if (seconds < 60) return `${seconds}s ago`;
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  
  return new Date(timestamp).toLocaleString();
}

export function SyncStatus() {
  // Environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  
  // Dashboard data hook
  const { refreshAllData, isInitializing } = useDashboardData();
  
  // Cache states from store
  const agentsCache = useDashboardStore((state) => state.agentsCache);
  const toolsCache = useDashboardStore((state) => state.toolsCache);
  const toolkitsCache = useDashboardStore((state) => state.toolkitsCache);
  const connectionsCache = useDashboardStore((state) => state.connectionsCache);
  const knowledgeBasesCache = useDashboardStore((state) => state.knowledgeBasesCache);
  const modelsCache = useDashboardStore((state) => state.modelsCache);
  
  // Auto-sync settings
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(false);
  const [syncInterval, setSyncInterval] = useState<SyncIntervalKey>("5");
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(null);
  const [, setTick] = useState(0); // Force re-render for time updates
  const autoSyncRef = useRef<NodeJS.Timeout | null>(null);
  
  // Calculate the most recent sync time across all caches
  const mostRecentSync = useMemo(() => {
    const times = [
      agentsCache.lastFetched,
      toolsCache.lastFetched,
      toolkitsCache.lastFetched,
      connectionsCache.lastFetched,
      knowledgeBasesCache.lastFetched,
      modelsCache.lastFetched,
    ].filter((t): t is number => t !== null);
    
    return times.length > 0 ? Math.max(...times) : null;
  }, [agentsCache.lastFetched, toolsCache.lastFetched, toolkitsCache.lastFetched, connectionsCache.lastFetched, knowledgeBasesCache.lastFetched, modelsCache.lastFetched]);
  
  // Check if any data is loading
  const isAnyLoading = agentsCache.isFetching || toolsCache.isFetching || 
                       toolkitsCache.isFetching || connectionsCache.isFetching ||
                       knowledgeBasesCache.isFetching || modelsCache.isFetching;
  
  // Check if there are any errors
  const hasErrors = !!(agentsCache.error || toolsCache.error || 
                      toolkitsCache.error || connectionsCache.error ||
                      knowledgeBasesCache.error || modelsCache.error);
  
  // Load settings from localStorage on mount
  useEffect(() => {
    const settings = getStoredSettings();
    setAutoSyncEnabled(settings.enabled);
    setSyncInterval(settings.interval);
  }, []);
  
  // Update time display every 10 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      setTick((t) => t + 1);
    }, 10000);
    return () => clearInterval(timer);
  }, []);
  
  // Manual sync handler
  const handleSync = useCallback(async () => {
    // Local environments don't need API key
    const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
    const hasAuth = isLocalEnv || activeEnv?.apiKey;
    if (!activeEnv?.isConnected || !hasAuth || isSyncing) return;
    
    setIsSyncing(true);
    try {
      await refreshAllData();
      setLastSyncTime(Date.now());
    } finally {
      setIsSyncing(false);
    }
  }, [activeEnv, isSyncing, refreshAllData]);
  
  // Auto-sync effect
  useEffect(() => {
    // Clear existing timer
    if (autoSyncRef.current) {
      clearInterval(autoSyncRef.current);
      autoSyncRef.current = null;
    }
    
    // Don't start auto-sync if not connected or disabled
    // Local environments don't need API key
    const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
    const hasAuth = isLocalEnv || activeEnv?.apiKey;
    if (!autoSyncEnabled || !activeEnv?.isConnected || !hasAuth) {
      return;
    }
    
    const intervalMs = SYNC_INTERVALS[syncInterval];
    
    autoSyncRef.current = setInterval(async () => {
      if (!isSyncing) {
        setIsSyncing(true);
        try {
          await refreshAllData();
          setLastSyncTime(Date.now());
        } finally {
          setIsSyncing(false);
        }
      }
    }, intervalMs);
    
    return () => {
      if (autoSyncRef.current) {
        clearInterval(autoSyncRef.current);
        autoSyncRef.current = null;
      }
    };
  }, [autoSyncEnabled, syncInterval, activeEnv, isSyncing, refreshAllData]);
  
  // Handle auto-sync toggle
  const handleAutoSyncToggle = (enabled: boolean) => {
    setAutoSyncEnabled(enabled);
    saveSettings({ enabled, interval: syncInterval });
  };
  
  // Handle interval change
  const handleIntervalChange = (value: string) => {
    const interval = value as SyncIntervalKey;
    setSyncInterval(interval);
    saveSettings({ enabled: autoSyncEnabled, interval });
  };
  
  // Don't render if not connected
  if (!activeEnv?.isConnected) {
    return null;
  }
  
  const displayTime = mostRecentSync || lastSyncTime;
  const isCurrentlySyncing = isSyncing || isAnyLoading || isInitializing;
  
  return (
    <div className="flex items-center gap-2">
      {/* Last sync time badge */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge 
              variant={hasErrors ? "destructive" : "outline"} 
              className={`gap-1.5 cursor-default ${
                hasErrors 
                  ? "bg-red-500/10 text-red-600 border-red-200" 
                  : "bg-muted/50"
              }`}
            >
              {hasErrors ? (
                <AlertCircle className="h-3 w-3" />
              ) : isCurrentlySyncing ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Clock className="h-3 w-3" />
              )}
              <span className="text-xs">
                {isCurrentlySyncing ? "Syncing..." : formatRelativeTime(displayTime)}
              </span>
            </Badge>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            <div className="space-y-1">
              <p className="font-medium">Last synced: {displayTime ? new Date(displayTime).toLocaleString() : "Never"}</p>
              {autoSyncEnabled && (
                <p className="text-muted-foreground">
                  Auto-sync: Every {syncInterval} minute{syncInterval !== "1" ? "s" : ""}
                </p>
              )}
              {hasErrors && (
                <p className="text-red-500">Some data failed to sync</p>
              )}
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      
      {/* Sync button with settings popover */}
      <Popover>
        <PopoverTrigger asChild>
          <Button 
            variant="outline" 
            size="sm" 
            className="h-8 gap-1.5"
            disabled={isCurrentlySyncing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isCurrentlySyncing ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">Sync</span>
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72">
          <div className="space-y-4">
            {/* Header */}
            <div className="space-y-1">
              <h4 className="font-medium text-sm">Data Synchronization</h4>
              <p className="text-xs text-muted-foreground">
                Sync data with the Orchestrate server
              </p>
            </div>
            
            <Separator />
            
            {/* Sync Now Button */}
            <Button 
              onClick={handleSync} 
              disabled={isCurrentlySyncing}
              className="w-full"
              size="sm"
            >
              {isCurrentlySyncing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Sync All Data Now
                </>
              )}
            </Button>
            
            <Separator />
            
            {/* Auto-sync settings */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="auto-sync" className="text-sm font-medium">
                    Auto-sync
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Automatically refresh data
                  </p>
                </div>
                <Switch
                  id="auto-sync"
                  checked={autoSyncEnabled}
                  onCheckedChange={handleAutoSyncToggle}
                />
              </div>
              
              {autoSyncEnabled && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Sync interval
                  </Label>
                  <Select value={syncInterval} onValueChange={handleIntervalChange}>
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Every 1 minute</SelectItem>
                      <SelectItem value="5">Every 5 minutes</SelectItem>
                      <SelectItem value="10">Every 10 minutes</SelectItem>
                      <SelectItem value="15">Every 15 minutes</SelectItem>
                      <SelectItem value="30">Every 30 minutes</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
            
            <Separator />
            
            {/* Sync status details */}
            <div className="space-y-2">
              <h5 className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Settings2 className="h-3 w-3" />
                Sync Status
              </h5>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <SyncStatusItem 
                  label="Agents" 
                  lastFetched={agentsCache.lastFetched}
                  isFetching={agentsCache.isFetching}
                  error={agentsCache.error}
                />
                <SyncStatusItem 
                  label="Tools" 
                  lastFetched={toolsCache.lastFetched}
                  isFetching={toolsCache.isFetching}
                  error={toolsCache.error}
                />
                <SyncStatusItem 
                  label="Toolkits" 
                  lastFetched={toolkitsCache.lastFetched}
                  isFetching={toolkitsCache.isFetching}
                  error={toolkitsCache.error}
                />
                <SyncStatusItem 
                  label="Connections" 
                  lastFetched={connectionsCache.lastFetched}
                  isFetching={connectionsCache.isFetching}
                  error={connectionsCache.error}
                />
              </div>
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

// Individual sync status item
function SyncStatusItem({ 
  label, 
  lastFetched, 
  isFetching, 
  error 
}: { 
  label: string; 
  lastFetched: number | null;
  isFetching: boolean;
  error: string | null;
}) {
  return (
    <div className="flex items-center gap-1.5 p-1.5 rounded bg-muted/50">
      {error ? (
        <AlertCircle className="h-3 w-3 text-red-500 shrink-0" />
      ) : isFetching ? (
        <Loader2 className="h-3 w-3 animate-spin text-primary shrink-0" />
      ) : lastFetched ? (
        <CheckCircle2 className="h-3 w-3 text-green-500 shrink-0" />
      ) : (
        <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
      )}
      <span className="truncate">{label}</span>
    </div>
  );
}
