"use client";

import { useMemo, useState, useEffect, useCallback } from "react";
import { 
  Bot, 
  Wrench, 
  Package, 
  Link2, 
  Globe, 
  ArrowRight, 
  Activity,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Zap,
  Database,
  Settings,
  FileCode,
  RefreshCw,
  Brain,
  Terminal,
  Info,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Server,
  X,
  Loader2,
  Play,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useEnvironmentStore } from "@/lib/store";
import { useDeveloperEditionStore } from "@/lib/store/developer-edition-store";
import { getElectronAPI } from "@/types/electron";
import { toast } from "sonner";
import { 
  useCachedAgents, 
  useCachedTools, 
  useCachedToolkits, 
  useCachedConnections,
  useCachedKnowledgeBases,
  useCachedModels,
} from "@/lib/hooks/use-dashboard-data";
import { useLocalServerHealth } from "@/hooks";
import Link from "next/link";

// Stat card with loading state
function StatCard({ 
  title, 
  value, 
  description, 
  icon: Icon, 
  href,
  trend,
  isLoading,
  color = "primary"
}: { 
  title: string; 
  value: number; 
  description: string; 
  icon: React.ElementType;
  href: string;
  trend?: { value: number; label: string };
  isLoading?: boolean;
  color?: "primary" | "blue" | "green" | "orange" | "purple" | "cyan" | "pink";
}) {
  const colorClasses = {
    primary: "bg-primary/10 text-primary",
    blue: "bg-blue-500/10 text-blue-500",
    green: "bg-green-500/10 text-green-500",
    orange: "bg-orange-500/10 text-orange-500",
    purple: "bg-purple-500/10 text-purple-500",
    cyan: "bg-cyan-500/10 text-cyan-500",
    pink: "bg-pink-500/10 text-pink-500",
  };

  return (
    <Link href={href}>
      <Card className="hover:bg-accent/50 transition-all cursor-pointer group hover:shadow-md">
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">
            {title}
          </CardTitle>
          <div className={`p-2 rounded-lg ${colorClasses[color]}`}>
            <Icon className="h-4 w-4" />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <div className="h-8 w-16 bg-muted animate-pulse rounded" />
              <div className="h-4 w-24 bg-muted animate-pulse rounded" />
            </div>
          ) : (
            <>
              <div className="text-3xl font-bold">{value.toLocaleString()}</div>
              <div className="flex items-center justify-between mt-1">
                <p className="text-xs text-muted-foreground">{description}</p>
                {trend && (
                  <Badge variant="secondary" className="text-xs">
                    <TrendingUp className="h-3 w-3 mr-1" />
                    {trend.label}
                  </Badge>
                )}
              </div>
            </>
          )}
          <div className="flex items-center mt-3 text-xs text-muted-foreground group-hover:text-primary transition-colors">
            <span>View all</span>
            <ArrowRight className="h-3 w-3 ml-1 group-hover:translate-x-1 transition-transform" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

// Environment status card - context-aware for local Developer Edition
function EnvironmentStatusCard({ 
  env, 
  isConnected,
  isLocalEnv,
}: { 
  env: { name: string; url: string; type?: string } | undefined;
  isConnected: boolean;
  isLocalEnv: boolean;
}) {
  const { 
    config, 
    serverStatus, 
    isConfigured, 
    setServerStatus, 
    setLastError, 
    lastError 
  } = useDeveloperEditionStore();
  const [startupElapsed, setStartupElapsed] = useState(0);

  // Track elapsed time while starting
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (serverStatus === 'starting') {
      setStartupElapsed(0);
      interval = setInterval(() => {
        setStartupElapsed(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [serverStatus]);

  // Start server from dashboard
  const handleStartServer = async () => {
    const api = getElectronAPI();
    if (!api) {
      toast.error('Server management is only available in the desktop app');
      return;
    }
    
    if (!isConfigured()) {
      toast.error('Please configure credentials in Settings first');
      return;
    }
    
    setServerStatus('starting');
    setLastError(null);
    toast.info('Starting Developer Edition server... This typically takes 2-3 minutes.');
    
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
        toast.success(result.message || 'Developer Edition server started');
      } else {
        setServerStatus('error');
        setLastError(result.error || 'Failed to start server');
        toast.error(result.error || 'Failed to start server');
      }
    } catch (err) {
      setServerStatus('error');
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setLastError(msg);
      toast.error(`Failed to start server: ${msg}`);
    }
  };

  // No environment selected
  if (!env) {
    return (
      <Card className="border-dashed border-2">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-full bg-muted">
              <Globe className="h-6 w-6 text-muted-foreground" />
            </div>
            <div>
              <CardTitle className="text-lg">No Environment Selected</CardTitle>
              <CardDescription>
                Connect to an Orchestrate environment to get started
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Link href="/dashboard/environments">
            <Button className="w-full">
              <Globe className="mr-2 h-4 w-4" />
              Setup Environment
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  // Connected state (both local and remote)
  if (isConnected) {
    return (
      <Card className="border-green-500/50 bg-green-500/5">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-full bg-green-500/10">
                <CheckCircle2 className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  {env.name}
                  <Badge variant="default" className="ml-2">
                    Connected
                  </Badge>
                </CardTitle>
                <CardDescription className="font-mono text-xs truncate max-w-[300px]">
                  {env.url}
                </CardDescription>
              </div>
            </div>
            <Link href="/dashboard/environments">
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4 mr-2" />
                Manage
              </Button>
            </Link>
          </div>
        </CardHeader>
      </Card>
    );
  }

  // === LOCAL ENVIRONMENT STATES ===
  if (isLocalEnv) {
    const configured = isConfigured();

    // Not configured → guide user to Settings
    if (!configured) {
      return (
        <Card className="border-amber-500/50 bg-amber-500/5">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-full bg-amber-500/10">
                <Settings className="h-6 w-6 text-amber-500" />
              </div>
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  {env.name}
                  <Badge variant="secondary">Not Configured</Badge>
                </CardTitle>
                <CardDescription>
                  Set up your Developer Edition credentials to connect
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              You need to configure your IBM watsonx Orchestrate credentials (Instance URL, API Key, and Entitlement Key) before starting the local server.
            </p>
            <Link href="/dashboard/settings">
              <Button className="w-full">
                <Settings className="mr-2 h-4 w-4" />
                Configure Developer Edition
              </Button>
            </Link>
          </CardContent>
        </Card>
      );
    }

    // Starting → progress indicator
    if (serverStatus === 'starting') {
      return (
        <Card className="border-blue-500/50 bg-blue-500/5">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-full bg-blue-500/10">
                <Loader2 className="h-6 w-6 text-blue-500 animate-spin" />
              </div>
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  {env.name}
                  <Badge variant="secondary" className="gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Starting
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Developer Edition server is starting up...
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Elapsed time</span>
                <span className="font-mono">
                  {Math.floor(startupElapsed / 60)}:{(startupElapsed % 60).toString().padStart(2, '0')}
                </span>
              </div>
              <Progress value={Math.min((startupElapsed / 180) * 100, 95)} className="h-2" />
              <p className="text-xs text-muted-foreground">
                This typically takes 2-3 minutes. Starting Docker containers and running migrations...
                {startupElapsed > 60 && " Almost there..."}
              </p>
            </div>
          </CardContent>
        </Card>
      );
    }

    // Error → show error with retry
    if (serverStatus === 'error') {
      return (
        <Card className="border-red-500/50 bg-red-500/5">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-full bg-red-500/10">
                <XCircle className="h-6 w-6 text-red-500" />
              </div>
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  {env.name}
                  <Badge variant="destructive">Error</Badge>
                </CardTitle>
                <CardDescription className="text-red-600 dark:text-red-400">
                  {lastError || 'Failed to start server'}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex gap-2">
            <Button onClick={handleStartServer} className="flex-1">
              <Play className="mr-2 h-4 w-4" />
              Retry Start Server
            </Button>
            <Link href="/dashboard/settings">
              <Button variant="outline">
                <Settings className="mr-2 h-4 w-4" />
                Settings
              </Button>
            </Link>
          </CardContent>
        </Card>
      );
    }

    // Stopped → offer to start server
    return (
      <Card className="border-orange-500/50 bg-orange-500/5">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-full bg-orange-500/10">
                <Server className="h-6 w-6 text-orange-500" />
              </div>
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  {env.name}
                  <Badge variant="secondary">Server Stopped</Badge>
                </CardTitle>
                <CardDescription>
                  Start the Developer Edition server to connect
                </CardDescription>
              </div>
            </div>
            <Link href="/dashboard/settings">
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <Button onClick={handleStartServer} className="w-full">
            <Play className="mr-2 h-4 w-4" />
            Start Server
          </Button>
        </CardContent>
      </Card>
    );
  }

  // === REMOTE ENVIRONMENT - NOT CONNECTED ===
  return (
    <Card className="border-orange-500/50 bg-orange-500/5">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-full bg-orange-500/10">
              <AlertCircle className="h-6 w-6 text-orange-500" />
            </div>
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                {env.name}
                <Badge variant="secondary">Disconnected</Badge>
              </CardTitle>
              <CardDescription className="font-mono text-xs truncate max-w-[300px]">
                {env.url}
              </CardDescription>
            </div>
          </div>
          <Link href="/dashboard/environments">
            <Button variant="outline" size="sm">
              <Settings className="h-4 w-4 mr-2" />
              Manage
            </Button>
          </Link>
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-3">
          Configure your API key to connect and fetch data from this environment.
        </p>
        <Link href="/dashboard/environments">
          <Button size="sm">Configure API Key</Button>
        </Link>
      </CardContent>
    </Card>
  );
}

// Local Environment Guide Card
function LocalEnvironmentGuide() {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Card className="border-blue-500/30 bg-blue-500/5">
      <CardContent className="py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-500/10">
              <Server className="h-4 w-4 text-blue-500" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-sm">Local Developer Edition</span>
              <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 border-blue-500/20">
                Development
              </Badge>
              <span className="text-muted-foreground text-sm hidden sm:inline">—</span>
              <span className="text-muted-foreground text-sm hidden sm:inline">
                Resources appear as you create them via CLI
              </span>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs gap-1"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">CLI Guide</span>
            {isExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>

        {isExpanded && (
          <div className="mt-4 space-y-4 pt-3 border-t">
            {/* Prerequisites */}
            <div>
              <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-green-500" />
                Prerequisites
              </h4>
              <ul className="text-sm text-muted-foreground space-y-1 ml-6">
                <li>• IBM watsonx Orchestrate ADK installed (<code className="px-1 py-0.5 bg-muted rounded text-xs">pipx install ibm-watsonx-orchestrate</code>)</li>
                <li>• Environment file (.env) with WO_ENTITLEMENT_KEY configured</li>
                <li>• Docker/Lima running (automatically managed by ADK)</li>
              </ul>
            </div>

            {/* Server Commands */}
            <div>
              <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                <Terminal className="h-4 w-4 text-blue-500" />
                Server Management
              </h4>
              <div className="space-y-2">
                <div className="p-2 bg-muted rounded-md">
                  <code className="text-xs text-muted-foreground block">
                    # Start the local server
                  </code>
                  <code className="text-xs font-mono">
                    orchestrate server start -e /path/to/.env
                  </code>
                </div>
                <div className="p-2 bg-muted rounded-md">
                  <code className="text-xs text-muted-foreground block">
                    # Check server status
                  </code>
                  <code className="text-xs font-mono">
                    orchestrate server logs
                  </code>
                </div>
                <div className="p-2 bg-muted rounded-md">
                  <code className="text-xs text-muted-foreground block">
                    # Stop the server
                  </code>
                  <code className="text-xs font-mono">
                    orchestrate server stop
                  </code>
                </div>
              </div>
            </div>

            {/* Creating Resources */}
            <div>
              <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                <Zap className="h-4 w-4 text-amber-500" />
                Creating Resources
              </h4>
              <div className="space-y-2">
                <div className="p-2 bg-muted rounded-md">
                  <code className="text-xs text-muted-foreground block">
                    # Deploy an agent
                  </code>
                  <code className="text-xs font-mono">
                    orchestrate agents add -f agent.yaml
                  </code>
                </div>
                <div className="p-2 bg-muted rounded-md">
                  <code className="text-xs text-muted-foreground block">
                    # Add a toolkit (MCP server)
                  </code>
                  <code className="text-xs font-mono">
                    orchestrate toolkits add --kind mcp --name my_toolkit ...
                  </code>
                </div>
                <div className="p-2 bg-muted rounded-md">
                  <code className="text-xs text-muted-foreground block">
                    # Configure connections
                  </code>
                  <code className="text-xs font-mono">
                    orchestrate connections add -a my_connection
                  </code>
                </div>
              </div>
            </div>

            {/* Links */}
            <div className="flex flex-wrap gap-2 pt-2">
              <a 
                href="https://developer.watson-orchestrate.ibm.com/developer_edition/wxOde_overview" 
                target="_blank" 
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm" className="text-xs">
                  <BookOpen className="h-3 w-3 mr-1" />
                  Documentation
                  <ExternalLink className="h-3 w-3 ml-1" />
                </Button>
              </a>
              <a 
                href="http://localhost:4321/docs" 
                target="_blank" 
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm" className="text-xs">
                  <FileCode className="h-3 w-3 mr-1" />
                  Local API Docs
                  <ExternalLink className="h-3 w-3 ml-1" />
                </Button>
              </a>
              <a 
                href="http://localhost:3000/chat-lite" 
                target="_blank" 
                rel="noopener noreferrer"
              >
                <Button variant="outline" size="sm" className="text-xs">
                  <Bot className="h-3 w-3 mr-1" />
                  Local Chat UI
                  <ExternalLink className="h-3 w-3 ml-1" />
                </Button>
              </a>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Quick action card with color support
function QuickActionCard({ 
  title, 
  description, 
  icon: Icon, 
  href,
  badge,
  color = "primary"
}: { 
  title: string; 
  description: string; 
  icon: React.ElementType; 
  href: string;
  badge?: string;
  color?: "primary" | "blue" | "green" | "orange" | "purple" | "cyan" | "pink" | "indigo" | "amber";
}) {
  const colorClasses = {
    primary: {
      bg: "bg-primary/10 group-hover:bg-primary/20",
      icon: "text-primary",
      hover: "group-hover:text-primary",
      border: "hover:border-primary/50",
      badge: "bg-primary/10 text-primary border-primary/20",
    },
    blue: {
      bg: "bg-blue-500/10 group-hover:bg-blue-500/20",
      icon: "text-blue-500",
      hover: "group-hover:text-blue-500",
      border: "hover:border-blue-500/50",
      badge: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    },
    green: {
      bg: "bg-green-500/10 group-hover:bg-green-500/20",
      icon: "text-green-500",
      hover: "group-hover:text-green-500",
      border: "hover:border-green-500/50",
      badge: "bg-green-500/10 text-green-600 border-green-500/20",
    },
    orange: {
      bg: "bg-orange-500/10 group-hover:bg-orange-500/20",
      icon: "text-orange-500",
      hover: "group-hover:text-orange-500",
      border: "hover:border-orange-500/50",
      badge: "bg-orange-500/10 text-orange-600 border-orange-500/20",
    },
    purple: {
      bg: "bg-purple-500/10 group-hover:bg-purple-500/20",
      icon: "text-purple-500",
      hover: "group-hover:text-purple-500",
      border: "hover:border-purple-500/50",
      badge: "bg-purple-500/10 text-purple-600 border-purple-500/20",
    },
    cyan: {
      bg: "bg-cyan-500/10 group-hover:bg-cyan-500/20",
      icon: "text-cyan-500",
      hover: "group-hover:text-cyan-500",
      border: "hover:border-cyan-500/50",
      badge: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20",
    },
    pink: {
      bg: "bg-pink-500/10 group-hover:bg-pink-500/20",
      icon: "text-pink-500",
      hover: "group-hover:text-pink-500",
      border: "hover:border-pink-500/50",
      badge: "bg-pink-500/10 text-pink-600 border-pink-500/20",
    },
    indigo: {
      bg: "bg-indigo-500/10 group-hover:bg-indigo-500/20",
      icon: "text-indigo-500",
      hover: "group-hover:text-indigo-500",
      border: "hover:border-indigo-500/50",
      badge: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
    },
    amber: {
      bg: "bg-amber-500/10 group-hover:bg-amber-500/20",
      icon: "text-amber-500",
      hover: "group-hover:text-amber-500",
      border: "hover:border-amber-500/50",
      badge: "bg-amber-500/10 text-amber-600 border-amber-500/20",
    },
  };

  const colors = colorClasses[color];

  return (
    <Link href={href}>
      <Card className={`hover:bg-accent/50 transition-all cursor-pointer group h-full hover:shadow-md ${colors.border}`}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className={`p-2.5 rounded-lg ${colors.bg} transition-colors`}>
              <Icon className={`h-5 w-5 ${colors.icon}`} />
            </div>
            {badge && (
              <Badge variant="outline" className={`text-xs ${colors.badge}`}>
                {badge}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <h3 className={`font-semibold mb-1 ${colors.hover} transition-colors`}>
            {title}
          </h3>
          <p className="text-sm text-muted-foreground">{description}</p>
        </CardContent>
      </Card>
    </Link>
  );
}

// Resource breakdown chart
function ResourceBreakdown({ 
  agents, 
  tools, 
  toolkits, 
  connections,
  knowledgeBases,
  models,
  isLoading 
}: { 
  agents: number;
  tools: number;
  toolkits: number;
  connections: number;
  knowledgeBases: number;
  models: number;
  isLoading: boolean;
}) {
  const total = agents + tools + toolkits + connections + knowledgeBases + models;
  
  const resources = [
    { name: "Agents", count: agents, color: "bg-blue-500", percent: total ? (agents / total) * 100 : 0 },
    { name: "Tools", count: tools, color: "bg-green-500", percent: total ? (tools / total) * 100 : 0 },
    { name: "Toolkits", count: toolkits, color: "bg-purple-500", percent: total ? (toolkits / total) * 100 : 0 },
    { name: "Connections", count: connections, color: "bg-orange-500", percent: total ? (connections / total) * 100 : 0 },
    { name: "Knowledge Bases", count: knowledgeBases, color: "bg-cyan-500", percent: total ? (knowledgeBases / total) * 100 : 0 },
    { name: "Models", count: models, color: "bg-pink-500", percent: total ? (models / total) * 100 : 0 },
  ];

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resource Distribution</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="space-y-2">
              <div className="flex justify-between">
                <div className="h-4 w-24 bg-muted animate-pulse rounded" />
                <div className="h-4 w-12 bg-muted animate-pulse rounded" />
              </div>
              <div className="h-2 w-full bg-muted animate-pulse rounded" />
            </div>
          ))}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-base">Resource Distribution</CardTitle>
          <Badge variant="outline">{total.toLocaleString()} total</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {resources.map((resource) => (
          <div key={resource.name} className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">{resource.name}</span>
              <span className="font-medium">{resource.count.toLocaleString()}</span>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full ${resource.color} transition-all duration-500`}
                style={{ width: `${resource.percent}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const [currentTime, setCurrentTime] = useState<string>("");
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  // Set time client-side only to avoid hydration mismatch
  useEffect(() => {
    setCurrentTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    const interval = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 60000); // Update every minute
    return () => clearInterval(interval);
  }, []);

  // Use cached data hooks
  const { data: agents, isLoading: agentsLoading } = useCachedAgents();
  const { data: tools, isLoading: toolsLoading } = useCachedTools();
  const { data: toolkits, isLoading: toolkitsLoading } = useCachedToolkits();
  const { data: connections, isLoading: connectionsLoading } = useCachedConnections();
  const { data: knowledgeBases, isLoading: knowledgeBasesLoading } = useCachedKnowledgeBases();
  const { data: models, isLoading: modelsLoading } = useCachedModels();

  // Check if connected - local environments need server running, remote need API key
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  
  // For local environments, use actual server health check
  const { isConnected: localServerConnected, isChecking: isCheckingLocalServer } = useLocalServerHealth(
    isLocalEnv ? 10000 : 0 // Poll every 10 seconds for local env
  );
  const { serverStatus } = useDeveloperEditionStore();
  
  // Determine actual connection status
  const hasAuth = isLocalEnv || activeEnv?.apiKey;
  const isConnected = isLocalEnv 
    ? localServerConnected // For local, use actual server health
    : (activeEnv?.isConnected && hasAuth); // For remote, use stored status
  const isAnyLoading = agentsLoading || toolsLoading || toolkitsLoading || connectionsLoading || knowledgeBasesLoading || modelsLoading;

  // Stats
  const agentCount = Array.isArray(agents) ? agents.length : 0;
  const toolCount = Array.isArray(tools) ? tools.length : 0;
  const toolkitCount = Array.isArray(toolkits) ? toolkits.length : 0;
  const connectionCount = Array.isArray(connections) ? connections.length : 0;
  const knowledgeBaseCount = Array.isArray(knowledgeBases) ? knowledgeBases.length : 0;
  const modelCount = Array.isArray(models) ? models.length : 0;

  // Quick actions with individual colors
  const quickActions = [
    {
      title: "Import from Repository",
      description: "Import agents, tools, and toolkits from local or remote repositories",
      href: "/dashboard/import",
      icon: FileCode,
      badge: "Popular",
      color: "indigo" as const,
    },
    {
      title: "Manage Agents",
      description: "Create, configure, and deploy AI agents",
      href: "/dashboard/agents",
      icon: Bot,
      color: "blue" as const,
    },
    {
      title: "Browse Tools",
      description: "Explore available tools and their capabilities",
      href: "/dashboard/tools",
      icon: Wrench,
      color: "green" as const,
    },
    {
      title: "Knowledge Bases",
      description: "Manage knowledge bases for RAG-enabled agents",
      href: "/dashboard/knowledge-bases",
      icon: Database,
      color: "cyan" as const,
    },
    {
      title: "Connections",
      description: "Configure API connections and credentials",
      href: "/dashboard/connections",
      icon: Link2,
      color: "orange" as const,
    },
    {
      title: "Environments",
      description: "Manage Orchestrate environments and API keys",
      href: "/dashboard/environments",
      icon: Globe,
      color: "purple" as const,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Manage your IBM watsonx Orchestrate resources
          </p>
        </div>
        {isConnected && (
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1">
              <Activity className="h-3 w-3" />
              {isAnyLoading ? "Syncing..." : "Synced"}
            </Badge>
            <Badge variant="outline" className="gap-1">
              <Clock className="h-3 w-3" />
              {currentTime || "--:--"}
            </Badge>
          </div>
        )}
      </div>

      {/* Environment Status */}
      <EnvironmentStatusCard env={activeEnv} isConnected={!!isConnected} isLocalEnv={!!isLocalEnv} />

      {/* Local Environment Guide - only show when connected to local env */}
      {isConnected && isLocalEnv && (
        <LocalEnvironmentGuide />
      )}

      {/* Stats Grid */}
      {isConnected && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            title="Agents"
            value={agentCount}
            description="AI assistants"
            icon={Bot}
            href="/dashboard/agents"
            isLoading={agentsLoading}
            color="blue"
          />
          <StatCard
            title="Tools"
            value={toolCount}
            description="Available capabilities"
            icon={Wrench}
            href="/dashboard/tools"
            isLoading={toolsLoading}
            color="green"
          />
          <StatCard
            title="Toolkits"
            value={toolkitCount}
            description="Tool collections"
            icon={Package}
            href="/dashboard/toolkits"
            isLoading={toolkitsLoading}
            color="purple"
          />
          <StatCard
            title="Connections"
            value={connectionCount}
            description="API integrations"
            icon={Link2}
            href="/dashboard/connections"
            isLoading={connectionsLoading}
            color="orange"
          />
          <StatCard
            title="Knowledge Bases"
            value={knowledgeBaseCount}
            description="RAG data sources"
            icon={Database}
            href="/dashboard/knowledge-bases"
            isLoading={knowledgeBasesLoading}
            color="cyan"
          />
          <StatCard
            title="Models"
            value={modelCount}
            description="AI models"
            icon={Brain}
            href="/dashboard/models"
            isLoading={modelsLoading}
            color="pink"
          />
        </div>
      )}

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Quick Actions - Takes 2 columns */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Quick Actions</h2>
            <Badge variant="secondary" className="gap-1">
              <Zap className="h-3 w-3" />
              Get started
            </Badge>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((action) => (
              <QuickActionCard key={action.href} {...action} />
            ))}
          </div>
        </div>

        {/* Resource Distribution - Takes 1 column */}
        {isConnected && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Overview</h2>
            <ResourceBreakdown
              agents={agentCount}
              tools={toolCount}
              toolkits={toolkitCount}
              connections={connectionCount}
              knowledgeBases={knowledgeBaseCount}
              models={modelCount}
              isLoading={isAnyLoading}
            />
          </div>
        )}
      </div>

      {/* CLI Reference */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10">
            <BookOpen className="h-5 w-5 text-amber-500" />
          </div>
          <h2 className="text-xl font-semibold">CLI Quick Reference</h2>
        </div>
        <Card className="border-amber-500/20">
          <CardContent className="pt-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2 group">
                <div className="flex items-center gap-2">
                  <Bot className="h-4 w-4 text-blue-500" />
                  <p className="text-xs font-medium text-muted-foreground">List all agents</p>
                </div>
                <code className="block text-sm bg-blue-500/5 border border-blue-500/20 px-3 py-2 rounded-md font-mono text-blue-600 dark:text-blue-400 hover:bg-blue-500/10 transition-colors cursor-pointer">
                  orchestrate agents list
                </code>
              </div>
              <div className="space-y-2 group">
                <div className="flex items-center gap-2">
                  <Wrench className="h-4 w-4 text-green-500" />
                  <p className="text-xs font-medium text-muted-foreground">List all tools</p>
                </div>
                <code className="block text-sm bg-green-500/5 border border-green-500/20 px-3 py-2 rounded-md font-mono text-green-600 dark:text-green-400 hover:bg-green-500/10 transition-colors cursor-pointer">
                  orchestrate tools list
                </code>
              </div>
              <div className="space-y-2 group">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-purple-500" />
                  <p className="text-xs font-medium text-muted-foreground">List toolkits</p>
                </div>
                <code className="block text-sm bg-purple-500/5 border border-purple-500/20 px-3 py-2 rounded-md font-mono text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 transition-colors cursor-pointer">
                  orchestrate toolkits list
                </code>
              </div>
              <div className="space-y-2 group">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-orange-500" />
                  <p className="text-xs font-medium text-muted-foreground">List connections</p>
                </div>
                <code className="block text-sm bg-orange-500/5 border border-orange-500/20 px-3 py-2 rounded-md font-mono text-orange-600 dark:text-orange-400 hover:bg-orange-500/10 transition-colors cursor-pointer">
                  orchestrate connections list
                </code>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
