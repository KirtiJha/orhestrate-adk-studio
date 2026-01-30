"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Plus, Server } from "lucide-react";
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
import { useInstanceStore, useDashboardStore } from "@/lib/store";

export function InstanceSelector() {
  const [open, setOpen] = React.useState(false);
  const { instances, activeInstanceId, setActiveInstance } = useInstanceStore();
  const { invalidateAllCaches } = useDashboardStore();
  const activeInstance = instances.find((i) => i.id === activeInstanceId);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-[250px] justify-between"
        >
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 shrink-0 opacity-50" />
            {activeInstance ? (
              <span className="truncate">{activeInstance.name}</span>
            ) : (
              <span className="text-muted-foreground">Select instance...</span>
            )}
          </div>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[250px] p-0">
        <Command>
          <CommandInput placeholder="Search instances..." />
          <CommandList>
            <CommandEmpty>No instance found.</CommandEmpty>
            <CommandGroup heading="Instances">
              {instances.map((instance) => (
                <CommandItem
                  key={instance.id}
                  value={instance.id}
                  onSelect={() => {
                    if (instance.id !== activeInstanceId) {
                      invalidateAllCaches(); // Clear cached data when switching
                      setActiveInstance(instance.id);
                    }
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      activeInstanceId === instance.id
                        ? "opacity-100"
                        : "opacity-0",
                    )}
                  />
                  <div className="flex flex-col">
                    <span>{instance.name}</span>
                    <span className="text-xs text-muted-foreground capitalize">
                      {instance.environment}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              <CommandItem
                onSelect={() => {
                  setOpen(false);
                  // Navigate to add instance page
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
