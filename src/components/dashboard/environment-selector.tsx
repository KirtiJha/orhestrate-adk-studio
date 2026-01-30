"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Globe, Plus } from "lucide-react";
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

export function EnvironmentSelector() {
  const [open, setOpen] = React.useState(false);
  const { environments, activeEnvironmentName, setActiveEnvironment } = useEnvironmentStore();
  const { invalidateAllCaches } = useDashboardStore();

  const activeEnv = environments.find((e) => e.name === activeEnvironmentName);

  const handleSelect = (envName: string) => {
    // Invalidate caches when switching environments
    if (envName !== activeEnvironmentName) {
      invalidateAllCaches();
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
        >
          <div className="flex items-center gap-2 truncate">
            <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {activeEnv ? activeEnv.name : "Select environment"}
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
                  <Badge variant="outline" className="text-xs">
                    {env.type}
                  </Badge>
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
