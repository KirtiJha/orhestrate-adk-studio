"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Globe, Plus, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { useEnvironmentStore, useDashboardStore } from "@/lib/store";
import { useDeveloperEditionStore } from "@/lib/store/developer-edition-store";
import { useObservabilityStore } from "@/lib/store/observability-store";
import { getElectronAPI } from "@/types/electron";
import { toast } from "sonner";

export function EnvironmentSelector() {
  const [open, setOpen] = React.useState(false);
  const [isStartingServer, setIsStartingServer] = React.useState(false);
  const { environments, activeEnvironmentName, setActiveEnvironment } = useEnvironmentStore();
  const { invalidateAllCaches } = useDashboardStore();
  const { 
    config, 
    serverStatus, 
    setServerStatus, 
    setLastError,
    isConfigured,
  } = useDeveloperEditionStore();

  const activeEnv = environments.find((e) => e.name === activeEnvironmentName);

  // Check if Developer Edition server is running
  const checkAndStartServer = React.useCallback(async () => {
    const api = getElectronAPI();
    if (!api) return true; // Not in Electron, just proceed
    
    // Check current status
    const status = await api.developerEdition.getStatus();
    if (status.status === 'running') {
      return true; // Already running
    }
    
    // Check if auto-start is enabled
    if (!config.autoStartOnLocalSwitch) {
      return true; // Auto-start disabled, let it fail naturally
    }
    
    // Check if configured
    if (!isConfigured()) {
      toast.error('Developer Edition not configured. Go to Settings to configure.');
      return false;
    }
    
    // Start the server
    setIsStartingServer(true);
    setServerStatus('starting');
    
    try {
      const result = await api.developerEdition.start({
        woInstance: config.woInstance,
        woApiKey: config.woApiKey,
        woEntitlementKey: config.woEntitlementKey,
        woSource: config.woSource,
        woSkipLogin: config.woSkipLogin,
      });
      
      if (result.success) {
        setServerStatus('running');
        toast.success('Developer Edition server started');
        return true;
      } else {
        setServerStatus('error');
        setLastError(result.error || 'Failed to start server');
        toast.error(result.error || 'Failed to start Developer Edition server');
        return false;
      }
    } catch (err) {
      setServerStatus('error');
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setLastError(errorMsg);
      toast.error(`Failed to start server: ${errorMsg}`);
      return false;
    } finally {
      setIsStartingServer(false);
    }
  }, [config, isConfigured, setServerStatus, setLastError]);

  const handleSelect = async (envName: string) => {
    const targetEnv = environments.find(e => e.name === envName);
    
    // If switching to a local environment, check/start the server
    if (targetEnv?.type === 'local' && envName !== activeEnvironmentName) {
      const serverReady = await checkAndStartServer();
      if (!serverReady) {
        // Don't switch if server failed to start and it's required
        return;
      }
    }
    
    // Invalidate caches when switching environments
    if (envName !== activeEnvironmentName) {
      invalidateAllCaches();
      
      // Track environment switch in observability
      const obsStore = useObservabilityStore.getState();
      if (obsStore.isEnabled) {
        obsStore.addEvent({
          category: 'config',
          operationType: 'switchEnvironment',
          environment: envName,
          source: 'environment-selector',
          componentType: 'environment',
          componentName: envName,
          status: 'success',
          severity: 'info',
          startTime: new Date().toISOString(),
          endTime: new Date().toISOString(),
          duration: 0,
          initiatedBy: 'user',
          tags: ['environment', 'switch'],
          metadata: {
            previousEnvironment: activeEnvironmentName,
            newEnvironment: envName,
            environmentType: targetEnv?.type,
          },
        });
      }
    }
    setActiveEnvironment(envName);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-[240px] justify-between"
          disabled={isStartingServer}
        >
          <div className="flex items-center gap-2 truncate">
            {isStartingServer ? (
              <Loader2 className="h-4 w-4 shrink-0 text-muted-foreground animate-spin" />
            ) : (
              <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <span className="truncate">
              {isStartingServer 
                ? "Starting server..." 
                : activeEnv 
                  ? activeEnv.name 
                  : "Select environment"}
            </span>
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search environments..." />
          <CommandList>
            <CommandEmpty>No environment found.</CommandEmpty>
            <CommandGroup heading="Environments">
              {environments.map((env) => (
                <CommandItem
                  key={env.name}
                  value={env.name}
                  onSelect={() => handleSelect(env.name)}
                  className="flex items-center justify-between"
                  disabled={isStartingServer}
                >
                  <div className="flex items-center gap-2">
                    <Check
                      className={cn(
                        "h-4 w-4",
                        env.name === activeEnvironmentName ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{env.name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {env.type === 'local' && env.name === activeEnvironmentName && serverStatus === 'running' && (
                      <div className="w-2 h-2 rounded-full bg-green-500" title="Server running" />
                    )}
                    <Badge variant="outline" className="text-xs">
                      {env.type}
                    </Badge>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem
                onSelect={() => {
                  setOpen(false);
                  window.location.href = "/dashboard/environments";
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Manage Environments
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
