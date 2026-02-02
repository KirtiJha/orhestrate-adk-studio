'use client';

import * as React from 'react';
import { useEnvironmentStore } from '@/lib/store';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Search,
  RefreshCw,
  MoreHorizontal,
  Brain,
  Sparkles,
  Star,
  MessageSquare,
  BookOpen,
  Layers,
  AlertCircle,
  ChevronDown,
  Copy,
  Check,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ModelListEntry } from '@/types/orchestrate';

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

  const modelType = model.type || 'chat';
  const isEmbedding = modelType === 'embedding' || model.tags?.includes('embedding');
  const isRecommended = model.recommended || model.tags?.includes('preferred');
  const lifecycle = model.lifecycle?.[0];

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-xl flex flex-col h-full">
        <SheetHeader className="flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg",
              isEmbedding ? "bg-purple-500/10" : "bg-blue-500/10"
            )}>
              {isEmbedding ? (
                <BookOpen className={cn("h-5 w-5", "text-purple-500")} />
              ) : (
                <Brain className={cn("h-5 w-5", "text-blue-500")} />
              )}
            </div>
            <div>
              <SheetTitle className="text-left flex items-center gap-2">
                {model.label || model.name}
                {isRecommended && (
                  <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                )}
              </SheetTitle>
              <SheetDescription className="text-left">
                {isEmbedding ? 'Embedding Model' : 'Chat Model'}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1 -mx-6 px-6 overflow-y-auto">
          <div className="space-y-6 py-4">
            {/* Model ID */}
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

            {/* Tags */}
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

            {/* Type */}
            <div>
              <h4 className="text-sm font-medium text-muted-foreground mb-2">Type</h4>
              <Badge variant={isEmbedding ? 'default' : 'outline'}>
                {isEmbedding ? (
                  <><BookOpen className="h-3 w-3 mr-1" /> Embedding</>
                ) : (
                  <><MessageSquare className="h-3 w-3 mr-1" /> Chat</>
                )}
              </Badge>
            </div>

            {/* Description */}
            {model.description && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Description</h4>
                <p className="text-sm">{model.description}</p>
              </div>
            )}

            {/* Lifecycle */}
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

            {/* Custom Model */}
            {model.isCustom && (
              <div>
                <h4 className="text-sm font-medium text-muted-foreground mb-2">Custom Model</h4>
                <Badge variant="secondary">
                  <Sparkles className="h-3 w-3 mr-1" />
                  AI Gateway
                </Badge>
              </div>
            )}

            {/* Usage Info */}
            <div className="bg-muted/50 rounded-lg p-4 mt-4">
              <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                <Layers className="h-4 w-4" />
                Usage
              </h4>
              <p className="text-sm text-muted-foreground">
                {isEmbedding
                  ? 'This embedding model can be used for knowledge bases to convert documents into vector representations for semantic search.'
                  : 'This chat model can be used with agents to power conversational AI capabilities.'}
              </p>
              {isRecommended && (
                <p className="text-sm text-yellow-600 dark:text-yellow-500 mt-2 flex items-center gap-1">
                  <Star className="h-3 w-3 fill-current" />
                  Recommended model for optimal performance
                </p>
              )}
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

export default function ModelsPage() {
  // Use reactive selectors for environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = React.useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  const [models, setModels] = React.useState<ModelListEntry[]>([]);
  const [embeddingsModels, setEmbeddingsModels] = React.useState<ModelListEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [filterType, setFilterType] = React.useState<'all' | 'chat' | 'embedding' | 'recommended'>('all');
  const [selectedModel, setSelectedModel] = React.useState<ModelListEntry | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState('chat');

  const fetchModels = React.useCallback(async () => {
    if (!activeEnv?.apiKey) {
      setError('No environment selected');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Fetch chat models
      const chatResponse = await fetch('/api/orchestrate/models', {
        headers: {
          'x-orchestrate-endpoint': activeEnv.url,
          'x-orchestrate-apikey': activeEnv.apiKey,
          'x-orchestrate-deployment': activeEnv.type || 'local',
        },
      });

      // Fetch embeddings models
      const embeddingsResponse = await fetch('/api/orchestrate/models?type=embeddings', {
        headers: {
          'x-orchestrate-endpoint': activeEnv.url,
          'x-orchestrate-apikey': activeEnv.apiKey,
          'x-orchestrate-deployment': activeEnv.type || 'local',
        },
      });

      if (!chatResponse.ok) {
        const errorData = await chatResponse.json();
        throw new Error(errorData.error || 'Failed to fetch models');
      }

      const chatData = await chatResponse.json();
      const embeddingsData = embeddingsResponse.ok ? await embeddingsResponse.json() : { data: [] };

      setModels(chatData.data || []);
      setEmbeddingsModels(embeddingsData.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch models');
    } finally {
      setLoading(false);
    }
  }, [activeEnv?.apiKey, activeEnv?.url, activeEnv?.type]);

  React.useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  const handleViewDetails = (model: ModelListEntry) => {
    setSelectedModel(model);
    setDetailSheetOpen(true);
  };

  // Combined models for "all" view
  const allModels = React.useMemo(() => {
    const chatModelsWithType = models.map(m => ({ ...m, type: m.type || 'chat' }));
    const embeddingModelsWithType = embeddingsModels.map(m => ({ ...m, type: 'embedding' }));
    return [...chatModelsWithType, ...embeddingModelsWithType];
  }, [models, embeddingsModels]);

  // Filter models based on active tab and search
  const filteredModels = React.useMemo(() => {
    let filtered: ModelListEntry[] = [];
    
    if (activeTab === 'chat') {
      filtered = models;
    } else if (activeTab === 'embedding') {
      filtered = embeddingsModels;
    } else {
      filtered = allModels;
    }

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (model) =>
          model.name.toLowerCase().includes(query) ||
          model.label?.toLowerCase().includes(query) ||
          model.id?.toLowerCase().includes(query) ||
          model.description?.toLowerCase().includes(query)
      );
    }

    // Apply type filter
    if (filterType === 'recommended') {
      filtered = filtered.filter(m => m.recommended || m.tags?.includes('preferred'));
    }

    return filtered;
  }, [activeTab, models, embeddingsModels, allModels, searchQuery, filterType]);

  // Stats
  const stats = React.useMemo(() => ({
    total: allModels.length,
    chat: models.length,
    embedding: embeddingsModels.length,
    recommended: allModels.filter(m => m.recommended || m.tags?.includes('preferred')).length,
  }), [allModels, models, embeddingsModels]);

  if (!activeEnv?.apiKey) {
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Models</h1>
          <p className="text-muted-foreground">
            View available LLM and embedding models for your agents and knowledge bases
          </p>
        </div>
        <Button onClick={fetchModels} disabled={loading}>
          <RefreshCw className={cn('h-4 w-4 mr-2', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Layers className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Models</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-500/10">
                <Brain className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Chat Models</p>
                <p className="text-2xl font-bold">{stats.chat}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/10">
                <BookOpen className="h-6 w-6 text-purple-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Embedding Models</p>
                <p className="text-2xl font-bold">{stats.embedding}</p>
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

      {/* Main Content */}
      <Card>
        <CardHeader className="pb-0">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="flex items-center justify-between">
              <TabsList>
                <TabsTrigger value="chat" className="gap-2">
                  <MessageSquare className="h-4 w-4" />
                  Chat Models
                  <Badge variant="secondary" className="ml-1">{stats.chat}</Badge>
                </TabsTrigger>
                <TabsTrigger value="embedding" className="gap-2">
                  <BookOpen className="h-4 w-4" />
                  Embedding Models
                  <Badge variant="secondary" className="ml-1">{stats.embedding}</Badge>
                </TabsTrigger>
              </TabsList>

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
          </Tabs>
        </CardHeader>

        <CardContent className="pt-6">
          {error ? (
            <div className="flex flex-col items-center justify-center py-12">
              <AlertCircle className="h-12 w-12 text-destructive mb-4" />
              <p className="text-destructive font-medium">{error}</p>
              <Button variant="outline" onClick={fetchModels} className="mt-4">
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
                  <TableHead>Model</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Tags</TableHead>
                  <TableHead className="w-[70px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredModels.map((model, index) => {
                  const isEmbedding = model.type === 'embedding' || model.tags?.includes('embedding');
                  const isRecommended = model.recommended || model.tags?.includes('preferred');

                  return (
                    <TableRow
                      key={model.id || model.name || index}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewDetails(model)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg",
                            isEmbedding ? "bg-purple-500/10" : "bg-blue-500/10"
                          )}>
                            {isEmbedding ? (
                              <BookOpen className="h-4 w-4 text-purple-500" />
                            ) : (
                              <Brain className="h-4 w-4 text-blue-500" />
                            )}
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
                            ? `${(model.id || model.name).substring(0, 40)}...`
                            : model.id || model.name}
                        </code>
                      </TableCell>
                      <TableCell>
                        <Badge variant={isEmbedding ? 'default' : 'secondary'}>
                          {isEmbedding ? 'Embedding' : 'Chat'}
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

      {/* Detail Sheet */}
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
