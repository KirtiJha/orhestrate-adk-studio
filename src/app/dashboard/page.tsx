"use client";

import { useMemo } from "react";
import { Bot, Wrench, Package, Link2, Globe, ArrowRight } from "lucide-react";
import { StatsCard } from "@/components/dashboard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useEnvironmentStore, useDashboardStore } from "@/lib/store";
import Link from "next/link";

export default function DashboardPage() {
  // Use reactive selectors instead of getActiveEnvironment() snapshot
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  const { stats } = useDashboardStore();

  // Determine if environment is usable (connected with API key)
  const isConnected = activeEnv?.isConnected && activeEnv?.apiKey;

  // Quick actions
  const quickActions = [
    {
      title: "Add Environment",
      description: "Connect to an Orchestrate environment",
      href: "/dashboard/environments",
      icon: Globe,
    },
    {
      title: "Import Toolkit",
      description: "Import components from a repository",
      href: "/dashboard/import",
      icon: Package,
    },
    {
      title: "View Agents",
      description: "Manage your AI agents",
      href: "/dashboard/agents",
      icon: Bot,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-2">
          {activeEnv
            ? `Active environment: ${activeEnv.name}`
            : "Welcome to Orchestrate ADK Dashboard. Select an environment to get started."}
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Agents"
          value={isConnected ? stats.totalAgents : 0}
          description="Total AI agents"
          icon={Bot}
        />
        <StatsCard
          title="Tools"
          value={isConnected ? stats.totalTools : 0}
          description="Available tools"
          icon={Wrench}
        />
        <StatsCard
          title="Toolkits"
          value={isConnected ? stats.totalToolkits : 0}
          description="Imported toolkits"
          icon={Package}
        />
        <StatsCard
          title="Connections"
          value={isConnected ? stats.totalConnections : 0}
          description="Active connections"
          icon={Link2}
        />
      </div>

      {/* Not Connected Warning */}
      {activeEnv && !isConnected && (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              {!activeEnv.apiKey ? "API Key Required" : "Not Connected"}
            </CardTitle>
            <CardDescription>
              {!activeEnv.apiKey 
                ? `Set up an API key for "${activeEnv.name}" to start managing your agents, tools, and toolkits.`
                : `Connect to "${activeEnv.name}" to fetch your agents, tools, and toolkits.`
              }
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/dashboard/environments">
              <Button>
                <Globe className="mr-2 h-4 w-4" />
                Manage Environments
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* No Environment Selected */}
      {!activeEnv && (
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5" />
              No Environment Selected
            </CardTitle>
            <CardDescription>
              Select or add an environment to get started.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/dashboard/environments">
              <Button>
                <Globe className="mr-2 h-4 w-4" />
                Manage Environments
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {quickActions.map((action) => (
            <Link key={action.href} href={action.href}>
              <Card className="hover:bg-accent/50 transition-colors cursor-pointer h-full">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <action.icon className="h-8 w-8 text-primary" />
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <CardTitle className="text-lg">{action.title}</CardTitle>
                  <CardDescription>{action.description}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div>
        <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center text-muted-foreground py-8">
              <p>No recent activity to display.</p>
              <p className="text-sm mt-2">
                Connect to an instance and start managing your components.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* CLI Command Reference */}
      <div>
        <h2 className="text-xl font-semibold mb-4">CLI Command Reference</h2>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Equivalent CLI Commands</CardTitle>
            <CardDescription>
              These are the CLI commands that correspond to dashboard actions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <code className="block text-sm bg-muted p-2 rounded">
                  orchestrate env list
                </code>
                <p className="text-xs text-muted-foreground">
                  List all environments
                </p>
              </div>
              <div className="space-y-2">
                <code className="block text-sm bg-muted p-2 rounded">
                  orchestrate agents list
                </code>
                <p className="text-xs text-muted-foreground">List all agents</p>
              </div>
              <div className="space-y-2">
                <code className="block text-sm bg-muted p-2 rounded">
                  orchestrate toolkits list
                </code>
                <p className="text-xs text-muted-foreground">
                  List all toolkits
                </p>
              </div>
              <div className="space-y-2">
                <code className="block text-sm bg-muted p-2 rounded">
                  orchestrate connections list
                </code>
                <p className="text-xs text-muted-foreground">
                  List all connections
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
