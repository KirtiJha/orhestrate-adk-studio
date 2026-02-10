"use client";

import { useState, useMemo, useCallback } from "react";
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
  Download,
  GitCompareArrows,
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
  SheetFooter,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "sonner";
import { useEnvironmentStore, useRepositoryStore } from "@/lib/store";
import { useCachedTools, useCachedToolkits, invalidateToolsCache } from "@/lib/hooks/use-dashboard-data";
import { CLICommandsCard, toolCommands, CLI_DOCS_URLS, CrossEnvCompare } from "@/components/dashboard";
import { useDebouncedValue } from "@/lib/performance/debounce";
import { TableSkeleton } from "@/lib/performance/skeletons";
import { SortableHeader, type SortConfig } from "@/components/ui/sortable-header";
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

interface ToolDetailSheetProps {
  tool: ExtendedTool | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (tool: ExtendedTool) => void;
  onExport: (tool: ExtendedTool) => void;
  onExportCLI?: (tool: ExtendedTool) => void;
  onCompare: (tool: ExtendedTool) => void;
  isExporting: boolean;
  isLocalEnv?: boolean;
}

function ToolDetailSheet({
  tool,
  open,
  onOpenChange,
  onDelete,
  onExport,
  onExportCLI,
  onCompare,
  isExporting,
  isLocalEnv = false,
}: ToolDetailSheetProps) {
  const [inputSchemaExpanded, setInputSchemaExpanded] = useState(false);
  const [outputSchemaExpanded, setOutputSchemaExpanded] = useState(false);

  if (!tool) return null;

  // Detect tool type from binding object or explicit fields
  const detectToolType = (): string => {
    // Check explicit kind or type fields first
    if (tool.kind) return tool.kind;
    if (tool.type) return tool.type;
    
    // Check binding object - the key indicates the type
    if (tool.binding) {
      if (tool.binding.openapi) return 'openapi';
      if (tool.binding.python) return 'python';
      if (tool.binding.mcp) return 'mcp';
      if (tool.binding.flow) return 'flow';
    }
    
    // Infer from name patterns
    const name = tool.name?.toLowerCase() || '';
    if (name.includes('_get_') || name.includes('_post_') || name.includes('_put_') || name.includes('_delete_')) {
      return 'openapi';
    }
    
    // Check if it has openapi-style description
    if (tool.description?.toLowerCase().startsWith('operation:')) {
      return 'openapi';
    }
    
    return 'unknown';
  };

  const effectiveType = detectToolType();

  const getTypeBadge = (type: string) => {
    switch (type) {
      case "python":
        return <Badge variant="secondary" className="font-normal">Python</Badge>;
      case "openapi":
        return <Badge variant="secondary" className="font-normal">OpenAPI</Badge>;
      case "mcp":
        return <Badge variant="secondary" className="font-normal">MCP</Badge>;
      case "flow":
        return <Badge variant="secondary" className="font-normal">Flow</Badge>;
      default:
        return <Badge variant="outline" className="font-normal text-muted-foreground">{type}</Badge>;
    }
  };

  const getStatusBadge = () => {
    // Tools don't have a deployment status like agents
    // They're simply available once created
    return (
      <Badge className="bg-green-500/10 text-green-500 border-green-500/20 font-normal">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5" />
        Available
      </Badge>
    );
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
                {tool.display_name || tool.displayName || tool.name}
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

        <ScrollArea className="flex-1 -mx-6 px-6 mt-2" style={{ maxHeight: 'calc(100vh - 220px)' }}>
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
                {getStatusBadge()}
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
                {tool.id && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">ID</span>
                    <div className="flex items-center gap-1">
                      <code className="text-xs font-mono">{tool.id.slice(0, 12)}...</code>
                      <CopyButton text={tool.id} label="Copy ID" />
                    </div>
                  </div>
                )}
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

        {/* Action Footer */}
        <SheetFooter className="flex-row gap-2 mt-4 pt-4 border-t">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" disabled={isExporting}>
                {isExporting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                Export
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => onExport(tool)}>
                <Download className="mr-2 h-4 w-4" />
                Export YAML (Browser)
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onExportCLI?.(tool)}>
                <FileCode className="mr-2 h-4 w-4" />
                Export with Python Code (CLI)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            onClick={() => onCompare(tool)}
          >
            <GitCompareArrows className="mr-2 h-4 w-4" />
            Compare
          </Button>
          <Button 
            variant="destructive" 
            className="ml-auto"
            onClick={() => onDelete(tool)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Tool
          </Button>
        </SheetFooter>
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
  // Debounce search query to prevent excessive filtering on each keystroke
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedTool, setSelectedTool] = useState<ExtendedTool | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [toolToDelete, setToolToDelete] = useState<ExtendedTool | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareTool, setCompareTool] = useState<ExtendedTool | null>(null);

  // Check if connected to local environment
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');

  // Sort state for table columns
  type ToolSortColumn = "name" | "type" | "toolkit" | "status" | "updated";
  const [sortConfig, setSortConfig] = useState<SortConfig<ToolSortColumn>>({
    column: null,
    direction: null,
  });

  const handleSort = useCallback((column: ToolSortColumn) => {
    setSortConfig((current) => {
      if (current.column !== column) {
        return { column, direction: "asc" };
      }
      if (current.direction === "asc") {
        return { column, direction: "desc" };
      }
      return { column: null, direction: null };
    });
  }, []);

  // Use cached tools data from dashboard store
  const {
    data: tools,
    isLoading,
    error,
    refetch,
  } = useCachedTools();

  // Use cached toolkits to resolve toolkit names from IDs
  const { data: toolkits } = useCachedToolkits();

  // Create a lookup map for toolkit ID to name
  const toolkitNameMap = useMemo(() => {
    const map = new Map<string, string>();
    (toolkits || []).forEach((toolkit: { id: string; name?: string; display_name?: string; displayName?: string }) => {
      const name = toolkit.display_name || toolkit.displayName || toolkit.name || toolkit.id;
      map.set(toolkit.id, name);
    });
    return map;
  }, [toolkits]);

  // Helper to get toolkit name from ID
  const getToolkitName = useCallback((toolkitId: string | null | undefined): string | null => {
    if (!toolkitId) return null;
    return toolkitNameMap.get(toolkitId) || toolkitId;
  }, [toolkitNameMap]);

  // Filter and sort tools based on search and type
  const filteredTools = useMemo(() => {
    let result = ((tools || []) as ExtendedTool[]).filter((tool) => {
      const matchesSearch =
        !debouncedSearchQuery ||
        tool.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        tool.displayName?.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        tool.description?.toLowerCase().includes(debouncedSearchQuery.toLowerCase());

      const effectiveType = tool.kind || tool.type;
      const matchesType = typeFilter === "all" || effectiveType === typeFilter;

      // Note: Status filter kept for UI compatibility but tools don't have deployment status
      // All tools are effectively "available" once created
      return matchesSearch && matchesType;
    });

    // Apply sorting if a column is selected
    if (sortConfig.column && sortConfig.direction) {
      result = [...result].sort((a, b) => {
        let aValue: string | number | null = null;
        let bValue: string | number | null = null;

        switch (sortConfig.column) {
          case "name":
            aValue = (a.displayName || a.name || "").toLowerCase();
            bValue = (b.displayName || b.name || "").toLowerCase();
            break;
          case "type":
            aValue = (a.kind || a.type || "").toLowerCase();
            bValue = (b.kind || b.type || "").toLowerCase();
            break;
          case "toolkit":
            aValue = (getToolkitName(a.toolkit_id) || "").toLowerCase();
            bValue = (getToolkitName(b.toolkit_id) || "").toLowerCase();
            break;
          case "status":
            // All tools are "available" so sorting by status has no effect
            aValue = "available";
            bValue = "available";
            break;
          case "updated":
            aValue = a.updated_at ? new Date(a.updated_at).getTime() : 0;
            bValue = b.updated_at ? new Date(b.updated_at).getTime() : 0;
            break;
        }

        if (aValue == null && bValue == null) return 0;
        if (aValue == null) return 1;
        if (bValue == null) return -1;

        let comparison = 0;
        if (typeof aValue === "string" && typeof bValue === "string") {
          comparison = aValue.localeCompare(bValue);
        } else {
          comparison = aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
        }

        return sortConfig.direction === "desc" ? -comparison : comparison;
      });
    }

    return result;
  }, [tools, debouncedSearchQuery, typeFilter, sortConfig, getToolkitName]);

  // Handler functions
  const handleViewDetails = useCallback((tool: ExtendedTool) => {
    setSelectedTool(tool);
    setDetailsOpen(true);
  }, []);

  const handleDeleteClick = useCallback((tool: ExtendedTool) => {
    setToolToDelete(tool);
    setDeleteDialogOpen(true);
    setDetailsOpen(false);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!toolToDelete || !activeEnv || !activeEnv.apiKey) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/orchestrate/tools/${toolToDelete.id}`, {
        method: "DELETE",
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
        } as HeadersInit,
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`Tool "${toolToDelete.displayName || toolToDelete.name}" deleted successfully`);
        invalidateToolsCache();
        refetch();
      } else {
        toast.error(result.error || "Failed to delete tool");
      }
    } catch (error) {
      toast.error("Failed to delete tool");
      console.error("Delete error:", error);
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setToolToDelete(null);
    }
  }, [toolToDelete, activeEnv, refetch]);

  const handleExport = useCallback(async (tool: ExtendedTool) => {
    if (!activeEnv || !activeEnv.apiKey) return;

    setIsExporting(true);
    try {
      const response = await fetch(`/api/orchestrate/tools/${tool.id}/export`, {
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
          "x-orchestrate-deployment": activeEnv.type || 'local',
        } as HeadersInit,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to export tool");
      }

      const contentDisposition = response.headers.get('Content-Disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const filename = filenameMatch ? filenameMatch[1] : `${tool.name || 'tool'}.yaml`;

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(`Tool "${tool.displayName || tool.name}" exported successfully`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to export tool");
      console.error("Export error:", error);
    } finally {
      setIsExporting(false);
    }
  }, [activeEnv]);

  // Get repository store for adding exported folders
  const { addRepository } = useRepositoryStore();

  // Handle CLI-based export (exports with Python code)
  const handleExportCLI = useCallback(async (tool: ExtendedTool) => {
    if (!activeEnv) return;

    setIsExporting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-orchestrate-endpoint': activeEnv.url,
        'x-orchestrate-deployment': activeEnv.type || 'local',
      };
      
      if (activeEnv.apiKey) {
        headers['x-orchestrate-apikey'] = activeEnv.apiKey;
      }

      const response = await fetch(`/api/orchestrate/tools/${tool.id}/export-cli`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          toolName: tool.name,
        }),
      });

      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || "Failed to export tool via CLI");
      }

      // If ZIP was extracted, automatically add it as a repository
      if (result.data.extractedFolder) {
        try {
          // Scan the extracted folder to add as repository
          const scanResponse = await fetch('/api/repositories/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderPath: result.data.extractedFolder }),
          });
          const scanResult = await scanResponse.json();
          
          if (scanResult.success) {
            addRepository({
              id: crypto.randomUUID(),
              name: scanResult.data.name,
              path: scanResult.data.path,
              type: 'local',
              branch: 'main',
              lastScanned: new Date().toISOString(),
              components: scanResult.data.components,
            });
            toast.success(
              `Tool "${tool.displayName || tool.name}" exported & added to Repositories!`,
              {
                description: `Found ${scanResult.data.components.length} components in ${scanResult.data.name}`,
                duration: 5000,
              }
            );
          } else {
            // Export succeeded but scan failed - still show success
            toast.success(
              `Tool "${tool.displayName || tool.name}" exported successfully`,
              {
                description: `Extracted to: ${result.data.extractedFolder}. Add folder manually in Repositories.`,
                duration: 5000,
              }
            );
          }
        } catch (err) {
          // Export succeeded but adding to repo failed
          console.error('Failed to add to repositories:', err);
          toast.success(
            `Tool "${tool.displayName || tool.name}" exported successfully`,
            {
              description: `Extracted to: ${result.data.extractedFolder}`,
              duration: 5000,
            }
          );
        }
      } else {
        toast.success(
          `Tool "${tool.displayName || tool.name}" exported successfully`,
          {
            description: `Saved to: ${result.data.exportPath}`,
            duration: 5000,
          }
        );
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to export tool via CLI");
      console.error("CLI Export error:", error);
    } finally {
      setIsExporting(false);
    }
  }, [activeEnv, addRepository]);

  // Detect tool type from binding object or explicit fields
  const getToolType = (tool: ExtendedTool): string => {
    // Check explicit kind or type fields first
    if (tool.kind) return tool.kind;
    if (tool.type) return tool.type;
    
    // Check binding object - the key indicates the type
    if (tool.binding) {
      if (tool.binding.openapi) return 'openapi';
      if (tool.binding.python) return 'python';
      if (tool.binding.mcp) return 'mcp';
      if (tool.binding.flow) return 'flow';
    }
    
    // Infer from name patterns
    const name = tool.name?.toLowerCase() || '';
    if (name.includes('_get_') || name.includes('_post_') || name.includes('_put_') || name.includes('_delete_')) {
      return 'openapi';
    }
    
    // Check if it has openapi-style description
    if (tool.description?.toLowerCase().startsWith('operation:')) {
      return 'openapi';
    }
    
    return 'unknown';
  };

  const getTypeBadge = (tool: ExtendedTool) => {
    const effectiveType = getToolType(tool);
    switch (effectiveType) {
      case "python":
        return <Badge variant="secondary" className="font-normal">Python</Badge>;
      case "openapi":
        return <Badge variant="secondary" className="font-normal">OpenAPI</Badge>;
      case "mcp":
        return <Badge variant="secondary" className="font-normal">MCP</Badge>;
      case "flow":
        return <Badge variant="secondary" className="font-normal">Flow</Badge>;
      default:
        return <Badge variant="outline" className="font-normal text-muted-foreground">{effectiveType}</Badge>;
    }
  };

  const getStatusBadge = () => {
    // Tools don't have a deployment status like agents
    // They're simply available once created
    return (
      <Badge className="bg-green-500/10 text-green-500 border-green-500/20 font-normal">
        <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5" />
        Available
      </Badge>
    );
  };

  // Check if connected - local environments don't need API key
  // (isLocalEnv is already defined above)
  const hasAuth = isLocalEnv || activeEnv?.apiKey;

  if (!activeEnv || !hasAuth) {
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
            <h3 className="text-lg font-semibold mb-2">No Environment Connected</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please connect to an environment to view your tools.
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

      {/* CLI Reference - Enhanced */}
      <CLICommandsCard
        title="CLI Commands"
        description="Equivalent ADK CLI commands for tool management"
        categories={toolCommands}
        docsUrl={CLI_DOCS_URLS.tools}
      />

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
            <TableSkeleton rows={8} columns={6} />
          ) : (
            <div className="overflow-x-auto">
              <Table className="table-fixed w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[35%]">
                      <SortableHeader
                        column="name"
                        label="Name"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </TableHead>
                    <TableHead className="w-[12%]">
                      <SortableHeader
                        column="type"
                        label="Type"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </TableHead>
                    <TableHead className="w-[18%]">
                      <SortableHeader
                        column="toolkit"
                        label="Toolkit"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </TableHead>
                    <TableHead className="w-[10%]">
                      <SortableHeader
                        column="status"
                        label="Status"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </TableHead>
                    <TableHead className="w-[15%]">
                      <SortableHeader
                        column="updated"
                        label="Updated"
                        sortConfig={sortConfig}
                        onSort={handleSort}
                      />
                    </TableHead>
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
                        key={tool.id || tool.name}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleViewDetails(tool)}
                      >
                        <TableCell className="max-w-0">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-1.5 rounded-md bg-primary/10 flex-shrink-0">
                              <Wrench className="h-4 w-4 text-primary" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate" title={tool.display_name || tool.displayName || tool.name}>
                                {tool.display_name || tool.displayName || tool.name}
                              </p>
                              {tool.description && (
                                <p className="text-xs text-muted-foreground truncate" title={tool.description}>
                                  {tool.description}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{getTypeBadge(tool)}</TableCell>
                        <TableCell className="max-w-0">
                          {tool.toolkit_id ? (
                            <div className="flex items-center gap-1 min-w-0">
                              <Package className="h-3 w-3 flex-shrink-0" />
                              <span className="text-sm truncate" title={getToolkitName(tool.toolkit_id) || ''}>
                                {getToolkitName(tool.toolkit_id)}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell>{getStatusBadge()}</TableCell>
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger className="text-sm text-muted-foreground whitespace-nowrap">
                                {formatRelativeTime(tool.updated_at || tool.updatedAt || tool.created_on || tool.createdOn)}
                              </TooltipTrigger>
                              <TooltipContent>
                                {(tool.updated_at || tool.updatedAt || tool.created_on || tool.createdOn)
                                  ? new Date(tool.updated_at || tool.updatedAt || tool.created_on || tool.createdOn!).toLocaleString()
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
                            <DropdownMenuItem onClick={() => handleExport(tool)}>
                              <Download className="mr-2 h-4 w-4" />
                              Export
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              className="text-red-600"
                              onClick={() => handleDeleteClick(tool)}
                            >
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
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tool Details Sheet */}
      <ToolDetailSheet
        tool={selectedTool}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onDelete={handleDeleteClick}
        onExport={handleExport}
        onExportCLI={handleExportCLI}
        onCompare={(tool) => { setCompareTool(tool); setCompareOpen(true); }}
        isExporting={isExporting}
      />

      {/* Cross-Environment Compare Dialog */}
      {compareTool && (
        <CrossEnvCompare
          open={compareOpen}
          onOpenChange={setCompareOpen}
          resourceType="tool"
          resourceName={compareTool.name}
          resourceDisplayName={compareTool.displayName || compareTool.name}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Tool</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{toolToDelete?.displayName || toolToDelete?.name}&quot;?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
