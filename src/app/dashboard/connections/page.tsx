"use client";

import { useState, useMemo } from "react";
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
import { useCachedConnections } from "@/lib/hooks/use-dashboard-data";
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
}: {
  connection: ExtendedConnection | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!connection) return null;

  const getTypeBadge = (type?: string) => {
    switch (type) {
      case "oauth":
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-200">OAuth</Badge>;
      case "api_key":
        return <Badge className="bg-purple-500/10 text-purple-600 border-purple-200">API Key</Badge>;
      case "basic":
        return <Badge className="bg-orange-500/10 text-orange-600 border-orange-200">Basic Auth</Badge>;
      case "bearer":
        return <Badge className="bg-cyan-500/10 text-cyan-600 border-cyan-200">Bearer</Badge>;
      default:
        return <Badge variant="outline">{type || "Unknown"}</Badge>;
    }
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

        <ScrollArea className="flex-1 -mx-6 px-6 mt-2">
          <div className="space-y-6 pb-8">
            {/* Quick Stats */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Key className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Auth Type</span>
                </div>
                {getTypeBadge(connection.type)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Settings2 className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Status</span>
                </div>
                {getStatusBadge(connection.status)}
              </div>
            </div>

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
                  <span className="text-muted-foreground">ID</span>
                  <div className="flex items-center gap-1">
                    <code className="text-xs font-mono">{connection.id.slice(0, 12)}...</code>
                    <CopyButton text={connection.id} label="Copy ID" />
                  </div>
                </div>
                {connection.createdOn && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created</span>
                    <span className="text-xs">
                      {new Date(connection.createdOn).toLocaleString()}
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
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedConnection, setSelectedConnection] = useState<ExtendedConnection | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Use cached connections data from dashboard store
  const {
    data: connections,
    isLoading,
    error,
    refetch,
  } = useCachedConnections();

  // Filter connections based on search, type, and status
  const filteredConnections = ((connections || []) as ExtendedConnection[]).filter((connection) => {
    const matchesSearch =
      !searchQuery ||
      connection.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      connection.displayName?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesType = typeFilter === "all" || connection.type === typeFilter;
    
    const matchesStatus = statusFilter === "all" || 
      (statusFilter === "active" && connection.status === "active") ||
      (statusFilter === "inactive" && connection.status === "inactive") ||
      connection.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  const getTypeBadge = (type?: string) => {
    switch (type) {
      case "oauth":
        return (
          <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">
            OAuth
          </Badge>
        );
      case "api_key":
        return (
          <Badge className="bg-purple-500/10 text-purple-500 border-purple-500/20">
            API Key
          </Badge>
        );
      case "basic":
        return (
          <Badge className="bg-orange-500/10 text-orange-500 border-orange-500/20">
            Basic Auth
          </Badge>
        );
      case "bearer":
        return (
          <Badge className="bg-cyan-500/10 text-cyan-500 border-cyan-500/20">
            Bearer
          </Badge>
        );
      default:
        return <Badge variant="outline">{type || "Unknown"}</Badge>;
    }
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

  if (!activeEnv?.apiKey) {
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
            <h3 className="text-lg font-semibold mb-2">No API Key Set</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please set an API key for your environment to view your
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
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredConnections.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8">
                      <Link2 className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-muted-foreground">
                        {connections?.length === 0
                          ? "No connections found in this instance"
                          : "No connections match your search criteria"}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredConnections.map((connection) => (
                    <TableRow 
                      key={connection.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(connection)}
                    >
                      <TableCell>
                        <div>
                          <p className="font-medium">
                            {connection.displayName || connection.name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {connection.name}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>{getTypeBadge(connection.type)}</TableCell>
                      <TableCell>{getStatusBadge(connection.status)}</TableCell>
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger className="text-muted-foreground">
                              {formatRelativeTime(connection.updatedAt)}
                            </TooltipTrigger>
                            <TooltipContent>
                              {connection.updatedAt
                                ? new Date(connection.updatedAt).toLocaleString()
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
                              onClick={(e) => { e.stopPropagation(); navigator.clipboard.writeText(connection.id); }}
                            >
                              <Copy className="mr-2 h-4 w-4" />
                              Copy ID
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => e.stopPropagation()}>
                              <RefreshCw className="mr-2 h-4 w-4" />
                              Test Connection
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600" onClick={(e) => e.stopPropagation()}>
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

      {/* Connection Details Sheet */}
      <ConnectionDetailSheet
        connection={selectedConnection}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
      />
    </div>
  );
}
