'use client';

import * as React from 'react';
import { useEnvironmentStore } from '@/lib/store';
import { useCachedModels, invalidateModelsCache } from '@/lib/hooks/use-dashboard-data';
import {
  Card,
  CardContent,
  CardHeader,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Search,
  RefreshCw,
  MoreHorizontal,
  Brain,
  Sparkles,
  Star,
  MessageSquare,
  Layers,
  AlertCircle,
  ChevronDown,
  Copy,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CLICommandsCard, modelCommands, CLI_DOCS_URLS } from '@/components/dashboard';
import { SortableHeader, type SortConfig } from '@/components/ui/sortable-header';
import type { ModelListEntry } from '@/types/orchestrate';

type ModelSortColumn = "name" | "id" | "type" | "tags";

// Model detail sheet component
function ModelDetailSheet({
  model,
  open,
  onClose,
}: {
  model: ModelListEntry | null;
  open: boolean;
  onClose: () => void;
}) {
  const [copiedId, setCopiedId] = React.useState(false);

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  if (!model) return null;

  const isRecommended = model.recommended || model.tags?.includes('preferred') || model.tags?.includes('recommended');
  const lifecycle = model.lifecycle?.[0];

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col p-6">
        <SheetHeader className="pb-4">
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-lg bg-blue-500/10">
              <Brain className="h-6 w-6 text-blue-500" />
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-xl truncate flex items-center gap-2">
                {model.label || model.name}
                {isRecommended && (
                  <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                )}
              </SheetTitle>
              <SheetDescription className="mt-1">
                Chat Model
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 -mx-6 px-6 mt-2" style={{ maxHeight: 'calc(100vh - 220px)' }}>
          <div className="space-y-6 pb-8">
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-2">Model ID</h4>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 bg-muted rounded-md text-sm font-mono break-all">
                  {model.id || model.name}
                </code>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => copyToClipboard(model.id || model.name)}
                >
                  {copiedId ? (
                    <Check className="h-4 w-4 text-green-500" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            {model.tags && model.tags.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Tags</h4>
                <div className="flex flex-wrap gap-2">
                  {model.tags.map((tag, index) => (
                    <Badge key={index} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-2">Type</h4>
              <Badge variant="outline">
                <MessageSquare className="h-3 w-3 mr-1" /> {model.type || 'Chat'}
              </Badge>
            </div>

            {model.description && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Description</h4>
                <p className="text-sm">{model.description}</p>
              </div>
            )}

            {lifecycle && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Lifecycle</h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Status</span>
                    <Badge variant="outline">{lifecycle.id}</Badge>
                  </div>
                  {lifecycle.start_date && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Start Date</span>
                      <span>{lifecycle.start_date}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {model.isCustom && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Custom Model</h4>
                <Badge variant="secondary">
                  <Sparkles className="h-3 w-3 mr-1" />
                  AI Gateway
                </Badge>
              </div>
            )}

            <div className="bg-muted/50 rounded-lg p-4 mt-4">
              <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                <Layers className="h-4 w-4" />
                Usage
              </h4>
              <p className="text-sm text-muted-foreground">
                Use this model ID in your agent configuration:
              </p>
              <code className="block mt-2 px-3 py-2 bg-background rounded text-xs font-mono break-all">
                llm: {model.id || model.name}
              </code>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

export default function ModelsPage() {
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = React.useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  
  // Use cached models
  const { data: models, isLoading: loading, error: fetchError, refetch } = useCachedModels();
  const error = fetchError?.message || null;
  
  const [searchQuery, setSearchQuery] = React.useState('');
  const [filterType, setFilterType] = React.useState<'all' | 'recommended'>('all');
  const [selectedModel, setSelectedModel] = React.useState<ModelListEntry | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = React.useState(false);
  const [sortConfig, setSortConfig] = React.useState<SortConfig<ModelSortColumn>>({ column: null, direction: null });

  // Handle sort column changes
  const handleSort = React.useCallback((column: ModelSortColumn) => {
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

  const handleViewDetails = (model: ModelListEntry) => {
    setSelectedModel(model);
    setDetailSheetOpen(true);
  };

  const filteredModels = React.useMemo(() => {
    let filtered = models;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (model) =>
          model.name.toLowerCase().includes(query) ||
          model.label?.toLowerCase().includes(query) ||
          model.id?.toLowerCase().includes(query) ||
          model.description?.toLowerCase().includes(query) ||
          model.tags?.some(tag => tag.toLowerCase().includes(query))
      );
    }

    if (filterType === 'recommended') {
      filtered = filtered.filter(m => 
        m.recommended || m.tags?.includes('preferred') || m.tags?.includes('recommended')
      );
    }

    // Apply sorting
    if (sortConfig.column && sortConfig.direction) {
      filtered = [...filtered].sort((a, b) => {
        let aValue: string = "";
        let bValue: string = "";

        switch (sortConfig.column) {
          case "name":
            aValue = (a.label || a.name || "").toLowerCase();
            bValue = (b.label || b.name || "").toLowerCase();
            break;
          case "id":
            aValue = (a.id || a.name || "").toLowerCase();
            bValue = (b.id || b.name || "").toLowerCase();
            break;
          case "type":
            aValue = (a.type || "chat").toLowerCase();
            bValue = (b.type || "chat").toLowerCase();
            break;
          case "tags":
            aValue = (a.tags?.join(",") || "").toLowerCase();
            bValue = (b.tags?.join(",") || "").toLowerCase();
            break;
        }

        if (aValue < bValue) return sortConfig.direction === "asc" ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [models, searchQuery, filterType, sortConfig]);

  const stats = React.useMemo(() => ({
    total: models.length,
    recommended: models.filter(m => 
      m.recommended || m.tags?.includes('preferred') || m.tags?.includes('recommended')
    ).length,
  }), [models]);

  // Check if connected - local environments don't need API key
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  const hasAuth = isLocalEnv || activeEnv?.apiKey;

  if (!hasAuth) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-200px)]">
        <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold mb-2">No Environment Selected</h2>
        <p className="text-muted-foreground text-center max-w-md">
          Please select an Orchestrate environment from the Environments page to view models.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Models</h1>
          <p className="text-muted-foreground">
            View available LLM chat models for your agents
          </p>
        </div>
        <Button onClick={() => refetch()} disabled={loading}>
          <RefreshCw className={cn('h-4 w-4 mr-2', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {models.length > 0 && error && (
        <div className="flex items-center gap-2 p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-600 dark:text-yellow-400">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <span className="text-sm">
            Models API not available for this instance. Showing common watsonx.ai models as reference.
            Use the CLI command <code className="px-1 py-0.5 rounded bg-muted">orchestrate models list</code> to see available models.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-500/10">
                <Brain className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Chat Models</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-yellow-500/10">
                <Star className="h-6 w-6 text-yellow-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Recommended</p>
                <p className="text-2xl font-bold">{stats.recommended}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-muted-foreground" />
              <h3 className="font-semibold">Chat Models</h3>
              <Badge variant="secondary">{stats.total}</Badge>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search models..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    Filter
                    <ChevronDown className="h-4 w-4 ml-2" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setFilterType('all')}>
                    All Models
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setFilterType('recommended')}>
                    <Star className="h-4 w-4 mr-2 text-yellow-500" />
                    Recommended Only
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-6">
          {error ? (
            <div className="flex flex-col items-center justify-center py-12">
              <AlertCircle className="h-12 w-12 text-destructive mb-4" />
              <p className="text-destructive font-medium">{error}</p>
              <Button variant="outline" onClick={() => refetch()} className="mt-4">
                Try Again
              </Button>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredModels.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Brain className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                {searchQuery
                  ? 'No models found matching your search'
                  : 'No models available'}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHeader<ModelSortColumn>
                    column="name"
                    label="Model"
                    sortConfig={sortConfig}
                    onSort={handleSort}
                  />
                  <SortableHeader<ModelSortColumn>
                    column="id"
                    label="ID"
                    sortConfig={sortConfig}
                    onSort={handleSort}
                  />
                  <SortableHeader<ModelSortColumn>
                    column="type"
                    label="Type"
                    sortConfig={sortConfig}
                    onSort={handleSort}
                  />
                  <SortableHeader<ModelSortColumn>
                    column="tags"
                    label="Tags"
                    sortConfig={sortConfig}
                    onSort={handleSort}
                  />
                  <TableHead className="w-[70px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredModels.map((model, index) => {
                  const isRecommended = model.recommended || model.tags?.includes('preferred') || model.tags?.includes('recommended');

                  return (
                    <TableRow
                      key={model.id || model.name || index}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(model)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10">
                            <Brain className="h-4 w-4 text-blue-500" />
                          </div>
                          <div>
                            <div className="font-medium flex items-center gap-2">
                              {model.label || model.name}
                              {isRecommended && (
                                <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                              )}
                            </div>
                            {model.description && (
                              <p className="text-xs text-muted-foreground truncate max-w-[300px]">
                                {model.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="text-xs bg-muted px-2 py-1 rounded">
                          {(model.id || model.name).length > 40
                            ? (model.id || model.name).substring(0, 40) + '...'
                            : model.id || model.name}
                        </code>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">
                          {model.type || 'Chat'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {model.tags?.slice(0, 3).map((tag, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {tag}
                            </Badge>
                          ))}
                          {model.tags && model.tags.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{model.tags.length - 3}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => {
                              e.stopPropagation();
                              handleViewDetails(model);
                            }}>
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => {
                              e.stopPropagation();
                              navigator.clipboard.writeText(model.id || model.name);
                            }}>
                              <Copy className="h-4 w-4 mr-2" />
                              Copy Model ID
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* CLI Reference - Enhanced */}
      <CLICommandsCard
        title="CLI Reference"
        description="Equivalent ADK CLI commands for model management"
        categories={modelCommands}
        docsUrl={CLI_DOCS_URLS.models}
      />

      <ModelDetailSheet
        model={selectedModel}
        open={detailSheetOpen}
        onClose={() => {
          setDetailSheetOpen(false);
          setSelectedModel(null);
        }}
      />
    </div>
  );
}
