"use client";

import { useState, useMemo } from "react";
import {
  Wrench,
  Plus,
  Search,
  MoreHorizontal,
  Trash2,
  Eye,
  RefreshCw,
  Filter,
  Package,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  ChevronRight,
  ChevronDown,
  Info,
  FileCode,
  Settings2,
  Tag,
  Layers,
  FileInput,
  FileOutput,
  Link2,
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
import { useCachedTools } from "@/lib/hooks/use-dashboard-data";
import type { Tool } from "@/types/orchestrate";

// Extended tool type for additional fields from API
interface ExtendedTool extends Tool {
  pythonCode?: string;
  openApiSpec?: string;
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

function ToolDetailSheet({
  tool,
  open,
  onOpenChange,
}: {
  tool: ExtendedTool | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [inputSchemaExpanded, setInputSchemaExpanded] = useState(false);
  const [outputSchemaExpanded, setOutputSchemaExpanded] = useState(false);

  if (!tool) return null;

  // Detect tool type from various fields
  const detectToolType = (): string => {
    // Check explicit kind or type fields
    if (tool.kind) return tool.kind;
    if (tool.type) return tool.type;
    
    // Infer from name patterns
    const name = tool.name?.toLowerCase() || '';
    if (name.includes('_get_') || name.includes('_post_') || name.includes('_put_') || name.includes('_delete_')) {
      return 'openapi';
    }
    
    // Check if it has openapi-style description
    if (tool.description?.toLowerCase().startsWith('operation:')) {
      return 'openapi';
    }
    
    // Check for toolkit association (MCP tools usually come from toolkits)
    if (tool.toolkitId || tool.toolkitName) {
      return 'mcp';
    }
    
    return 'python'; // Default to python as most common
  };

  const effectiveType = detectToolType();

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "python":
        return <Badge className="bg-purple-500/10 text-purple-600 border-purple-200">Python</Badge>;
      case "openapi":
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-200">OpenAPI</Badge>;
      case "mcp":
        return <Badge className="bg-green-500/10 text-green-600 border-green-200">MCP</Badge>;
      case "flow":
        return <Badge className="bg-orange-500/10 text-orange-600 border-orange-200">Flow</Badge>;
      default:
        return <Badge variant="outline">{type || "Python"}</Badge>;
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

  // Get input schema from various possible field names
  const inputSchema = tool.inputSchema || tool.input_schema;
  const outputSchema = tool.outputSchema || tool.output_schema;

  // Render schema properties
  const renderSchemaProperties = (schema: Record<string, unknown> | undefined) => {
    if (!schema) return null;
    
    const properties = (schema.properties || schema) as Record<string, unknown>;
    const required = (schema.required || []) as string[];
    
    if (!properties || typeof properties !== 'object') return null;

    return Object.entries(properties).map(([propName, propValue]) => {
      const prop = propValue as Record<string, unknown>;
      const isRequired = required.includes(propName);
      const propType = prop.type as string || 'unknown';
      const propDesc = prop.description as string;
      const propDefault = prop.default;
      const propEnum = prop.enum as string[] | undefined;

      return (
        <div key={propName} className="py-2 px-3 rounded-lg bg-muted/30">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <code className="text-sm font-medium text-primary">{propName}</code>
            <Badge variant="outline" className="text-xs font-mono">
              {propType}
            </Badge>
            {isRequired && (
              <Badge className="text-xs bg-red-500/10 text-red-600 border-red-200">
                Required
              </Badge>
            )}
          </div>
          {propDesc && (
            <p className="text-xs text-muted-foreground mb-1">
              {propDesc}
            </p>
          )}
          {propDefault !== undefined && (
            <p className="text-xs text-muted-foreground">
              <span className="font-medium">Default:</span> {JSON.stringify(propDefault)}
            </p>
          )}
          {propEnum && propEnum.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              <span className="text-xs text-muted-foreground">Enum:</span>
              {propEnum.map((val) => (
                <Badge key={val} variant="secondary" className="text-xs">
                  {val}
                </Badge>
              ))}
            </div>
          )}
        </div>
      );
    });
  };

  // Count schema properties
  const countSchemaProperties = (schema: Record<string, unknown> | undefined): number => {
    if (!schema) return 0;
    const properties = (schema.properties || schema) as Record<string, unknown>;
    if (!properties || typeof properties !== 'object') return 0;
    return Object.keys(properties).filter(k => k !== 'type' && k !== 'required' && k !== 'description').length;
  };

  const inputPropsCount = countSchemaProperties(inputSchema as Record<string, unknown>);
  const outputPropsCount = countSchemaProperties(outputSchema as Record<string, unknown>);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col p-6">
        <SheetHeader className="pb-4">
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-lg bg-primary/10">
              <Wrench className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-xl truncate">
                {tool.displayName || tool.name}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 mt-1">
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                  {tool.name}
                </code>
                <CopyButton text={tool.name} label="Copy name" />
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
                  <span className="text-xs font-medium">Type</span>
                </div>
                {getTypeBadge(effectiveType)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Settings2 className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Status</span>
                </div>
                {getStatusBadge(tool.status)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Layers className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Version</span>
                </div>
                <Badge variant="outline">
                  v{tool.versionLabel || tool.version || 1}
                </Badge>
              </div>
            </div>

            {/* Description */}
            {tool.description && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <FileCode className="h-4 w-4" />
                  Description
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {tool.description}
                </p>
              </div>
            )}

            <Separator />

            {/* Connection */}
            {(tool.connectionName || tool.connection_name || tool.app_id) && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Link2 className="h-4 w-4" />
                    Connection
                  </h4>
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <div className="flex items-center gap-2">
                      <Link2 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{tool.connectionName || tool.connection_name || tool.app_id}</span>
                    </div>
                    {tool.connectionId && (
                      <CopyButton text={tool.connectionId} label="Copy connection ID" />
                    )}
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Toolkit Association */}
            {tool.toolkitName && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Package className="h-4 w-4" />
                    Toolkit
                  </h4>
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <div className="flex items-center gap-2">
                      <Package className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">{tool.toolkitName}</span>
                    </div>
                    {tool.toolkitId && (
                      <CopyButton text={tool.toolkitId} label="Copy toolkit ID" />
                    )}
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Input Schema / Arguments */}
            {(inputSchema || (tool.parameters && tool.parameters.length > 0)) && (
              <>
                <Collapsible open={inputSchemaExpanded} onOpenChange={setInputSchemaExpanded}>
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-between p-0 h-auto hover:bg-transparent"
                    >
                      <h4 className="text-sm font-semibold flex items-center gap-2">
                        <FileInput className="h-4 w-4" />
                        Input Schema / Arguments
                        <Badge variant="secondary" className="ml-2">
                          {inputPropsCount || tool.parameters?.length || 0}
                        </Badge>
                      </h4>
                      {inputSchemaExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-3 space-y-2">
                    {inputSchema ? (
                      renderSchemaProperties(inputSchema as Record<string, unknown>)
                    ) : tool.parameters && tool.parameters.length > 0 ? (
                      tool.parameters.map((param, index) => (
                        <div
                          key={param.name || index}
                          className="py-2 px-3 rounded-lg bg-muted/30"
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <code className="text-sm font-medium text-primary">{param.name}</code>
                            <Badge variant="outline" className="text-xs font-mono">
                              {param.type}
                            </Badge>
                            {param.required && (
                              <Badge className="text-xs bg-red-500/10 text-red-600 border-red-200">
                                Required
                              </Badge>
                            )}
                          </div>
                          {param.description && (
                            <p className="text-xs text-muted-foreground">
                              {param.description}
                            </p>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground italic">No input parameters</p>
                    )}
                  </CollapsibleContent>
                </Collapsible>
                <Separator />
              </>
            )}

            {/* Output Schema */}
            {outputSchema && (
              <>
                <Collapsible open={outputSchemaExpanded} onOpenChange={setOutputSchemaExpanded}>
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-between p-0 h-auto hover:bg-transparent"
                    >
                      <h4 className="text-sm font-semibold flex items-center gap-2">
                        <FileOutput className="h-4 w-4" />
                        Output Schema
                        <Badge variant="secondary" className="ml-2">
                          {outputPropsCount}
                        </Badge>
                      </h4>
                      {outputSchemaExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-3 space-y-2">
                    {renderSchemaProperties(outputSchema as Record<string, unknown>)}
                  </CollapsibleContent>
                </Collapsible>
                <Separator />
              </>
            )}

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
                    <code className="text-xs font-mono">{tool.id.slice(0, 12)}...</code>
                    <CopyButton text={tool.id} label="Copy ID" />
                  </div>
                </div>
                {tool.createdOn && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created</span>
                    <span className="text-xs">
                      {new Date(tool.createdOn).toLocaleString()}
                    </span>
                  </div>
                )}
                {tool.updatedAt && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="text-xs">
                      {new Date(tool.updatedAt).toLocaleString()}
                    </span>
                  </div>
                )}
                {tool.createdBy && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created By</span>
                    <span className="text-xs">{tool.createdBy}</span>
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

export default function ToolsPage() {
  // Use reactive selectors instead of getActiveEnvironment() snapshot
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedTool, setSelectedTool] = useState<ExtendedTool | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Use cached tools data from dashboard store
  const {
    data: tools,
    isLoading,
    error,
    refetch,
  } = useCachedTools();

  // Filter tools based on search and type
  const filteredTools = ((tools || []) as ExtendedTool[]).filter((tool) => {
    const matchesSearch =
      !searchQuery ||
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.description?.toLowerCase().includes(searchQuery.toLowerCase());

    const effectiveType = tool.kind || tool.type;
    const matchesType = typeFilter === "all" || effectiveType === typeFilter;

    const effectiveStatus = tool.status || 'draft';
    const matchesStatus = statusFilter === "all" || effectiveStatus === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  const getTypeBadge = (type?: string, kind?: string) => {
    const effectiveType = kind || type;
    switch (effectiveType) {
      case "python":
        return (
          <Badge className="bg-purple-500/10 text-purple-500 border-purple-500/20">
            Python
          </Badge>
        );
      case "openapi":
        return (
          <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">
            OpenAPI
          </Badge>
        );
      case "mcp":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            MCP
          </Badge>
        );
      default:
        return <Badge variant="outline">{effectiveType || "Unknown"}</Badge>;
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

  const handleViewDetails = (tool: ExtendedTool) => {
    setSelectedTool(tool);
    setDetailsOpen(true);
  };

  if (!activeEnv?.apiKey) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Tools</h1>
          <p className="text-muted-foreground mt-2">
            View and manage your tools
          </p>
        </div>
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Wrench className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No API Key Set</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please set an API key for your environment to view your tools.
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
          <h1 className="text-3xl font-bold tracking-tight">Tools</h1>
          <p className="text-muted-foreground mt-2">
            View and manage tools in {activeEnv.name}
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
              Import Tool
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
                orchestrate tools list
              </code>
              <code className="text-sm bg-muted p-2 rounded block">
                orchestrate tools import -k python -f ./tool.py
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
            placeholder="Search tools..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[130px]">
            <Tag className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="python">Python</SelectItem>
            <SelectItem value="openapi">OpenAPI</SelectItem>
            <SelectItem value="mcp">MCP</SelectItem>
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
                Failed to load tools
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

      {/* Tools Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Tools</CardTitle>
          <CardDescription>
            {isLoading
              ? "Loading tools..."
              : `${filteredTools.length} tool${filteredTools.length !== 1 ? "s" : ""} found`}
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
                  <TableHead>Type</TableHead>
                  <TableHead>Toolkit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTools.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8">
                      <p className="text-muted-foreground">
                        {tools?.length === 0
                          ? "No tools found in this instance"
                          : "No tools match your filters"}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredTools.map((tool) => (
                    <TableRow
                      key={tool.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(tool)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded-md bg-primary/10">
                            <Wrench className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium truncate">
                              {tool.displayName || tool.name}
                            </p>
                            {tool.description && (
                              <p className="text-xs text-muted-foreground truncate max-w-[250px]">
                                {tool.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>{getTypeBadge(tool.type, tool.kind)}</TableCell>
                      <TableCell>
                        {tool.toolkitName ? (
                          <div className="flex items-center gap-1">
                            <Package className="h-3 w-3" />
                            <span className="text-sm">{tool.toolkitName}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>{getStatusBadge(tool.status)}</TableCell>
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger className="text-sm text-muted-foreground">
                              {formatRelativeTime(tool.updatedAt || tool.createdOn)}
                            </TooltipTrigger>
                            <TooltipContent>
                              {tool.updatedAt || tool.createdOn
                                ? new Date(tool.updatedAt || tool.createdOn!).toLocaleString()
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
                            <DropdownMenuItem onClick={() => handleViewDetails(tool)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => navigator.clipboard.writeText(tool.name)}
                            >
                              <Copy className="mr-2 h-4 w-4" />
                              Copy Name
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => navigator.clipboard.writeText(tool.id)}
                            >
                              <Copy className="mr-2 h-4 w-4" />
                              Copy ID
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

      {/* Tool Details Sheet */}
      <ToolDetailSheet
        tool={selectedTool}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
      />
    </div>
  );
}
