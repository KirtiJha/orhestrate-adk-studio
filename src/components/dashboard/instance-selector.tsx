"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Plus, Server, Globe, ChevronRight } from "lucide-react";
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
import { useInstanceStore, useDashboardStore } from "@/lib/store";

export function InstanceSelector() {
  const [open, setOpen] = React.useState(false);
  const { instances, activeInstanceId, setActiveInstance, setActiveEnvironment } = useInstanceStore();
  const { invalidateAllCaches } = useDashboardStore();
  const activeInstance = instances.find((i) => i.id === activeInstanceId);
  const activeEnvs = activeInstance?.environments || [];
  const activeEnv = activeEnvs.find((e) => e.name === activeInstance?.activeEnvironment);

  const handleSelectInstance = (instanceId: string) => {
    if (instanceId !== activeInstanceId) {
      invalidateAllCaches();
      setActiveInstance(instanceId);
    }
    setOpen(false);
  };

  const handleSelectEnvironment = (instanceId: string, envName: string) => {
    // If switching instance and env at once
    if (instanceId !== activeInstanceId) {
      invalidateAllCaches();
      setActiveInstance(instanceId);
    }
    setActiveEnvironment(instanceId, envName);
    invalidateAllCaches();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-[300px] justify-between"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <Server className="h-4 w-4 shrink-0 opacity-50" />
            {activeInstance ? (
              <div className="flex items-center gap-1.5 truncate">
                <span className="truncate font-medium">{activeInstance.name}</span>
                <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                <Badge variant="secondary" className="text-xs shrink-0">
                  {activeInstance.activeEnvironment}
                </Badge>
              </div>
            ) : (
              <span className="text-muted-foreground">Select instance...</span>
            )}
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0">
        <Command>
          <CommandInput placeholder="Search instances..." />
          <CommandList>
            <CommandEmpty>No instance found.</CommandEmpty>
            {instances.map((instance) => {
              const envs = instance.environments || [];
              return (
              <CommandGroup key={instance.id} heading={instance.name}>
                {envs.map((env) => {
                  const isActiveInstance = instance.id === activeInstanceId;
                  const isActiveEnv = isActiveInstance && env.name === instance.activeEnvironment;
                  
                  return (
                    <CommandItem
                      key={`${instance.id}-${env.name}`}
                      value={`${instance.name}-${env.name}`}
                      onSelect={() => handleSelectEnvironment(instance.id, env.name)}
                      className="flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2">
                        <Check
                          className={cn(
                            "h-4 w-4",
                            isActiveEnv ? "opacity-100" : "opacity-0",
                          )}
                        />
                        <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{env.name}</span>
                      </div>
                      <Badge variant="outline" className="text-xs">
                        {env.type || 'local'}
                      </Badge>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
              );
            })}
            <CommandSeparator />
            <CommandGroup>
              <CommandItem
                onSelect={() => {
                  setOpen(false);
                  window.location.href = "/dashboard/instances/new";
                }}
              >
                <Plus className="mr-2 h-4 w-4" />
                Add Instance
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
