"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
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
  Terminal,
  Globe,
  User,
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
import { toast } from "sonner";
import { useEnvironmentStore } from "@/lib/store";
import { useCachedToolkits, useCachedTools, invalidateToolkitsCache } from "@/lib/hooks/use-dashboard-data";
import { CLICommandsCard, toolkitCommands, CLI_DOCS_URLS, CrossEnvCompare } from "@/components/dashboard";
import { useDebouncedValue } from "@/lib/performance/debounce";
import { GridSkeleton } from "@/lib/performance/skeletons";
import type { Toolkit, Tool } from "@/types/orchestrate";

// Extended toolkit type for additional fields from API
interface ExtendedToolkit extends Toolkit {
  serverUrl?: string;
  transport?: string;
  // API snake_case fields
  created_on?: string;
  updated_at?: string;
  created_by?: string;
  created_by_username?: string;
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

interface ToolkitDetailSheetProps {
  toolkit: ExtendedToolkit | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (toolkit: ExtendedToolkit) => void;
  onExport: (toolkit: ExtendedToolkit) => void;
  onCompare: (toolkit: ExtendedToolkit) => void;
  isExporting: boolean;
  toolsMap: Map<string, { name: string; displayName?: string }>;
  isLoadingTools: boolean;
}

function ToolkitDetailSheet({
  toolkit,
  open,
  onOpenChange,
  onDelete,
  onExport,
  onCompare,
  isExporting,
  toolsMap,
  isLoadingTools,
}: ToolkitDetailSheetProps) {
  if (!toolkit) return null;

  // Get MCP config from either field (mcp or mcpConfig)
  const mcpConfig = toolkit.mcp || toolkit.mcpConfig;
  
  // Determine kind - if has mcp config, it's MCP type
  const effectiveKind = toolkit.kind || (mcpConfig ? 'mcp' : 'custom');
  
  // Get tools count - tools can be array of IDs or array of objects
  const getToolsCount = () => {
    if (toolkit.toolsCount) return toolkit.toolsCount;
    if (!toolkit.tools) return 0;
    if (Array.isArray(toolkit.tools)) return toolkit.tools.length;
    return 0;
  };

  const getKindBadge = (kind?: string) => {
    switch (kind) {
      case "mcp":
        return <Badge variant="secondary" className="font-normal">MCP</Badge>;
      case "openapi":
        return <Badge variant="secondary" className="font-normal">OpenAPI</Badge>;
      case "langflow":
        return <Badge variant="secondary" className="font-normal">Langflow</Badge>;
      default:
        return <Badge variant="outline" className="font-normal">{kind || "Custom"}</Badge>;
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "live":
        return (
          <Badge variant="default" className="font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 mr-1.5" />
            Live
          </Badge>
        );
      case "draft":
      default:
        return (
          <Badge variant="secondary" className="font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Draft
          </Badge>
        );
    }
  };

  const getSourceBadge = (source?: string) => {
    switch (source) {
      case "public-registry":
        return <Badge variant="outline" className="font-normal"><Globe className="h-3 w-3 mr-1" />Public Registry</Badge>;
      case "url":
        return <Badge variant="outline" className="font-normal"><Link2 className="h-3 w-3 mr-1" />URL</Badge>;
      case "files":
        return <Badge variant="outline" className="font-normal"><FileCode className="h-3 w-3 mr-1" />Files</Badge>;
      default:
        return source ? <Badge variant="outline" className="font-normal">{source}</Badge> : null;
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

        <ScrollArea className="flex-1 -mx-6 px-6 mt-2" style={{ maxHeight: 'calc(100vh - 220px)' }}>
          <div className="space-y-6 pb-8">
            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Tag className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Kind</span>
                </div>
                {getKindBadge(effectiveKind)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Wrench className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Tools</span>
                </div>
                <Badge variant="outline" className="font-normal">{getToolsCount()}</Badge>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Settings2 className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Status</span>
                </div>
                {getStatusBadge(toolkit.status)}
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
            {(toolkit.connectionName || mcpConfig?.connections?.name) && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Link2 className="h-4 w-4" />
                    Connection
                  </h4>
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <div className="flex items-center gap-2">
                      <Link2 className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-mono text-xs">
                        {(toolkit.connectionName || mcpConfig?.connections?.name || '').slice(0, 20)}...
                      </span>
                    </div>
                    <CopyButton 
                      text={toolkit.connectionId || mcpConfig?.connections?.name || ''} 
                      label="Copy connection ID" 
                    />
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* MCP Config */}
            {mcpConfig && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Server className="h-4 w-4" />
                    MCP Configuration
                  </h4>
                  <div className="space-y-2">
                    {/* Source */}
                    {mcpConfig.source && (
                      <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-sm text-muted-foreground">Source</span>
                        {getSourceBadge(mcpConfig.source)}
                      </div>
                    )}
                    
                    {/* Command */}
                    {mcpConfig.command && (
                      <div className="py-2 px-3 rounded-lg bg-muted/30">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Terminal className="h-4 w-4 text-muted-foreground" />
                            <span className="text-sm text-muted-foreground">Command</span>
                          </div>
                          <CopyButton text={`${mcpConfig.command} ${mcpConfig.args?.join(' ') || ''}`} label="Copy command" />
                        </div>
                        <div className="bg-background rounded p-2 max-h-[120px] overflow-y-auto">
                          <code className="text-xs break-all whitespace-pre-wrap">
                            {mcpConfig.command} {mcpConfig.args?.join(' ')}
                          </code>
                        </div>
                      </div>
                    )}
                    
                    {/* Server URL */}
                    {mcpConfig.serverUrl && (
                      <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-sm text-muted-foreground">Server URL</span>
                        <div className="flex items-center gap-2">
                          <code className="text-xs truncate max-w-[200px]">{mcpConfig.serverUrl}</code>
                          <CopyButton text={mcpConfig.serverUrl} />
                        </div>
                      </div>
                    )}
                    
                    {/* Transport */}
                    {mcpConfig.transport && (
                      <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-sm text-muted-foreground">Transport</span>
                        <Badge variant="outline" className="font-normal">{mcpConfig.transport}</Badge>
                      </div>
                    )}
                    
                    {/* Tool Filter */}
                    {mcpConfig.tools && mcpConfig.tools.length > 0 && (
                      <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-sm text-muted-foreground">Tool Filter</span>
                        <Badge variant="outline" className="font-normal">
                          {mcpConfig.tools.includes('*') ? 'All Tools (*)' : mcpConfig.tools.join(', ')}
                        </Badge>
                      </div>
                    )}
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
                <Badge variant="secondary" className="ml-auto font-normal">
                  {getToolsCount()}
                </Badge>
              </h4>
              {toolkit.tools && Array.isArray(toolkit.tools) && toolkit.tools.length > 0 ? (
                <div className="space-y-2 max-h-[200px] overflow-y-auto">
                  {isLoadingTools ? (
                    <div className="flex items-center justify-center py-4">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      <span className="ml-2 text-sm text-muted-foreground">Loading tool names...</span>
                    </div>
                  ) : (
                    toolkit.tools.map((tool, index) => {
                      const isToolObject = typeof tool === 'object' && tool !== null;
                      const toolId = isToolObject ? (tool as any).id : String(tool);
                      
                      // First check if it's an object with name, then look up from toolsMap
                      const toolFromObject = isToolObject 
                        ? ((tool as any).displayName || (tool as any).name) 
                        : null;
                      const toolFromMap = toolsMap.get(toolId);
                      const toolName = toolFromObject || toolFromMap?.displayName || toolFromMap?.name;
                      
                      // Display name: use actual name if found, otherwise "Tool N"
                      const displayName = toolName || `Tool ${index + 1}`;
                      // Short ID for display (last 12 chars)
                      const shortId = toolId.length > 12 ? toolId.slice(-12) : toolId;
                      
                      return (
                        <div
                          key={toolId || index}
                          className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <Wrench className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                            <div className="flex flex-col min-w-0">
                              <span className="text-sm truncate" title={toolName || toolId}>
                                {displayName}
                              </span>
                              {!toolName && (
                                <code className="text-[10px] text-muted-foreground truncate" title={toolId}>
                                  ID: {shortId}
                                </code>
                              )}
                            </div>
                          </div>
                          <CopyButton text={toolId} label="Copy tool ID" />
                        </div>
                      );
                    })
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  {getToolsCount()} tools available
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
                {(toolkit.created_on || toolkit.createdOn) && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created</span>
                    <span className="text-xs">
                      {new Date(toolkit.created_on || toolkit.createdOn!).toLocaleString()}
                    </span>
                  </div>
                )}
                {(toolkit.updated_at || toolkit.updatedAt) && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="text-xs">
                      {new Date(toolkit.updated_at || toolkit.updatedAt!).toLocaleString()}
                    </span>
                  </div>
                )}
                {(toolkit.created_by_username || toolkit.created_by || toolkit.createdBy) && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created By</span>
                    <div className="flex items-center gap-1">
                      <User className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs">{toolkit.created_by_username || toolkit.created_by || toolkit.createdBy}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </ScrollArea>

        {/* Action Footer */}
        <SheetFooter className="flex-row gap-2 mt-4 pt-4 border-t">
          <Button 
            variant="outline"
            onClick={() => onExport(toolkit)}
            disabled={isExporting}
          >
            {isExporting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Export
          </Button>
          <Button
            variant="outline"
            onClick={() => onCompare(toolkit)}
          >
            <GitCompareArrows className="mr-2 h-4 w-4" />
            Compare
          </Button>
          <Button 
            variant="destructive" 
            className="ml-auto"
            onClick={() => onDelete(toolkit)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete Toolkit
          </Button>
        </SheetFooter>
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
  // Debounce search query to prevent excessive filtering on each keystroke
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [selectedToolkit, setSelectedToolkit] = useState<ExtendedToolkit | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [toolkitToDelete, setToolkitToDelete] = useState<ExtendedToolkit | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareToolkit, setCompareToolkit] = useState<ExtendedToolkit | null>(null);

  // Use cached toolkits data from dashboard store
  const {
    data: toolkits,
    isLoading,
    error,
    refetch,
  } = useCachedToolkits();

  // Use cached tools data to build a map of tool ID -> tool info
  const {
    data: tools,
    isLoading: isLoadingTools,
  } = useCachedTools();

  // Build a map of tool ID to tool name for quick lookup
  const toolsMap = useMemo(() => {
    const map = new Map<string, { name: string; displayName?: string }>();
    if (tools && Array.isArray(tools)) {
      for (const tool of tools as Tool[]) {
        if (tool.id) {
          map.set(tool.id, { 
            name: tool.name, 
            displayName: tool.display_name || tool.displayName 
          });
        }
      }
    }
    return map;
  }, [tools]);

  // Filter toolkits based on search and status
  const filteredToolkits = useMemo(() => {
    return ((toolkits || []) as ExtendedToolkit[]).filter((toolkit) => {
      const matchesSearch =
        !debouncedSearchQuery ||
        toolkit.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        toolkit.displayName?.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        toolkit.description?.toLowerCase().includes(debouncedSearchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === "all" || toolkit.status === statusFilter;

      const matchesKind =
        kindFilter === "all" || toolkit.kind === kindFilter;

      return matchesSearch && matchesStatus && matchesKind;
    });
  }, [toolkits, debouncedSearchQuery, statusFilter, kindFilter]);

  // Handler functions
  const handleViewDetails = useCallback((toolkit: ExtendedToolkit) => {
    setSelectedToolkit(toolkit);
    setDetailsOpen(true);
  }, []);

  const handleDeleteClick = useCallback((toolkit: ExtendedToolkit) => {
    setToolkitToDelete(toolkit);
    setDeleteDialogOpen(true);
    setDetailsOpen(false);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!toolkitToDelete || !activeEnv || !activeEnv.apiKey) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/orchestrate/toolkits/${toolkitToDelete.id}`, {
        method: "DELETE",
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
        } as HeadersInit,
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`Toolkit "${toolkitToDelete.displayName || toolkitToDelete.name}" deleted successfully`);
        invalidateToolkitsCache();
        refetch();
      } else {
        toast.error(result.error || "Failed to delete toolkit");
      }
    } catch (error) {
      toast.error("Failed to delete toolkit");
      console.error("Delete error:", error);
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setToolkitToDelete(null);
    }
  }, [toolkitToDelete, activeEnv, refetch]);

  const handleExport = useCallback(async (toolkit: ExtendedToolkit) => {
    if (!activeEnv || !activeEnv.apiKey) return;

    setIsExporting(true);
    try {
      const response = await fetch(`/api/orchestrate/toolkits/${toolkit.id}/export`, {
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
          "x-orchestrate-deployment": activeEnv.type || 'local',
        } as HeadersInit,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to export toolkit");
      }

      const contentDisposition = response.headers.get('Content-Disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const filename = filenameMatch ? filenameMatch[1] : `${toolkit.name || 'toolkit'}.yaml`;

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(`Toolkit "${toolkit.displayName || toolkit.name}" exported successfully`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to export toolkit");
      console.error("Export error:", error);
    } finally {
      setIsExporting(false);
    }
  }, [activeEnv]);

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "live":
        return (
          <Badge variant="default" className="font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400 mr-1.5" />
            Live
          </Badge>
        );
      case "draft":
      default:
        return (
          <Badge variant="secondary" className="font-normal">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Draft
          </Badge>
        );
    }
  };

  const getKindBadge = (kind?: string, toolkit?: ExtendedToolkit) => {
    // Determine effective kind - if has mcp config, it's MCP type
    const mcpConfig = toolkit?.mcp || toolkit?.mcpConfig;
    const effectiveKind = kind || (mcpConfig ? 'mcp' : 'custom');
    
    switch (effectiveKind) {
      case "mcp":
        return <Badge variant="secondary" className="font-normal">MCP</Badge>;
      case "openapi":
        return <Badge variant="secondary" className="font-normal">OpenAPI</Badge>;
      case "langflow":
        return <Badge variant="secondary" className="font-normal">Langflow</Badge>;
      default:
        return <Badge variant="outline" className="font-normal">{effectiveKind || "Custom"}</Badge>;
    }
  };

  const getSourceBadge = (source?: string) => {
    switch (source) {
      case "public-registry":
        return <Badge variant="outline" className="text-xs font-normal"><Globe className="h-3 w-3 mr-1" />Registry</Badge>;
      case "url":
        return <Badge variant="outline" className="text-xs font-normal"><Link2 className="h-3 w-3 mr-1" />URL</Badge>;
      case "files":
        return <Badge variant="outline" className="text-xs font-normal"><FileCode className="h-3 w-3 mr-1" />Files</Badge>;
      default:
        return null;
    }
  };

  // Get tools count helper
  const getToolsCount = (toolkit: ExtendedToolkit) => {
    if (toolkit.toolsCount) return toolkit.toolsCount;
    if (!toolkit.tools) return 0;
    if (Array.isArray(toolkit.tools)) return toolkit.tools.length;
    return 0;
  };

  // Check if connected - local environments don't need API key
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  const hasAuth = isLocalEnv || activeEnv?.apiKey;

  if (!activeEnv || !hasAuth) {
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
            <h3 className="text-lg font-semibold mb-2">No Environment Connected</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please connect to an environment to view your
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

      {/* CLI Reference - Enhanced */}
      <CLICommandsCard
        title="CLI Commands"
        description="Equivalent ADK CLI commands for toolkit management"
        categories={toolkitCommands}
        docsUrl={CLI_DOCS_URLS.toolkits}
      />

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
        <GridSkeleton items={6} columns={3} />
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
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleExport(toolkit); }}>
                          <Download className="mr-2 h-4 w-4" />
                          Export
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
                      {getKindBadge(toolkit.kind, toolkit)}
                      {/* Show MCP Source */}
                      {(toolkit.mcp?.source || toolkit.mcpConfig?.source) && 
                        getSourceBadge(toolkit.mcp?.source || toolkit.mcpConfig?.source)
                      }
                    </div>
                    {getStatusBadge(toolkit.status)}
                  </div>

                  {/* MCP Command Preview */}
                  {(toolkit.mcp?.command || toolkit.mcpConfig?.command) && (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Terminal className="h-3.5 w-3.5 flex-shrink-0" />
                      <code className="truncate">
                        {toolkit.mcp?.command || toolkit.mcpConfig?.command}
                      </code>
                    </div>
                  )}

                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Wrench className="h-4 w-4" />
                    <span>{getToolsCount(toolkit)} tools</span>
                  </div>

                  {/* Tool Preview - only for non-string tools */}
                  {toolkit.tools && Array.isArray(toolkit.tools) && toolkit.tools.length > 0 && 
                   typeof toolkit.tools[0] === 'object' && (
                    <div className="flex flex-wrap gap-1">
                      {(toolkit.tools as any[]).slice(0, 3).map((tool, index) => (
                        <Badge key={`${toolkit.name}-tool-${index}`} variant="outline" className="text-xs font-normal">
                          {tool.displayName || tool.name}
                        </Badge>
                      ))}
                      {toolkit.tools.length > 3 && (
                        <Badge variant="outline" className="text-xs font-normal">
                          +{toolkit.tools.length - 3} more
                        </Badge>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t">
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger>
                          Updated {formatRelativeTime(toolkit.updated_at || toolkit.updatedAt)}
                        </TooltipTrigger>
                        <TooltipContent>
                          {(toolkit.updated_at || toolkit.updatedAt)
                            ? new Date(toolkit.updated_at || toolkit.updatedAt!).toLocaleString()
                            : "Unknown"}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                    {/* Created By */}
                    {(toolkit.created_by_username || toolkit.createdBy) && (
                      <div className="flex items-center gap-1">
                        <User className="h-3 w-3" />
                        <span className="truncate max-w-[100px]">
                          {toolkit.created_by_username || toolkit.createdBy}
                        </span>
                      </div>
                    )}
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
        onDelete={handleDeleteClick}
        onExport={handleExport}
        onCompare={(toolkit) => { setCompareToolkit(toolkit); setCompareOpen(true); }}
        isExporting={isExporting}
        toolsMap={toolsMap}
        isLoadingTools={isLoadingTools}
      />

      {/* Cross-Environment Compare Dialog */}
      {compareToolkit && (
        <CrossEnvCompare
          open={compareOpen}
          onOpenChange={setCompareOpen}
          resourceType="toolkit"
          resourceName={compareToolkit.name}
          resourceDisplayName={compareToolkit.displayName || compareToolkit.name}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Toolkit</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{toolkitToDelete?.displayName || toolkitToDelete?.name}&quot;?
              This will also remove all tools in this toolkit. This action cannot be undone.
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
