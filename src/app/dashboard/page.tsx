"use client";

import { useMemo } from "react";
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
import { 
  useCachedAgents, 
  useCachedTools, 
  useCachedToolkits, 
  useCachedConnections,
} from "@/lib/hooks/use-dashboard-data";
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
  color?: "primary" | "blue" | "green" | "orange" | "purple";
}) {
  const colorClasses = {
    primary: "bg-primary/10 text-primary",
    blue: "bg-blue-500/10 text-blue-500",
    green: "bg-green-500/10 text-green-500",
    orange: "bg-orange-500/10 text-orange-500",
    purple: "bg-purple-500/10 text-purple-500",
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

// Environment status card
function EnvironmentStatusCard({ 
  env, 
  isConnected 
}: { 
  env: { name: string; url: string; type?: string } | undefined;
  isConnected: boolean;
}) {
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

  return (
    <Card className={isConnected ? "border-green-500/50 bg-green-500/5" : "border-orange-500/50 bg-orange-500/5"}>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-3 rounded-full ${isConnected ? "bg-green-500/10" : "bg-orange-500/10"}`}>
              {isConnected ? (
                <CheckCircle2 className="h-6 w-6 text-green-500" />
              ) : (
                <AlertCircle className="h-6 w-6 text-orange-500" />
              )}
            </div>
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                {env.name}
                <Badge variant={isConnected ? "default" : "secondary"} className="ml-2">
                  {isConnected ? "Connected" : "Disconnected"}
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
      {!isConnected && (
        <CardContent>
          <p className="text-sm text-muted-foreground mb-3">
            Configure your API key to connect and fetch data from this environment.
          </p>
          <Link href="/dashboard/environments">
            <Button size="sm">
              Configure API Key
            </Button>
          </Link>
        </CardContent>
      )}
    </Card>
  );
}

// Quick action card
function QuickActionCard({ 
  title, 
  description, 
  icon: Icon, 
  href,
  badge
}: { 
  title: string; 
  description: string; 
  icon: React.ElementType; 
  href: string;
  badge?: string;
}) {
  return (
    <Link href={href}>
      <Card className="hover:bg-accent/50 transition-all cursor-pointer group h-full hover:shadow-md hover:border-primary/50">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
              <Icon className="h-5 w-5 text-primary" />
            </div>
            {badge && (
              <Badge variant="secondary" className="text-xs">
                {badge}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <h3 className="font-semibold mb-1 group-hover:text-primary transition-colors">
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
  isLoading 
}: { 
  agents: number;
  tools: number;
  toolkits: number;
  connections: number;
  isLoading: boolean;
}) {
  const total = agents + tools + toolkits + connections;
  
  const resources = [
    { name: "Agents", count: agents, color: "bg-blue-500", percent: total ? (agents / total) * 100 : 0 },
    { name: "Tools", count: tools, color: "bg-green-500", percent: total ? (tools / total) * 100 : 0 },
    { name: "Toolkits", count: toolkits, color: "bg-purple-500", percent: total ? (toolkits / total) * 100 : 0 },
    { name: "Connections", count: connections, color: "bg-orange-500", percent: total ? (connections / total) * 100 : 0 },
  ];

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resource Distribution</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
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
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  // Use cached data hooks
  const { data: agents, isLoading: agentsLoading } = useCachedAgents();
  const { data: tools, isLoading: toolsLoading } = useCachedTools();
  const { data: toolkits, isLoading: toolkitsLoading } = useCachedToolkits();
  const { data: connections, isLoading: connectionsLoading } = useCachedConnections();

  const isConnected = activeEnv?.isConnected && activeEnv?.apiKey;
  const isAnyLoading = agentsLoading || toolsLoading || toolkitsLoading || connectionsLoading;

  // Stats
  const agentCount = Array.isArray(agents) ? agents.length : 0;
  const toolCount = Array.isArray(tools) ? tools.length : 0;
  const toolkitCount = Array.isArray(toolkits) ? toolkits.length : 0;
  const connectionCount = Array.isArray(connections) ? connections.length : 0;

  // Quick actions
  const quickActions = [
    {
      title: "Import from Repository",
      description: "Import agents, tools, and toolkits from local or remote repositories",
      href: "/dashboard/import",
      icon: FileCode,
      badge: "Popular",
    },
    {
      title: "Manage Agents",
      description: "Create, configure, and deploy AI agents",
      href: "/dashboard/agents",
      icon: Bot,
    },
    {
      title: "Browse Tools",
      description: "Explore available tools and their capabilities",
      href: "/dashboard/tools",
      icon: Wrench,
    },
    {
      title: "Knowledge Bases",
      description: "Manage knowledge bases for RAG-enabled agents",
      href: "/dashboard/knowledge-bases",
      icon: Database,
    },
    {
      title: "Connections",
      description: "Configure API connections and credentials",
      href: "/dashboard/connections",
      icon: Link2,
    },
    {
      title: "Environments",
      description: "Manage Orchestrate environments and API keys",
      href: "/dashboard/environments",
      icon: Globe,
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
              {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </Badge>
          </div>
        )}
      </div>

      {/* Environment Status */}
      <EnvironmentStatusCard env={activeEnv} isConnected={!!isConnected} />

      {/* Stats Grid */}
      {isConnected && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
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
              isLoading={isAnyLoading}
            />
          </div>
        )}
      </div>

      {/* CLI Reference */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-muted-foreground" />
          <h2 className="text-xl font-semibold">CLI Quick Reference</h2>
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { cmd: "orchestrate agents list", desc: "List all agents" },
                { cmd: "orchestrate tools list", desc: "List all tools" },
                { cmd: "orchestrate toolkits list", desc: "List toolkits" },
                { cmd: "orchestrate connections list", desc: "List connections" },
              ].map((item) => (
                <div key={item.cmd} className="space-y-1.5">
                  <code className="block text-sm bg-muted px-3 py-2 rounded-md font-mono">
                    {item.cmd}
                  </code>
                  <p className="text-xs text-muted-foreground pl-1">{item.desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
