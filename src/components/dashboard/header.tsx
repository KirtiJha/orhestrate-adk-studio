"use client";

import * as React from "react";
import { Moon, Sun, HelpCircle, Wifi, WifiOff, BookOpen, Terminal, Github, ExternalLink, Loader2, Activity } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { useEnvironmentStore } from "@/lib/store";
import { useDeveloperEditionStore } from "@/lib/store/developer-edition-store";
import { useLocalServerHealth } from "@/hooks";
import { EnvironmentSelector } from "./environment-selector";
import { ActivityLogSheet } from "./activity-log";
import { GlobalSearch } from "./global-search";
import { SyncStatus } from "./sync-status";
import { useObservabilityStore } from "@/lib/store/observability-store";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

function ObservabilityHeaderButton() {
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const envName = environments.find(e => e.name === activeEnvironmentName)?.name || 'unknown';
  const errorCount = useObservabilityStore((s) => s.getErrorCount(envName));
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => { setMounted(true); }, []);

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Link href="/dashboard/observability">
            <Button variant="ghost" size="icon" className="relative">
              <Activity className="h-5 w-5" />
              {mounted && errorCount > 0 && (
                <span className={cn(
                  "absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white bg-red-500"
                )}>
                  {errorCount > 99 ? '99+' : errorCount}
                </span>
              )}
            </Button>
          </Link>
        </TooltipTrigger>
        <TooltipContent>Observability</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export function Header() {
  const { theme, setTheme } = useTheme();
  // Use reactive selectors for environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = environments.find((e) => e.name === activeEnvironmentName);

  // Check if local environment
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  
  // For local environments, use actual server health check
  const { isConnected: localServerConnected, isChecking: isCheckingLocalServer } = useLocalServerHealth(
    isLocalEnv ? 10000 : 0 // Poll every 10 seconds for local env
  );
  const { serverStatus } = useDeveloperEditionStore();
  
  // Determine actual connection status
  const isConnected = isLocalEnv 
    ? localServerConnected 
    : activeEnv?.isConnected;

  // Help links
  const helpLinks = [
    {
      label: "ADK Documentation",
      href: "https://developer.watson-orchestrate.ibm.com/public/adk/latest/",
      icon: BookOpen,
      description: "Official ADK documentation",
    },
    {
      label: "CLI Reference",
      href: "https://developer.watson-orchestrate.ibm.com/public/adk/latest/cli/",
      icon: Terminal,
      description: "Command line interface guide",
    },
    {
      label: "GitHub Repository",
      href: "https://github.com/watson-developer-cloud/orchestrate-python-sdk",
      icon: Github,
      description: "Source code and examples",
    },
  ];

  return (
    <header className="sticky top-0 z-50 flex h-16 items-center justify-between border-b bg-background px-6">
      {/* Left side - Environment selector */}
      <div className="flex items-center gap-4">
        <EnvironmentSelector />
        {isCheckingLocalServer && isLocalEnv ? (
          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            <Loader2 className="h-3 w-3 mr-1 animate-spin" />
            Checking...
          </Badge>
        ) : isConnected ? (
          <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-200">
            <Wifi className="h-3 w-3 mr-1" />
            Connected
          </Badge>
        ) : (
          <Badge variant="secondary">
            <WifiOff className="h-3 w-3 mr-1" />
            Not Connected
          </Badge>
        )}
      </div>

      {/* Right side - Actions */}
      <div className="flex items-center gap-2">
        {/* Sync Status */}
        <SyncStatus />

        {/* Global Search */}
        <GlobalSearch />

        {/* Activity Log */}
        <ActivityLogSheet />

        {/* Observability */}
        <ObservabilityHeaderButton />

        {/* Help dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon">
              <HelpCircle className="h-5 w-5" />
              <span className="sr-only">Help</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuLabel>Help & Resources</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {helpLinks.map((link) => (
              <DropdownMenuItem key={link.href} asChild>
                <a
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-3 cursor-pointer"
                >
                  <link.icon className="h-4 w-4 mt-0.5 shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center gap-1">
                      <span className="font-medium">{link.label}</span>
                      <ExternalLink className="h-3 w-3 text-muted-foreground" />
                    </div>
                    <p className="text-xs text-muted-foreground">{link.description}</p>
                  </div>
                </a>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a
                href="https://github.com/watson-developer-cloud/orchestrate-python-sdk/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="cursor-pointer"
              >
                <Github className="mr-2 h-4 w-4" />
                Report an Issue
                <ExternalLink className="ml-auto h-3 w-3 text-muted-foreground" />
              </a>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </div>
    </header>
  );
}
