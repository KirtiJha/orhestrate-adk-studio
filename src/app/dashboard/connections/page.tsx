"use client";

import { useState, useMemo, useCallback } from "react";
import {
  Link2,
  Plus,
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
  ChevronRight,
  Info,
  Key,
  Shield,
  Settings2,
  Server,
  FileCode,
  Globe,
  Users,
  CheckCircle2,
  XCircle,
  ExternalLink,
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "sonner";
import { useEnvironmentStore } from "@/lib/store";
import { useCachedConnections } from "@/lib/hooks/use-dashboard-data";
import { CLICommandsCard, connectionCommands, CLI_DOCS_URLS, CrossEnvCompare } from "@/components/dashboard";
import { useDebouncedValue } from "@/lib/performance/debounce";
import { TableSkeleton } from "@/lib/performance/skeletons";
import { SortableHeader, type SortConfig } from "@/components/ui/sortable-header";
import type { Connection } from "@/types/orchestrate";

// Extended connection type for additional fields from API
interface ExtendedConnection extends Connection {
  baseUrl?: string;
  authType?: string;
  scopes?: string[];
  clientId?: string;
  tokenUrl?: string;
  authorizationUrl?: string;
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

function ConnectionDetailSheet({
  connection,
  open,
  onOpenChange,
  onExport,
  onCompare,
  isExporting,
}: {
  connection: ExtendedConnection | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExport: (connection: ExtendedConnection) => void;
  onCompare: (connection: ExtendedConnection) => void;
  isExporting: boolean;
}) {
  if (!connection) return null;

  // Get auth type from multiple possible fields
  const getAuthType = () => {
    return connection.security_scheme
      || connection.kind 
      || connection.connection_type 
      || connection.environments?.draft?.kind 
      || connection.environments?.live?.kind;
  };

  const getTypeBadge = (kind?: string) => {
    const authType = kind?.toLowerCase();
    if (authType?.includes('oauth')) {
      return <Badge variant="secondary" className="font-normal">OAuth</Badge>;
    }
    if (authType === 'key_value' || authType?.includes('key_value') || authType === 'api_key' || authType === 'apikey') {
      return <Badge variant="secondary" className="font-normal">API Key</Badge>;
    }
    if (authType === 'basic' || authType === 'basic_auth') {
      return <Badge variant="secondary" className="font-normal">Basic</Badge>;
    }
    if (authType === 'bearer' || authType === 'bearer_token') {
      return <Badge variant="secondary" className="font-normal">Bearer</Badge>;
    }
    if (authType === 'api_key_auth') {
      return <Badge variant="secondary" className="font-normal">API Key</Badge>;
    }
    if (authType === 'none' || authType === 'no_auth') {
      return <Badge variant="outline" className="font-normal">None</Badge>;
    }
    return <Badge variant="outline" className="font-normal text-muted-foreground">{kind || "Unknown"}</Badge>;
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "active":
      case "live":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Active
          </Badge>
        );
      case "inactive":
      case "draft":
        return (
          <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Inactive
          </Badge>
        );
      case "error":
        return (
          <Badge className="bg-red-500/10 text-red-500 border-red-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 mr-1.5" />
            Error
          </Badge>
        );
      default:
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Active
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
              <Link2 className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-xl truncate">
                {connection.displayName || connection.name}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 mt-1">
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                  {connection.name}
                </code>
                <CopyButton text={connection.name} label="Copy name" />
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 -mx-6 px-6 mt-2" style={{ maxHeight: 'calc(100vh - 220px)' }}>
          <div className="space-y-6 pb-8">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Key className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Auth Type</span>
                </div>
                {getTypeBadge(getAuthType())}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Globe className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Environment</span>
                </div>
                <Badge variant={connection.environment === 'live' ? 'default' : 'secondary'} className="font-normal">
                  {connection.environment === 'live' ? 'Live' : 'Draft'}
                </Badge>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Users className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Preference</span>
                </div>
                <Badge variant="outline" className="font-normal">
                  {connection.preference === 'team' ? 'Team' : 'Personal'}
                </Badge>
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Settings2 className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Credentials</span>
                </div>
                {connection.credentials_entered ? (
                  <Badge variant="outline" className="font-normal text-green-600 dark:text-green-400">
                    <CheckCircle2 className="h-3 w-3 mr-1" />
                    Configured
                  </Badge>
                ) : (
                  <Badge variant="outline" className="font-normal text-amber-600 dark:text-amber-400">
                    <XCircle className="h-3 w-3 mr-1" />
                    Pending
                  </Badge>
                )}
              </div>
            </div>

            {/* SSO Status */}
            {connection.sso !== undefined && (
              <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                <span className="text-sm text-muted-foreground">Single Sign-On (SSO)</span>
                <Badge variant="outline" className="font-normal">
                  {connection.sso ? 'Enabled' : 'Disabled'}
                </Badge>
              </div>
            )}

            {/* Description */}
            {connection.description && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <FileCode className="h-4 w-4" />
                  Description
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {connection.description}
                </p>
              </div>
            )}

            <Separator />

            {/* Connection Details */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Server className="h-4 w-4" />
                Connection Details
              </h4>
              <div className="space-y-2">
                {connection.server_url && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-sm text-muted-foreground">Server URL</span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs truncate max-w-[200px]">{connection.server_url}</code>
                      <CopyButton text={connection.server_url} label="Copy URL" />
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6"
                        onClick={() => window.open(connection.server_url, '_blank')}
                      >
                        <ExternalLink className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                )}
                {connection.baseUrl && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-sm text-muted-foreground">Base URL</span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs truncate max-w-[200px]">{connection.baseUrl}</code>
                      <CopyButton text={connection.baseUrl} label="Copy URL" />
                    </div>
                  </div>
                )}
                {connection.tokenUrl && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-sm text-muted-foreground">Token URL</span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs truncate max-w-[180px]">{connection.tokenUrl}</code>
                      <CopyButton text={connection.tokenUrl} />
                    </div>
                  </div>
                )}
                {connection.authorizationUrl && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-sm text-muted-foreground">Auth URL</span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs truncate max-w-[180px]">{connection.authorizationUrl}</code>
                      <CopyButton text={connection.authorizationUrl} />
                    </div>
                  </div>
                )}
                {connection.clientId && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-sm text-muted-foreground">Client ID</span>
                    <div className="flex items-center gap-2">
                      <code className="text-xs font-mono">{connection.clientId.slice(0, 20)}...</code>
                      <CopyButton text={connection.clientId} label="Copy Client ID" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Scopes */}
            {connection.scopes && connection.scopes.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    Scopes
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {connection.scopes.map((scope, index) => (
                      <Badge key={index} variant="outline" className="text-xs">
                        {scope}
                      </Badge>
                    ))}
                  </div>
                </div>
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
                  <span className="text-muted-foreground">Connection ID</span>
                  <div className="flex items-center gap-1">
                    <code className="text-xs font-mono">{(connection.connection_id || connection.id || '').slice(0, 12)}...</code>
                    <CopyButton text={connection.connection_id || connection.id || ''} label="Copy ID" />
                  </div>
                </div>
                {connection.app_id && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">App ID</span>
                    <div className="flex items-center gap-1">
                      <code className="text-xs font-mono">{connection.app_id}</code>
                      <CopyButton text={connection.app_id} label="Copy App ID" />
                    </div>
                  </div>
                )}
                {(connection.created_on || connection.createdOn) && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created</span>
                    <span className="text-xs">
                      {new Date(connection.created_on || connection.createdOn!).toLocaleString()}
                    </span>
                  </div>
                )}
                {connection.updatedAt && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="text-xs">
                      {new Date(connection.updatedAt).toLocaleString()}
                    </span>
                  </div>
                )}
                {connection.createdBy && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created By</span>
                    <span className="text-xs">{connection.createdBy}</span>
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
            onClick={() => onExport(connection)}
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
            onClick={() => onCompare(connection)}
          >
            <GitCompareArrows className="mr-2 h-4 w-4" />
            Compare
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

export default function ConnectionsPage() {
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
  const [selectedConnection, setSelectedConnection] = useState<ExtendedConnection | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareConnection, setCompareConnection] = useState<ExtendedConnection | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null); // Track which connection is being deleted

  // Sort state for table columns
  type ConnectionSortColumn = "name" | "type" | "environment" | "created";
  const [sortConfig, setSortConfig] = useState<SortConfig<ConnectionSortColumn>>({
    column: null,
    direction: null,
  });

  const handleSort = useCallback((column: ConnectionSortColumn) => {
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

  // Use cached connections data from dashboard store
  const {
    data: connections,
    isLoading,
    error,
    refetch,
  } = useCachedConnections();

  // Filter and sort connections based on search, type, and status
  const filteredConnections = useMemo(() => {
    let result = ((connections || []) as ExtendedConnection[]).filter((connection) => {
      const matchesSearch =
        !debouncedSearchQuery ||
        connection.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        connection.displayName?.toLowerCase().includes(debouncedSearchQuery.toLowerCase());

      const matchesType = typeFilter === "all" || connection.type === typeFilter;
      
      const matchesStatus = statusFilter === "all" || 
        (statusFilter === "active" && connection.status === "active") ||
        (statusFilter === "inactive" && connection.status === "inactive") ||
        connection.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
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
            aValue = (a.type || "").toLowerCase();
            bValue = (b.type || "").toLowerCase();
            break;
          case "environment":
            aValue = (a.environment || "").toLowerCase();
            bValue = (b.environment || "").toLowerCase();
            break;
          case "created":
            aValue = (a.created_on || a.createdOn) ? new Date(a.created_on || a.createdOn || "").getTime() : 0;
            bValue = (b.created_on || b.createdOn) ? new Date(b.created_on || b.createdOn || "").getTime() : 0;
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
  }, [connections, debouncedSearchQuery, typeFilter, statusFilter, sortConfig]);

  // Export handler
  const handleExport = useCallback(async (connection: ExtendedConnection) => {
    if (!activeEnv || !activeEnv.apiKey) return;

    setIsExporting(true);
    try {
      const response = await fetch(`/api/orchestrate/connections/${connection.id}/export`, {
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
          "x-orchestrate-deployment": activeEnv.type || 'local',
        } as HeadersInit,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to export connection");
      }

      const contentDisposition = response.headers.get('Content-Disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const filename = filenameMatch ? filenameMatch[1] : `${connection.name || 'connection'}.yaml`;

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(`Connection "${connection.displayName || connection.name}" exported successfully`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to export connection");
      console.error("Export error:", error);
    } finally {
      setIsExporting(false);
    }
  }, [activeEnv]);

  // Delete handler
  const handleDelete = useCallback(async (connection: ExtendedConnection) => {
    if (!activeEnv) return;

    // Use app_id for CLI deletion (local), or id for API deletion (cloud/cpd)
    const connectionId = connection.app_id || connection.id;
    const displayName = connection.displayName || connection.name || connectionId;
    
    // Confirm deletion
    if (!window.confirm(`Are you sure you want to delete connection "${displayName}"? This action cannot be undone.`)) {
      return;
    }

    setIsDeleting(connectionId);
    try {
      const response = await fetch(`/api/orchestrate/connections/${encodeURIComponent(connectionId)}`, {
        method: 'DELETE',
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey || '',
          "x-orchestrate-deployment": activeEnv.type || 'local',
        } as HeadersInit,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to delete connection");
      }

      toast.success(`Connection "${displayName}" deleted successfully`);
      
      // Refresh the connections list
      refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to delete connection");
      console.error("Delete error:", error);
    } finally {
      setIsDeleting(null);
    }
  }, [activeEnv, refetch]);

  // Get auth type from multiple possible fields
  const getAuthType = (connection: ExtendedConnection) => {
    return connection.auth_type  // CLI verbose output
      || connection.security_scheme
      || connection.kind 
      || connection.type  // API response type field
      || connection.connection_type 
      || connection.authType
      || connection.environments?.draft?.kind 
      || connection.environments?.live?.kind;
  };

  const getTypeBadge = (kind?: string) => {
    const authType = kind?.toLowerCase();
    if (authType?.includes('oauth')) {
      return <Badge variant="secondary" className="font-normal">OAuth</Badge>;
    }
    if (authType === 'key_value' || authType?.includes('key_value') || authType === 'api_key' || authType === 'apikey') {
      return <Badge variant="secondary" className="font-normal">API Key</Badge>;
    }
    if (authType === 'basic' || authType === 'basic_auth') {
      return <Badge variant="secondary" className="font-normal">Basic</Badge>;
    }
    if (authType === 'bearer' || authType === 'bearer_token') {
      return <Badge variant="secondary" className="font-normal">Bearer</Badge>;
    }
    if (authType === 'api_key_auth') {
      return <Badge variant="secondary" className="font-normal">API Key</Badge>;
    }
    if (authType === 'none' || authType === 'no_auth') {
      return <Badge variant="outline" className="font-normal">None</Badge>;
    }
    return <Badge variant="outline" className="font-normal text-muted-foreground">{kind || "Unknown"}</Badge>;
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "active":
      case "live":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Active
          </Badge>
        );
      case "inactive":
      case "draft":
        return (
          <Badge variant="secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Inactive
          </Badge>
        );
      case "error":
        return (
          <Badge className="bg-red-500/10 text-red-500 border-red-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 mr-1.5" />
            Error
          </Badge>
        );
      default:
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Active
          </Badge>
        );
    }
  };

  const handleViewDetails = (connection: ExtendedConnection) => {
    setSelectedConnection(connection);
    setDetailsOpen(true);
  };

  // Check if connected - local environments don't need API key
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  const hasAuth = isLocalEnv || activeEnv?.apiKey;

  if (!activeEnv || !hasAuth) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Connections</h1>
          <p className="text-muted-foreground mt-2">
            View and manage your external connections
          </p>
        </div>
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Link2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Environment Connected</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please connect to an environment to view your
              connections.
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
          <h1 className="text-3xl font-bold tracking-tight">Connections</h1>
          <p className="text-muted-foreground mt-2">
            Manage external service connections in {activeEnv.name}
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
              Import Connection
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
                orchestrate connections list
              </code>
              <code className="text-sm bg-muted p-2 rounded block">
                orchestrate connections import -f ./connection.yaml
              </code>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* CLI Reference - Enhanced */}
      <CLICommandsCard
        title="CLI Commands"
        description="Equivalent ADK CLI commands for connection management"
        categories={connectionCommands}
        docsUrl={CLI_DOCS_URLS.connections}
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search connections..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[140px]">
            <Key className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="oauth">OAuth</SelectItem>
            <SelectItem value="api_key">API Key</SelectItem>
            <SelectItem value="basic">Basic Auth</SelectItem>
            <SelectItem value="bearer">Bearer</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[130px]">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
            <SelectItem value="error">Error</SelectItem>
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
                Failed to load connections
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

      {/* Connections Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Connections</CardTitle>
          <CardDescription>
            {isLoading
              ? "Loading..."
              : `${filteredConnections.length} connection${filteredConnections.length !== 1 ? "s" : ""} found`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <TableSkeleton rows={8} columns={7} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <SortableHeader
                      column="name"
                      label="Name"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      column="type"
                      label="Type"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      column="environment"
                      label="Environment"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead>Preference</TableHead>
                  <TableHead>Credentials</TableHead>
                  <TableHead>
                    <SortableHeader
                      column="created"
                      label="Created"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredConnections.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8">
                      <Link2 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-muted-foreground">
                        {connections?.length === 0
                          ? "No connections found in this instance"
                          : "No connections match your search criteria"}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredConnections.map((connection, index) => (
                    <TableRow 
                      key={`${connection.connection_id || connection.id || index}-${connection.environment || 'default'}`}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(connection)}
                    >
                      <TableCell>
                        <div>
                          <p className="font-medium">
                            {connection.displayName || connection.name}
                          </p>
                          {connection.server_url && (
                            <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                              {connection.server_url.replace(/^https?:\/\//, '')}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getTypeBadge(getAuthType(connection))}</TableCell>
                      <TableCell>
                        <Badge variant={connection.environment === 'live' ? 'default' : 'secondary'} className="font-normal">
                          {connection.environment === 'live' ? 'Live' : 'Draft'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-normal">
                          {connection.preference === 'team' ? 'Team' : 'Personal'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {connection.credentials_entered ? (
                          <Badge variant="outline" className="font-normal text-green-600 dark:text-green-400">
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            Configured
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="font-normal text-amber-600 dark:text-amber-400">
                            <XCircle className="h-3 w-3 mr-1" />
                            Pending
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger className="text-muted-foreground text-sm">
                              {formatRelativeTime(connection.created_on || connection.createdOn)}
                            </TooltipTrigger>
                            <TooltipContent>
                              {(connection.created_on || connection.createdOn)
                                ? new Date(connection.created_on || connection.createdOn!).toLocaleString()
                                : "Unknown"}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleViewDetails(connection); }}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(connection.name); }}
                            >
                              <Copy className="mr-2 h-4 w-4" />
                              Copy Name
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(connection.connection_id || connection.id || ''); }}
                            >
                              <Copy className="mr-2 h-4 w-4" />
                              Copy ID
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleExport(connection); }}>
                              <Download className="mr-2 h-4 w-4" />
                              Export
                            </DropdownMenuItem>
                            {connection.server_url && (
                              <DropdownMenuItem
                                onClick={(e) => { e.stopPropagation(); window.open(connection.server_url, '_blank'); }}
                              >
                                <ExternalLink className="mr-2 h-4 w-4" />
                                Open Server URL
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={(e) => e.stopPropagation()}>
                              <RefreshCw className="mr-2 h-4 w-4" />
                              Test Connection
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              className="text-red-600" 
                              onClick={(e) => { 
                                e.stopPropagation(); 
                                handleDelete(connection); 
                              }}
                              disabled={isDeleting === (connection.app_id || connection.id)}
                            >
                              {isDeleting === (connection.app_id || connection.id) ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="mr-2 h-4 w-4" />
                              )}
                              {isDeleting === (connection.app_id || connection.id) ? 'Deleting...' : 'Delete'}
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

      {/* Connection Details Sheet */}
      <ConnectionDetailSheet
        connection={selectedConnection}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onExport={handleExport}
        onCompare={(connection) => { setCompareConnection(connection); setCompareOpen(true); }}
        isExporting={isExporting}
      />

      {/* Cross-Environment Compare Dialog */}
      {compareConnection && (
        <CrossEnvCompare
          open={compareOpen}
          onOpenChange={setCompareOpen}
          resourceType="connection"
          resourceName={compareConnection.name || compareConnection.app_id || ''}
          resourceDisplayName={compareConnection.name || compareConnection.app_id}
        />
      )}
    </div>
  );
}
