"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  BookOpen,
  Search,
  MoreHorizontal,
  Trash2,
  Eye,
  RefreshCw,
  Filter,
  AlertCircle,
  Loader2,
  Copy,
  Check,
  Database,
  Calendar,
  Info,
  Bot,
  Sparkles,
  Settings,
  MessageSquare,
  Cpu,
  Layers,
  User,
  Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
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
import { toast } from "sonner";
import { useEnvironmentStore } from "@/lib/store";
import { useCachedKnowledgeBases, invalidateKnowledgeBasesCache } from "@/lib/hooks/use-dashboard-data";
import { CLICommandsCard, knowledgeBaseCommands, CLI_DOCS_URLS } from "@/components/dashboard";
import { SortableHeader, type SortConfig } from "@/components/ui/sortable-header";
import type { KnowledgeBase } from "@/types/orchestrate";

type KnowledgeBaseSortColumn = "name" | "agents" | "model" | "status" | "updated";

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

// ============================================================================
// Knowledge Base Detail Sheet
// ============================================================================

interface KnowledgeBaseDetailSheetProps {
  knowledgeBase: KnowledgeBase | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (kb: KnowledgeBase) => void;
}

function KnowledgeBaseDetailSheet({
  knowledgeBase,
  open,
  onOpenChange,
  onDelete,
}: KnowledgeBaseDetailSheetProps) {
  if (!knowledgeBase) return null;

  // Get status from vector_index or fallback
  const vectorStatus = knowledgeBase.vector_index?.status;
  const displayStatus = vectorStatus || knowledgeBase.status;

  const getStatusBadge = (status?: string) => {
    switch (status?.toLowerCase()) {
      case "active":
      case "ready":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Ready
          </Badge>
        );
      case "processing":
      case "indexing":
        return (
          <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
            Processing
          </Badge>
        );
      case "error":
      case "failed":
        return (
          <Badge variant="destructive">
            <AlertCircle className="w-3 h-3 mr-1.5" />
            Error
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            {status || "Unknown"}
          </Badge>
        );
    }
  };

  // Get display name with fallbacks
  const displayName = knowledgeBase.display_name || knowledgeBase.displayName || knowledgeBase.name;
  const updatedAt = knowledgeBase.updated_at || knowledgeBase.updatedAt;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-xl flex flex-col h-full p-0">
        <SheetHeader className="flex-shrink-0 px-6 pt-6 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-purple-500/10">
              <BookOpen className="h-5 w-5 text-purple-600" />
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="truncate text-lg">
                {displayName}
              </SheetTitle>
              <SheetDescription className="truncate">
                Knowledge Base Details
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 px-6" style={{ maxHeight: 'calc(100vh - 180px)' }}>
          <div className="space-y-6 pb-6">
            {/* Status Badge */}
            <div className="flex flex-wrap items-center gap-2">
              {getStatusBadge(displayStatus)}
              {knowledgeBase.vector_index?.status_msg && (
                <Badge variant="outline" className="text-xs">
                  {knowledgeBase.vector_index.status_msg}
                </Badge>
              )}
            </div>

            {/* Description */}
            {knowledgeBase.description && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                  <Info className="h-4 w-4" />
                  Description
                </h4>
                <p className="text-sm leading-relaxed">
                  {knowledgeBase.description}
                </p>
              </div>
            )}

            <Separator />

            {/* Identifiers */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                <Database className="h-4 w-4" />
                Identifiers
              </h4>
              <div className="space-y-2">
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                  <div className="flex flex-col min-w-0 flex-1 mr-2">
                    <span className="text-xs text-muted-foreground">ID</span>
                    <code className="text-xs font-mono truncate">
                      {knowledgeBase.id}
                    </code>
                  </div>
                  <CopyButton text={knowledgeBase.id} label="Copy ID" />
                </div>
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                  <div className="flex flex-col min-w-0 flex-1 mr-2">
                    <span className="text-xs text-muted-foreground">Name</span>
                    <span className="text-sm font-medium truncate">{knowledgeBase.name}</span>
                  </div>
                  <CopyButton text={knowledgeBase.name} label="Copy Name" />
                </div>
                {displayName !== knowledgeBase.name && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                    <div className="flex flex-col min-w-0 flex-1 mr-2">
                      <span className="text-xs text-muted-foreground">Display Name</span>
                      <span className="text-sm font-medium truncate">{displayName}</span>
                    </div>
                    <CopyButton text={displayName} label="Copy Display Name" />
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* Vector Index Configuration */}
            {knowledgeBase.vector_index && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                    <Layers className="h-4 w-4" />
                    Vector Index Configuration
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {knowledgeBase.vector_index.embeddings_model_name && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50 col-span-2">
                        <span className="text-xs text-muted-foreground block">Embeddings Model</span>
                        <div className="flex items-center gap-2 mt-1">
                          <Cpu className="h-3.5 w-3.5 text-blue-500" />
                          <code className="text-xs font-mono">{knowledgeBase.vector_index.embeddings_model_name}</code>
                        </div>
                      </div>
                    )}
                    {knowledgeBase.vector_index.chunk_size !== undefined && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Chunk Size</span>
                        <span className="text-sm font-medium">{knowledgeBase.vector_index.chunk_size}</span>
                      </div>
                    )}
                    {knowledgeBase.vector_index.chunk_overlap !== undefined && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Chunk Overlap</span>
                        <span className="text-sm font-medium">{knowledgeBase.vector_index.chunk_overlap}</span>
                      </div>
                    )}
                    {knowledgeBase.vector_index.top_k !== undefined && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Top K</span>
                        <span className="text-sm font-medium">{knowledgeBase.vector_index.top_k}</span>
                      </div>
                    )}
                    {knowledgeBase.vector_index.extraction_strategy && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Extraction Strategy</span>
                        <span className="text-sm font-medium capitalize">{knowledgeBase.vector_index.extraction_strategy}</span>
                      </div>
                    )}
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Conversational Search Settings */}
            {knowledgeBase.conversational_search_tool && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                    <MessageSquare className="h-4 w-4" />
                    Conversational Search
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {knowledgeBase.conversational_search_tool.language && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Language</span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Globe className="h-3.5 w-3.5" />
                          <span className="text-sm font-medium uppercase">{knowledgeBase.conversational_search_tool.language}</span>
                        </div>
                      </div>
                    )}
                    {knowledgeBase.conversational_search_tool.generation?.generated_response_length && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Response Length</span>
                        <span className="text-sm font-medium">{knowledgeBase.conversational_search_tool.generation.generated_response_length}</span>
                      </div>
                    )}
                    {knowledgeBase.conversational_search_tool.generation?.max_docs_passed_to_llm !== undefined && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Max Docs to LLM</span>
                        <span className="text-sm font-medium">{knowledgeBase.conversational_search_tool.generation.max_docs_passed_to_llm}</span>
                      </div>
                    )}
                    {knowledgeBase.conversational_search_tool.query_source && (
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Query Source</span>
                        <span className="text-sm font-medium">{knowledgeBase.conversational_search_tool.query_source}</span>
                      </div>
                    )}
                  </div>
                  
                  {/* Feature flags */}
                  <div className="flex flex-wrap gap-2 mt-2">
                    {knowledgeBase.conversational_search_tool.generation?.enabled && (
                      <Badge variant="outline" className="text-xs bg-green-500/5 text-green-600 border-green-200">
                        <Sparkles className="h-3 w-3 mr-1" />
                        Generation Enabled
                      </Badge>
                    )}
                    {knowledgeBase.conversational_search_tool.query_rewrite?.enabled && (
                      <Badge variant="outline" className="text-xs bg-blue-500/5 text-blue-600 border-blue-200">
                        <Settings className="h-3 w-3 mr-1" />
                        Query Rewrite
                      </Badge>
                    )}
                    {knowledgeBase.conversational_search_tool.hap_filtering?.output?.enabled && (
                      <Badge variant="outline" className="text-xs bg-purple-500/5 text-purple-600 border-purple-200">
                        HAP Filtering
                      </Badge>
                    )}
                  </div>

                  {/* Confidence Thresholds */}
                  {knowledgeBase.conversational_search_tool.confidence_thresholds && (
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Retrieval Confidence</span>
                        <span className="text-sm font-medium">{knowledgeBase.conversational_search_tool.confidence_thresholds.retrieval_confidence_threshold || 'Default'}</span>
                      </div>
                      <div className="py-2 px-3 rounded-lg bg-muted/50">
                        <span className="text-xs text-muted-foreground block">Response Confidence</span>
                        <span className="text-sm font-medium">{knowledgeBase.conversational_search_tool.confidence_thresholds.response_confidence_threshold || 'Default'}</span>
                      </div>
                    </div>
                  )}
                </div>
                <Separator />
              </>
            )}

            {/* Agent References */}
            {knowledgeBase.agent_references && knowledgeBase.agent_references.length > 0 && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                    <Bot className="h-4 w-4" />
                    Used by Agents ({knowledgeBase.agent_references.length})
                  </h4>
                  <div className="space-y-2">
                    {knowledgeBase.agent_references.map((agent) => (
                      <div key={agent.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50">
                        <div className="flex items-center gap-2">
                          <Bot className="h-4 w-4 text-primary" />
                          <span className="text-sm font-medium">{agent.display_name}</span>
                        </div>
                        <CopyButton text={agent.id} label="Copy Agent ID" />
                      </div>
                    ))}
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Timestamps & Creator */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" />
                Timestamps
              </h4>
              <div className="grid grid-cols-2 gap-2">
                {knowledgeBase.created_by && (
                  <div className="py-2 px-3 rounded-lg bg-muted/50 col-span-2">
                    <span className="text-xs text-muted-foreground block">Created By</span>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <User className="h-3.5 w-3.5" />
                      <span className="text-sm font-medium">{knowledgeBase.created_by}</span>
                    </div>
                  </div>
                )}
                {updatedAt && (
                  <div className="py-2 px-3 rounded-lg bg-muted/50 col-span-2">
                    <span className="text-xs text-muted-foreground block">Last Updated</span>
                    <span className="text-sm">{formatRelativeTime(updatedAt)}</span>
                    <span className="text-xs text-muted-foreground block mt-0.5">
                      {new Date(updatedAt).toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </ScrollArea>

        <SheetFooter className="flex-shrink-0 border-t px-6 py-4">
          <Button
            variant="destructive"
            className="w-full"
            onClick={() => onDelete(knowledgeBase)}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

// ============================================================================
// Main Page Component
// ============================================================================

export default function KnowledgeBasesPage() {
  // Use reactive selectors for environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  // Use cached knowledge bases
  const { data: knowledgeBases, isLoading, error: fetchError, refetch } = useCachedKnowledgeBases();
  
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedKB, setSelectedKB] = useState<KnowledgeBase | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [kbToDelete, setKbToDelete] = useState<KnowledgeBase | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [sortConfig, setSortConfig] = useState<SortConfig<KnowledgeBaseSortColumn>>({ column: null, direction: null });

  // Handle sort column changes
  const handleSort = useCallback((column: KnowledgeBaseSortColumn) => {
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

  // Filter and sort knowledge bases
  const filteredKnowledgeBases = useMemo(() => {
    let result = knowledgeBases.filter((kb) => {
      const displayName = kb.display_name || kb.displayName || kb.name;
      const matchesSearch =
        !searchQuery ||
        kb.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        displayName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        kb.description?.toLowerCase().includes(searchQuery.toLowerCase());

      // Get status from vector_index or fallback
      const vectorStatus = kb.vector_index?.status;
      const kbStatus = vectorStatus || kb.status;
      const matchesStatus =
        statusFilter === "all" || kbStatus?.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });

    // Apply sorting
    if (sortConfig.column && sortConfig.direction) {
      result.sort((a, b) => {
        let aValue: string | number = "";
        let bValue: string | number = "";

        switch (sortConfig.column) {
          case "name":
            aValue = (a.display_name || a.displayName || a.name || "").toLowerCase();
            bValue = (b.display_name || b.displayName || b.name || "").toLowerCase();
            break;
          case "agents":
            aValue = a.agent_references?.length || 0;
            bValue = b.agent_references?.length || 0;
            break;
          case "model":
            aValue = (a.vector_index?.embeddings_model_name || "").toLowerCase();
            bValue = (b.vector_index?.embeddings_model_name || "").toLowerCase();
            break;
          case "status":
            aValue = (a.vector_index?.status || a.status || "").toLowerCase();
            bValue = (b.vector_index?.status || b.status || "").toLowerCase();
            break;
          case "updated":
            aValue = a.updated_at || a.updatedAt || "";
            bValue = b.updated_at || b.updatedAt || "";
            break;
        }

        if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [knowledgeBases, searchQuery, statusFilter, sortConfig]);

  // Handlers
  const handleViewDetails = useCallback((kb: KnowledgeBase) => {
    setSelectedKB(kb);
    setDetailsOpen(true);
  }, []);

  const handleDeleteClick = useCallback((kb: KnowledgeBase) => {
    setKbToDelete(kb);
    setDeleteDialogOpen(true);
    setDetailsOpen(false);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!kbToDelete || !activeEnv || !activeEnv.apiKey) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/orchestrate/knowledge-bases/${kbToDelete.id}`, {
        method: "DELETE",
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
        } as HeadersInit,
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`Knowledge base "${kbToDelete.display_name || kbToDelete.displayName || kbToDelete.name}" deleted successfully`);
        // Invalidate cache and refetch
        invalidateKnowledgeBasesCache();
        refetch();
      } else {
        toast.error(result.error || "Failed to delete knowledge base");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete knowledge base");
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setKbToDelete(null);
    }
  }, [kbToDelete, activeEnv, refetch]);

  const getStatusBadge = (kb: KnowledgeBase) => {
    // Get status from vector_index or fallback
    const status = kb.vector_index?.status || kb.status;
    switch (status?.toLowerCase()) {
      case "active":
      case "ready":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            Ready
          </Badge>
        );
      case "processing":
      case "indexing":
        return (
          <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            Processing
          </Badge>
        );
      case "error":
      case "failed":
        return <Badge variant="destructive">Error</Badge>;
      default:
        return <Badge variant="secondary">{status || "Unknown"}</Badge>;
    }
  };

  // Check if connected
  // Check if connected - local environments don't need API key
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  const hasAuth = isLocalEnv || activeEnv?.apiKey;
  const isConnected = activeEnv?.isConnected && hasAuth;
  const error = fetchError?.message || null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <BookOpen className="h-8 w-8 text-purple-600" />
            Knowledge Bases
          </h1>
          <p className="text-muted-foreground mt-1">
            Manage knowledge bases for RAG-powered agents
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading || !isConnected}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-1 items-center gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search knowledge bases..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[130px]">
                  <Filter className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="processing">Processing</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="text-sm text-muted-foreground">
              {filteredKnowledgeBases.length} of {knowledgeBases.length} knowledge bases
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {!isConnected ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="font-semibold text-lg mb-2">No Environment Connected</h3>
              <p className="text-muted-foreground max-w-sm">
                Connect to an Orchestrate environment to view knowledge bases.
              </p>
            </div>
          ) : isLoading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Loading knowledge bases...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="h-12 w-12 text-destructive mb-4" />
              <h3 className="font-semibold text-lg mb-2">Failed to Load</h3>
              <p className="text-muted-foreground max-w-sm mb-4">{error}</p>
              <Button onClick={() => refetch()} variant="outline" size="sm">
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry
              </Button>
            </div>
          ) : filteredKnowledgeBases.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="font-semibold text-lg mb-2">No Knowledge Bases Found</h3>
              <p className="text-muted-foreground max-w-sm">
                {searchQuery || statusFilter !== "all"
                  ? "Try adjusting your search or filters."
                  : "Create knowledge bases using the ADK CLI to enable RAG for your agents."}
              </p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableHeader<KnowledgeBaseSortColumn>
                      column="name"
                      label="Name"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                      className="w-[300px]"
                    />
                    <SortableHeader<KnowledgeBaseSortColumn>
                      column="agents"
                      label="Agents"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                    <SortableHeader<KnowledgeBaseSortColumn>
                      column="model"
                      label="Embeddings Model"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                    <SortableHeader<KnowledgeBaseSortColumn>
                      column="status"
                      label="Status"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                    <SortableHeader<KnowledgeBaseSortColumn>
                      column="updated"
                      label="Updated"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                    <TableHead className="w-[70px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredKnowledgeBases.map((kb) => (
                    <TableRow
                      key={kb.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(kb)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded bg-purple-500/10">
                            <BookOpen className="h-4 w-4 text-purple-600" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium truncate">
                              {kb.display_name || kb.displayName || kb.name}
                            </div>
                            {kb.description && (
                              <div className="text-xs text-muted-foreground truncate max-w-[250px]">
                                {kb.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {kb.agent_references && kb.agent_references.length > 0 ? (
                          <Badge variant="outline" className="gap-1">
                            <Bot className="h-3 w-3" />
                            {kb.agent_references.length}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {kb.vector_index?.embeddings_model_name ? (
                          <code className="text-xs bg-muted px-1.5 py-0.5 rounded truncate max-w-[150px] block">
                            {kb.vector_index.embeddings_model_name.split('/').pop()}
                          </code>
                        ) : (
                          <span className="text-muted-foreground text-sm">—</span>
                        )}
                      </TableCell>
                      <TableCell>{getStatusBadge(kb)}</TableCell>
                      <TableCell className="text-muted-foreground">
                        {formatRelativeTime(kb.updated_at || kb.updatedAt)}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleViewDetails(kb)}>
                              <Eye className="h-4 w-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteClick(kb);
                              }}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* CLI Reference - Enhanced */}
      <CLICommandsCard
        title="CLI Reference"
        description="Equivalent ADK CLI commands for knowledge base management"
        categories={knowledgeBaseCommands}
        docsUrl={CLI_DOCS_URLS.knowledgeBases}
      />

      {/* Knowledge Base Details Sheet */}
      <KnowledgeBaseDetailSheet
        knowledgeBase={selectedKB}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onDelete={handleDeleteClick}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Knowledge Base</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{kbToDelete?.display_name || kbToDelete?.displayName || kbToDelete?.name}&quot;?
              This will also delete all ingested documents. This action cannot be undone.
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
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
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
