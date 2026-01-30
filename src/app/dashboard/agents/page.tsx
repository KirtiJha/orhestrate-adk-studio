"use client";

import { useState, useMemo } from "react";
import {
  Bot,
  Plus,
  Search,
  MoreHorizontal,
  Trash2,
  Eye,
  RefreshCw,
  Filter,
  Loader2,
  AlertCircle,
  Wrench,
  Users,
  Brain,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Settings2,
  Info,
  Tag,
  Layers,
  FileText,
  Zap,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useEnvironmentStore } from "@/lib/store";
import { useCachedAgents, useCachedTools } from "@/lib/hooks/use-dashboard-data";
import type { Agent, AgentTool, Tool } from "@/types/orchestrate";

// Extended agent type to handle various API response fields
interface ExtendedAgent extends Agent {
  kind?: 'native' | 'external' | 'assistant';
  style?: string;
  llm?: string;
  instructions?: string;
  app_id?: string;
  spec_version?: string;
  grounding?: {
    enabled?: boolean;
    knowledge_bases?: string[];
  };
  environment?: string;
}

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "—";
  
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "—";
  
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return date.toLocaleDateString();
}

function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="h-3 w-3 text-green-500" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {copied ? "Copied!" : label || "Copy"}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function AgentDetailSheet({
  agent,
  open,
  onOpenChange,
  toolsMapById,
  toolsMapByName,
}: {
  agent: ExtendedAgent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toolsMapById: Map<string, Tool>;
  toolsMapByName: Map<string, Tool>;
}) {
  const [instructionsExpanded, setInstructionsExpanded] = useState(false);

  if (!agent) return null;

  const getKindBadge = (kind?: string) => {
    switch (kind) {
      case 'native':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-200">Native</Badge>;
      case 'external':
        return <Badge className="bg-purple-500/10 text-purple-600 border-purple-200">External</Badge>;
      case 'assistant':
        return <Badge className="bg-green-500/10 text-green-600 border-green-200">Assistant</Badge>;
      default:
        return <Badge variant="outline">{kind || 'Native'}</Badge>;
    }
  };

  const getStatusBadge = (status?: string, environment?: string) => {
    const effectiveStatus = status || environment;
    
    switch (effectiveStatus) {
      case "live":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Live
          </Badge>
        );
      case "draft":
        return (
          <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Draft
          </Badge>
        );
      case "disabled":
        return (
          <Badge variant="outline" className="text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-gray-400 mr-1.5" />
            Disabled
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-1.5" />
            Draft
          </Badge>
        );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col p-6">
        <SheetHeader className="pb-4">
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-lg bg-primary/10">
              <Bot className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-xl truncate">
                {agent.displayName || agent.name}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 mt-1">
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                  {agent.name}
                </code>
                <CopyButton text={agent.name} label="Copy name" />
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 -mx-6 px-6 mt-2">
          <div className="space-y-6 pb-8">
            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Tag className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Kind</span>
                </div>
                {getKindBadge(agent.kind)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Zap className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Status</span>
                </div>
                {getStatusBadge(agent.status, agent.environment)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Layers className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Version</span>
                </div>
                <Badge variant="outline">
                  v{agent.versionLabel || agent.version || 1}
                </Badge>
              </div>
            </div>

            {/* Description */}
            {agent.description && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Description
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {agent.description}
                </p>
              </div>
            )}

            <Separator />

            {/* LLM Configuration */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Brain className="h-4 w-4" />
                LLM Configuration
              </h4>
              <div className="grid gap-2">
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="text-sm text-muted-foreground">Model</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-xs">
                      {agent.llm || agent.llmConfig?.model || 'llama-3-3-70b-instruct'}
                    </Badge>
                    <CopyButton text={agent.llm || agent.llmConfig?.model || 'llama-3-3-70b-instruct'} />
                  </div>
                </div>
                {agent.style && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-sm text-muted-foreground">Style</span>
                    <Badge variant="outline" className="capitalize">
                      {agent.style}
                    </Badge>
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* Tools */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Wrench className="h-4 w-4" />
                Tools
                <Badge variant="secondary" className="ml-auto">
                  {agent.tools?.length || 0}
                </Badge>
              </h4>
              {agent.tools && agent.tools.length > 0 ? (
                <div className="space-y-2">
                  {agent.tools.map((tool: AgentTool | string | Record<string, unknown>, index: number) => {
                    // Handle various API response formats
                    let toolName: string = "";
                    let toolVersion: number | undefined;
                    let toolKey: string | number;
                    let toolId: string | undefined;
                    
                    if (typeof tool === 'string') {
                      toolId = tool;
                      toolKey = tool;
                    } else {
                      const t = tool as Record<string, unknown>;
                      toolId = (t.toolId || t.id || t.toolVersionId) as string | undefined;
                      toolKey = toolId || index;
                      
                      // Check if the tool object itself has name info
                      const embeddedName = (t.displayName || t.name || t.toolName) as string | undefined;
                      if (embeddedName) {
                        toolName = embeddedName;
                        toolVersion = (t.versionLabel || t.version) as number | undefined;
                      }
                    }
                    
                    // If we don't have a name yet, try to look up by ID
                    if (!toolName && toolId) {
                      // Try lookup by ID
                      let lookedUpTool = toolsMapById.get(toolId);
                      
                      // If not found, maybe toolId is actually the tool name
                      if (!lookedUpTool) {
                        lookedUpTool = toolsMapByName.get(toolId.toLowerCase());
                      }
                      
                      if (lookedUpTool) {
                        toolName = lookedUpTool.displayName || lookedUpTool.name;
                        toolVersion = lookedUpTool.versionLabel || lookedUpTool.version;
                      }
                    }
                    
                    // Final fallback - show a friendly label
                    if (!toolName) {
                      toolName = `Tool ${index + 1}`;
                    }
                    
                    return (
                      <div
                        key={toolKey}
                        className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Wrench className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm font-medium truncate">
                            {toolName}
                          </span>
                        </div>
                        {toolVersion && (
                          <Badge variant="outline" className="text-xs flex-shrink-0">
                            v{toolVersion}
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No tools configured
                </p>
              )}
            </div>

            {/* Collaborators */}
            {agent.collaborators && agent.collaborators.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Collaborators
                    <Badge variant="secondary" className="ml-auto">
                      {agent.collaborators.length}
                    </Badge>
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {agent.collaborators.map((collab, index) => (
                      <Badge key={index} variant="outline" className="font-normal">
                        <Bot className="h-3 w-3 mr-1.5" />
                        {collab}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Grounding */}
            {agent.grounding?.enabled && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    Grounding
                    <Badge className="bg-green-500/10 text-green-600 border-green-200 ml-auto">
                      Enabled
                    </Badge>
                  </h4>
                </div>
              </>
            )}

            {/* Instructions */}
            {agent.instructions && (
              <>
                <Separator />
                <Collapsible open={instructionsExpanded} onOpenChange={setInstructionsExpanded}>
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-between p-0 h-auto hover:bg-transparent"
                    >
                      <h4 className="text-sm font-semibold flex items-center gap-2">
                        <Settings2 className="h-4 w-4" />
                        Instructions
                      </h4>
                      {instructionsExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-3">
                    <div className="relative">
                      <pre className="text-xs bg-muted/50 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap max-h-[200px] overflow-y-auto">
                        {agent.instructions}
                      </pre>
                      <div className="absolute top-2 right-2">
                        <CopyButton text={agent.instructions} label="Copy instructions" />
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </>
            )}

            <Separator />

            {/* Metadata */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Info className="h-4 w-4" />
                Metadata
              </h4>
              <div className="grid gap-2 text-sm">
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="text-muted-foreground">ID</span>
                  <div className="flex items-center gap-1">
                    <code className="text-xs font-mono">{agent.id.slice(0, 12)}...</code>
                    <CopyButton text={agent.id} label="Copy ID" />
                  </div>
                </div>
                {agent.createdOn && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created</span>
                    <span className="text-xs">
                      {new Date(agent.createdOn).toLocaleString()}
                    </span>
                  </div>
                )}
                {agent.updatedAt && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="text-xs">
                      {new Date(agent.updatedAt).toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

export default function AgentsPage() {
  // Use reactive selectors instead of getActiveEnvironment() snapshot
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [selectedAgent, setSelectedAgent] = useState<ExtendedAgent | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Use cached agents data from dashboard store
  const {
    data: agents,
    isLoading,
    error,
    refetch,
  } = useCachedAgents();

  // Use cached tools data to create a lookup map for tool names
  const { data: tools } = useCachedTools();
  
  // Create maps for tool lookup by various IDs
  const toolsMapById = new Map<string, Tool>();
  const toolsMapByName = new Map<string, Tool>();
  if (tools) {
    tools.forEach((tool: Tool) => {
      toolsMapById.set(tool.id, tool);
      // Also map by name for fallback lookup
      if (tool.name) {
        toolsMapByName.set(tool.name.toLowerCase(), tool);
      }
    });
  }

  // Filter agents
  const filteredAgents = ((agents || []) as ExtendedAgent[]).filter((agent) => {
    const matchesSearch =
      !searchQuery ||
      agent.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      agent.description?.toLowerCase().includes(searchQuery.toLowerCase());

    const effectiveStatus = agent.status || 'draft';
    const matchesStatus =
      statusFilter === "all" || effectiveStatus === statusFilter;

    const effectiveKind = agent.kind || 'native';
    const matchesKind =
      kindFilter === "all" || effectiveKind === kindFilter;

    return matchesSearch && matchesStatus && matchesKind;
  });

  // Helper to get kind badge in table
  const getKindBadgeCompact = (kind?: string) => {
    switch (kind) {
      case 'native':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-200 text-xs">Native</Badge>;
      case 'external':
        return <Badge className="bg-purple-500/10 text-purple-600 border-purple-200 text-xs">External</Badge>;
      case 'assistant':
        return <Badge className="bg-green-500/10 text-green-600 border-green-200 text-xs">Assistant</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">Native</Badge>;
    }
  };

  const getStatusBadge = (agent: ExtendedAgent) => {
    const status = agent.status;
    
    switch (status) {
      case "live":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Live
          </Badge>
        );
      case "draft":
        return (
          <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Draft
          </Badge>
        );
      case "disabled":
        return (
          <Badge variant="outline" className="text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-gray-400 mr-1.5" />
            Disabled
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-1.5" />
            Draft
          </Badge>
        );
    }
  };

  const handleViewDetails = (agent: ExtendedAgent) => {
    setSelectedAgent(agent);
    setDetailsOpen(true);
  };

  if (!activeEnv?.apiKey) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agents</h1>
          <p className="text-muted-foreground mt-2">
            View and manage your AI agents
          </p>
        </div>
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Bot className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No API Key Set</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please set an API key for your environment to view your agents.
            </p>
            <Button asChild>
              <a href="/dashboard/environments">Manage Environments</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agents</h1>
          <p className="text-muted-foreground mt-2">
            View and manage AI agents in {activeEnv.name}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => refetch()}
            disabled={isLoading}
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
            />
          </Button>
          <Button asChild>
            <a href="/dashboard/repositories">
              <Plus className="mr-2 h-4 w-4" />
              Import Agent
            </a>
          </Button>
        </div>
      </div>

      {/* CLI Reference - Collapsible */}
      <Collapsible>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="pb-3 cursor-pointer hover:bg-muted/50 transition-colors">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium">CLI Commands</CardTitle>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-2 pt-0">
              <code className="text-sm bg-muted p-2 rounded block">
                orchestrate agents list
              </code>
              <code className="text-sm bg-muted p-2 rounded block">
                orchestrate agents import -f ./agent.yaml
              </code>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search agents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[130px]">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="live">Live</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="disabled">Disabled</SelectItem>
          </SelectContent>
        </Select>
        <Select value={kindFilter} onValueChange={setKindFilter}>
          <SelectTrigger className="w-[130px]">
            <Tag className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Kind" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Kinds</SelectItem>
            <SelectItem value="native">Native</SelectItem>
            <SelectItem value="external">External</SelectItem>
            <SelectItem value="assistant">Assistant</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Error State */}
      {error && (
        <Card className="border-destructive">
          <CardContent className="flex items-center gap-4 py-4">
            <AlertCircle className="h-5 w-5 text-destructive" />
            <div>
              <p className="font-medium text-destructive">
                Failed to load agents
              </p>
              <p className="text-sm text-muted-foreground">{error.message}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="ml-auto"
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Agents Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Agents</CardTitle>
          <CardDescription>
            {isLoading
              ? "Loading agents..."
              : `${filteredAgents.length} agent${filteredAgents.length !== 1 ? "s" : ""} found`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead>LLM</TableHead>
                  <TableHead>Tools</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAgents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <p className="text-muted-foreground">
                        {agents?.length === 0
                          ? "No agents found in this instance"
                          : "No agents match your filters"}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAgents.map((agent) => (
                    <TableRow
                      key={agent.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(agent)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded-md bg-primary/10">
                            <Bot className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium truncate">
                              {agent.displayName || agent.name}
                            </p>
                            {agent.description && (
                              <p className="text-xs text-muted-foreground truncate max-w-[250px]">
                                {agent.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {getKindBadgeCompact(agent.kind)}
                      </TableCell>
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger>
                              <Badge variant="secondary" className="font-mono text-xs max-w-[120px] truncate">
                                <Brain className="h-3 w-3 mr-1 flex-shrink-0" />
                                {(agent.llm || agent.llmConfig?.model || 'llama-3-3-70b')?.split('-').slice(-3).join('-')}
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              {agent.llm || agent.llmConfig?.model || 'llama-3-3-70b-instruct'}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1.5">
                            <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-sm">
                              {agent.tools?.length || 0}
                            </span>
                          </div>
                          {agent.collaborators && agent.collaborators.length > 0 && (
                            <Badge variant="outline" className="text-xs">
                              <Users className="h-3 w-3 mr-1" />
                              {agent.collaborators.length}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(agent)}</TableCell>
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger className="text-sm text-muted-foreground">
                              {formatRelativeTime(agent.updatedAt || agent.createdOn)}
                            </TooltipTrigger>
                            <TooltipContent>
                              {agent.updatedAt || agent.createdOn
                                ? new Date(agent.updatedAt || agent.createdOn!).toLocaleString()
                                : "Unknown"}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleViewDetails(agent)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => navigator.clipboard.writeText(agent.name)}
                            >
                              <Copy className="mr-2 h-4 w-4" />
                              Copy Name
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600">
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Agent Details Sheet */}
      <AgentDetailSheet
        agent={selectedAgent}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        toolsMapById={toolsMapById}
        toolsMapByName={toolsMapByName}
      />
    </div>
  );
}
