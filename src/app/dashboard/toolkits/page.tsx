"use client";

import { useState, useMemo } from "react";
import {
  Package,
  Plus,
  Search,
  MoreHorizontal,
  Trash2,
  Eye,
  RefreshCw,
  Filter,
  Wrench,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  ChevronRight,
  Info,
  FileCode,
  Settings2,
  Tag,
  Layers,
  Link2,
  Server,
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
import { useCachedToolkits } from "@/lib/hooks/use-dashboard-data";
import type { Toolkit } from "@/types/orchestrate";

// Extended toolkit type for additional fields from API
interface ExtendedToolkit extends Toolkit {
  serverUrl?: string;
  transport?: string;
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

function ToolkitDetailSheet({
  toolkit,
  open,
  onOpenChange,
}: {
  toolkit: ExtendedToolkit | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!toolkit) return null;

  const getKindBadge = (kind?: string) => {
    switch (kind) {
      case "mcp":
        return <Badge className="bg-green-500/10 text-green-600 border-green-200">MCP</Badge>;
      case "openapi":
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-200">OpenAPI</Badge>;
      case "langflow":
        return <Badge className="bg-purple-500/10 text-purple-600 border-purple-200">Langflow</Badge>;
      default:
        return <Badge variant="outline">{kind || "Custom"}</Badge>;
    }
  };

  const getStatusBadge = (status?: string) => {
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
              <Package className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-xl truncate">
                {toolkit.displayName || toolkit.name}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 mt-1">
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                  {toolkit.name}
                </code>
                <CopyButton text={toolkit.name} label="Copy name" />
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
                {getKindBadge(toolkit.kind)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Settings2 className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Status</span>
                </div>
                {getStatusBadge(toolkit.status)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Layers className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Version</span>
                </div>
                <Badge variant="outline">
                  v{toolkit.versionLabel || toolkit.version || 1}
                </Badge>
              </div>
            </div>

            {/* Description */}
            {toolkit.description && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <FileCode className="h-4 w-4" />
                  Description
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {toolkit.description}
                </p>
              </div>
            )}

            <Separator />

            {/* Connection */}
            {toolkit.connectionName && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Link2 className="h-4 w-4" />
                    Connection
                  </h4>
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <div className="flex items-center gap-2">
                      <Link2 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{toolkit.connectionName}</span>
                    </div>
                    {toolkit.connectionId && (
                      <CopyButton text={toolkit.connectionId} label="Copy connection ID" />
                    )}
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* MCP Config */}
            {toolkit.mcpConfig && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Server className="h-4 w-4" />
                    MCP Configuration
                  </h4>
                  <div className="space-y-2">
                    {toolkit.mcpConfig.serverUrl && (
                      <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-sm text-muted-foreground">Server URL</span>
                        <div className="flex items-center gap-2">
                          <code className="text-xs">{toolkit.mcpConfig.serverUrl}</code>
                          <CopyButton text={toolkit.mcpConfig.serverUrl} />
                        </div>
                      </div>
                    )}
                    {toolkit.mcpConfig.transport && (
                      <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-sm text-muted-foreground">Transport</span>
                        <Badge variant="outline">{toolkit.mcpConfig.transport}</Badge>
                      </div>
                    )}
                    <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                      <span className="text-sm text-muted-foreground">Source</span>
                      <Badge variant="outline">{toolkit.mcpConfig.source}</Badge>
                    </div>
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Tools */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Wrench className="h-4 w-4" />
                Tools
                <Badge variant="secondary" className="ml-auto">
                  {toolkit.toolsCount || toolkit.tools?.length || 0}
                </Badge>
              </h4>
              {toolkit.tools && toolkit.tools.length > 0 ? (
                <div className="space-y-2">
                  {toolkit.tools.map((tool, index) => (
                    <div
                      key={tool.id || tool.name || index}
                      className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30"
                    >
                      <div className="flex items-center gap-2">
                        <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="text-sm">{tool.displayName || tool.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  {toolkit.toolsCount || 0} tools available
                </p>
              )}
            </div>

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
                    <code className="text-xs font-mono">{toolkit.id.slice(0, 12)}...</code>
                    <CopyButton text={toolkit.id} label="Copy ID" />
                  </div>
                </div>
                {toolkit.createdOn && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created</span>
                    <span className="text-xs">
                      {new Date(toolkit.createdOn).toLocaleString()}
                    </span>
                  </div>
                )}
                {toolkit.updatedAt && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="text-xs">
                      {new Date(toolkit.updatedAt).toLocaleString()}
                    </span>
                  </div>
                )}
                {toolkit.createdBy && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created By</span>
                    <span className="text-xs">{toolkit.createdBy}</span>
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

export default function ToolkitsPage() {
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
  const [selectedToolkit, setSelectedToolkit] = useState<ExtendedToolkit | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Use cached toolkits data from dashboard store
  const {
    data: toolkits,
    isLoading,
    error,
    refetch,
  } = useCachedToolkits();

  // Filter toolkits based on search and status
  const filteredToolkits = ((toolkits || []) as ExtendedToolkit[]).filter((toolkit) => {
    const matchesSearch =
      !searchQuery ||
      toolkit.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      toolkit.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      toolkit.description?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus =
      statusFilter === "all" || toolkit.status === statusFilter;

    const matchesKind =
      kindFilter === "all" || toolkit.kind === kindFilter;

    return matchesSearch && matchesStatus && matchesKind;
  });

  const getStatusBadge = (status?: string) => {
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
          <Badge variant="secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Draft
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

  const getKindBadge = (kind?: string) => {
    switch (kind) {
      case "mcp":
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20">MCP</Badge>;
      case "openapi":
        return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">OpenAPI</Badge>;
      case "langflow":
        return <Badge className="bg-purple-500/10 text-purple-500 border-purple-500/20">Langflow</Badge>;
      default:
        return <Badge variant="outline">{kind || "Custom"}</Badge>;
    }
  };

  const handleViewDetails = (toolkit: ExtendedToolkit) => {
    setSelectedToolkit(toolkit);
    setDetailsOpen(true);
  };

  if (!activeEnv?.apiKey) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Toolkits</h1>
          <p className="text-muted-foreground mt-2">
            View and manage your tool collections
          </p>
        </div>
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Package className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No API Key Set</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please set an API key for your environment to view your
              toolkits.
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
          <h1 className="text-3xl font-bold tracking-tight">Toolkits</h1>
          <p className="text-muted-foreground mt-2">
            View and manage toolkits in {activeEnv.name}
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
              Import Toolkit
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
                orchestrate toolkits list
              </code>
              <code className="text-sm bg-muted p-2 rounded block">
                orchestrate toolkits add --kind mcp --name my-toolkit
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
            placeholder="Search toolkits..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={kindFilter} onValueChange={setKindFilter}>
          <SelectTrigger className="w-[130px]">
            <Tag className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Kind" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Kinds</SelectItem>
            <SelectItem value="mcp">MCP</SelectItem>
            <SelectItem value="openapi">OpenAPI</SelectItem>
            <SelectItem value="langflow">Langflow</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[130px]">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="live">Live</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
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
                Failed to load toolkits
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

      {/* Loading State */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        /* Toolkits Grid */
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredToolkits.length === 0 ? (
            <Card className="col-span-full border-dashed">
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Package className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No Toolkits Found</h3>
                <p className="text-muted-foreground text-center">
                  {toolkits?.length === 0
                    ? "No toolkits found in this instance"
                    : "No toolkits match your search criteria"}
                </p>
              </CardContent>
            </Card>
          ) : (
            filteredToolkits.map((toolkit) => (
              <Card 
                key={toolkit.id} 
                className="group relative cursor-pointer hover:bg-muted/30 transition-colors"
                onClick={() => handleViewDetails(toolkit)}
              >
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-md bg-primary/10">
                        <Package className="h-5 w-5 text-primary" />
                      </div>
                      <CardTitle className="text-lg truncate">
                        {toolkit.displayName || toolkit.name}
                      </CardTitle>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleViewDetails(toolkit); }}>
                          <Eye className="mr-2 h-4 w-4" />
                          View Details
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(toolkit.name); }}
                        >
                          <Copy className="mr-2 h-4 w-4" />
                          Copy Name
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(toolkit.id); }}
                        >
                          <Copy className="mr-2 h-4 w-4" />
                          Copy ID
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-600" onClick={(e) => e.stopPropagation()}>
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <CardDescription className="line-clamp-2">
                    {toolkit.description || "No description"}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {getKindBadge(toolkit.kind)}
                    </div>
                    {getStatusBadge(toolkit.status)}
                  </div>

                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Wrench className="h-4 w-4" />
                    <span>{toolkit.toolsCount || toolkit.tools?.length || 0} tools</span>
                  </div>

                  {/* Tool Preview */}
                  {toolkit.tools && toolkit.tools.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {toolkit.tools.slice(0, 3).map((tool, index) => (
                        <Badge key={`${toolkit.name}-tool-${index}`} variant="outline" className="text-xs">
                          {tool.displayName || tool.name}
                        </Badge>
                      ))}
                      {toolkit.tools.length > 3 && (
                        <Badge variant="outline" className="text-xs">
                          +{toolkit.tools.length - 3} more
                        </Badge>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          Updated {formatRelativeTime(toolkit.updatedAt)}
                        </TooltipTrigger>
                        <TooltipContent>
                          {toolkit.updatedAt
                            ? new Date(toolkit.updatedAt).toLocaleString()
                            : "Unknown"}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Toolkit Details Sheet */}
      <ToolkitDetailSheet
        toolkit={selectedToolkit}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
      />
    </div>
  );
}
