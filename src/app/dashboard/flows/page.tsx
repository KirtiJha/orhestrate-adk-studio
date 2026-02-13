"use client";

/**
 * Flows Page - Agentic Workflow Viewer
 * 
 * Read-only view of agentic workflows (flows) deployed in the environment.
 * Flows are stored as tools with type/kind === 'flow'. This page provides:
 * - List of all flows with search/filter
 * - Detail sheet with flow model visualization (DAG)
 * - Export (JSON/YAML)
 * - CLI command reference for import/export
 * - Cross-environment comparison
 */

import { useState, useMemo, useCallback, useEffect } from "react";
import {
  Workflow,
  Search,
  MoreHorizontal,
  Eye,
  RefreshCw,
  Loader2,
  AlertCircle,
  Copy,
  Check,
  ChevronRight,
  ChevronDown,
  Info,
  Tag,
  Layers,
  FileOutput,
  Download,
  GitCompareArrows,
  GitBranch,
  Clock,
  Server,
  Zap,
  Link2,
  Play,
  User,
  Terminal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { useCachedFlows, invalidateFlowsCache } from "@/lib/hooks/use-dashboard-data";
import { CLICommandsCard, flowCommands, CLI_DOCS_URLS, CrossEnvCompare } from "@/components/dashboard";
import { useDebouncedValue } from "@/lib/performance/debounce";
import { TableSkeleton } from "@/lib/performance/skeletons";
import { SortableHeader, type SortConfig } from "@/components/ui/sortable-header";
import { FlowVisualization, FlowStatsSummary } from "@/components/dashboard/flow-visualization";
import type { Tool, FlowModel } from "@/types/orchestrate";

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

// ----- Flow Detail Sheet -----

interface FlowDetailSheetProps {
  flow: Tool | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExport: (flow: Tool) => void;
  onCompare: (flow: Tool) => void;
  isExporting: boolean;
  activeEnv?: { url: string; apiKey?: string; type?: string } | null;
}

function FlowDetailSheet({
  flow,
  open,
  onOpenChange,
  onExport,
  onCompare,
  isExporting,
  activeEnv,
}: FlowDetailSheetProps) {
  const [modelExpanded, setModelExpanded] = useState(true);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [inputSchemaExpanded, setInputSchemaExpanded] = useState(false);
  const [outputSchemaExpanded, setOutputSchemaExpanded] = useState(false);
  const [fetchedFlow, setFetchedFlow] = useState<Tool | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [cliModel, setCliModel] = useState<FlowModel | null>(null);
  const [isLoadingCliModel, setIsLoadingCliModel] = useState(false);
  const [cliModelError, setCliModelError] = useState<string | null>(null);
  const [flowInstances, setFlowInstances] = useState<Record<string, unknown>[]>([]);
  const [isLoadingInstances, setIsLoadingInstances] = useState(false);
  const [instancesExpanded, setInstancesExpanded] = useState(false);
  const [resolvedDeps, setResolvedDeps] = useState<Map<string, { name: string; type: 'tool' | 'agent' }>>(new Map());

  // Fetch individual flow details when sheet opens (list API may not include model)
  useEffect(() => {
    if (!open || !flow?.id || !activeEnv) {
      setFetchedFlow(null);
      setCliModel(null);
      setCliModelError(null);
      setFlowInstances([]);
      setResolvedDeps(new Map());
      return;
    }

    let cancelled = false;
    setIsLoadingDetail(true);
    setIsLoadingInstances(true);

    const headers: Record<string, string> = {
      'x-orchestrate-endpoint': activeEnv.url,
      'x-orchestrate-deployment': activeEnv.type || 'local',
    };
    if (activeEnv.apiKey) {
      headers['x-orchestrate-apikey'] = activeEnv.apiKey;
    }

    // Fetch flow details
    const fetchDetail = async () => {
      try {
        const res = await fetch(`/api/orchestrate/flows/${flow.id}`, { headers });
        if (res.ok) {
          const json = await res.json();
          if (!cancelled && json.success && json.data) {
            setFetchedFlow(json.data as Tool);
          }
        }
      } catch {
        // Silently fail — we still have the list data
      } finally {
        if (!cancelled) setIsLoadingDetail(false);
      }
    };

    // Fetch flow instances (runs) — needs the actual flow_id from binding, not tool id
    const fetchInstances = async () => {
      try {
        // Get the flow_id from the binding (may already be available from list data)
        const bindingFlowId = (flow.binding?.flow as Record<string, unknown> | undefined)?.flow_id as string | undefined;
        if (!bindingFlowId) {
          // flow_id not available yet — skip
          if (!cancelled) setIsLoadingInstances(false);
          return;
        }
        const res = await fetch(
          `/api/orchestrate/flows/${flow.id}/instances?flow_id=${encodeURIComponent(bindingFlowId)}`,
          { headers }
        );
        if (res.ok) {
          const json = await res.json();
          if (!cancelled && json.success && json.data) {
            setFlowInstances(json.data as Record<string, unknown>[]);
          }
        }
      } catch {
        // Instances are supplementary — fail silently
      } finally {
        if (!cancelled) setIsLoadingInstances(false);
      }
    };

    fetchDetail();
    fetchInstances();
    return () => { cancelled = true; };
  }, [open, flow?.id, activeEnv]);

  // Use fetched detail if available (may have model), otherwise list data
  const effectiveFlow = fetchedFlow || flow;
  const flowBinding = effectiveFlow?.binding?.flow as Record<string, unknown> | undefined;
  const apiModel = flowBinding?.model as FlowModel | undefined;
  const flowModel = apiModel || cliModel;
  const inputSchema = effectiveFlow?.inputSchema || effectiveFlow?.input_schema;
  const outputSchema = effectiveFlow?.outputSchema || effectiveFlow?.output_schema;

  // Extract flow binding metadata
  const flowId = flowBinding?.flow_id as string | undefined;
  const flowVersion = flowBinding?.version as string | undefined;
  const flowServers = flowBinding?.servers as string[] | undefined;
  const flowDeps = flowBinding?.dependencies as { tools?: string[]; agents?: string[] } | undefined;
  const isAsync = effectiveFlow?.is_async ?? (effectiveFlow as unknown as Record<string, unknown>)?.is_async;

  // Resolve dependency IDs to names
  useEffect(() => {
    if (!effectiveFlow || !activeEnv) return;

    const deps = flowDeps;
    if (!deps) return;

    const allIds = [
      ...(deps.tools || []).map(id => ({ id, type: 'tool' as const })),
      ...(deps.agents || []).map(id => ({ id, type: 'agent' as const })),
    ];
    // Only resolve UUID-like IDs (skip if already a name)
    const idsToResolve = allIds.filter(({ id }) => /^[0-9a-f]{8}-/.test(id));
    if (idsToResolve.length === 0) return;

    let cancelled = false;
    const headers: Record<string, string> = {
      'x-orchestrate-endpoint': activeEnv.url,
      'x-orchestrate-deployment': activeEnv.type || 'local',
    };
    if (activeEnv.apiKey) {
      headers['x-orchestrate-apikey'] = activeEnv.apiKey;
    }

    const resolveAll = async () => {
      const resolved = new Map<string, { name: string; type: 'tool' | 'agent' }>();
      await Promise.allSettled(
        idsToResolve.map(async ({ id, type }) => {
          try {
            const endpoint = type === 'tool'
              ? `/api/orchestrate/tools/${id}`
              : `/api/orchestrate/agents/${id}`;
            const res = await fetch(endpoint, { headers });
            if (res.ok) {
              const json = await res.json();
              const item = json.data || json;
              const name = item.display_name || item.displayName || item.name || id;
              resolved.set(id, { name, type });
            }
          } catch {
            // Leave unresolved — will show ID
          }
        })
      );
      if (!cancelled && resolved.size > 0) {
        setResolvedDeps(resolved);
      }
    };

    resolveAll();
    return () => { cancelled = true; };
  }, [effectiveFlow, activeEnv, flowDeps]);

  // Count nodes by kind
  const nodeKinds = useMemo(() => {
    if (!flowModel?.nodes) return [];
    const kinds = new Map<string, number>();
    for (const node of Object.values(flowModel.nodes)) {
      const kind = node.spec?.kind || 'unknown';
      if (kind !== 'start' && kind !== 'end') {
        kinds.set(kind, (kinds.get(kind) || 0) + 1);
      }
    }
    return Array.from(kinds.entries());
  }, [flowModel]);

  // Count total steps (exclude start/end)
  const totalSteps = useMemo(() => {
    if (!flowModel?.nodes) return 0;
    return Object.values(flowModel.nodes).filter(
      n => n.spec?.kind !== 'start' && n.spec?.kind !== 'end'
    ).length;
  }, [flowModel]);

  // Get list of tools used in the flow
  const usedTools = useMemo(() => {
    if (!flowModel?.nodes) return [];
    return Object.values(flowModel.nodes)
      .filter(n => n.spec?.kind === 'tool' && n.spec?.tool)
      .map(n => n.spec!.tool!)
      .filter((v, i, a) => a.indexOf(v) === i);
  }, [flowModel]);

  if (!flow) return null;

  // Handler to load flow model via CLI export
  const handleLoadCliModel = async () => {
    if (!activeEnv || !flow?.name) return;

    setIsLoadingCliModel(true);
    setCliModelError(null);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-orchestrate-endpoint': activeEnv.url,
        'x-orchestrate-deployment': activeEnv.type || 'local',
      };
      if (activeEnv.apiKey) {
        headers['x-orchestrate-apikey'] = activeEnv.apiKey;
      }

      const res = await fetch(`/api/orchestrate/flows/${flow.id}/model`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ toolName: flow.name }),
      });

      const json = await res.json();

      if (json.success && json.data?.model) {
        setCliModel(json.data.model as FlowModel);
        toast.success('Flow model loaded successfully');
      } else {
        setCliModelError(json.error || 'Model not found in exported files');
      }
    } catch (err) {
      setCliModelError(err instanceof Error ? err.message : 'Failed to load model');
    } finally {
      setIsLoadingCliModel(false);
    }
  };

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
            <p className="text-xs text-muted-foreground">{propDesc}</p>
          )}
        </div>
      );
    });
  };

  const countSchemaProperties = (schema: Record<string, unknown> | undefined): number => {
    if (!schema) return 0;
    const properties = (schema.properties || schema) as Record<string, unknown>;
    if (!properties || typeof properties !== 'object') return 0;
    return Object.keys(properties).filter(k => k !== 'type' && k !== 'required' && k !== 'description').length;
  };

  const inputPropsCount = countSchemaProperties(inputSchema as Record<string, unknown>);
  const outputPropsCount = countSchemaProperties(outputSchema as Record<string, unknown>);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[95vw] w-[95vw] !max-h-[90vh] h-[90vh] overflow-hidden flex flex-col p-0">
        {/* Header */}
        <DialogHeader className="px-6 pt-5 pb-3 border-b shrink-0">
          <div className="flex items-start gap-4 pr-8">
            <div className="p-2.5 rounded-lg bg-primary/10">
              <Workflow className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <DialogTitle className="text-xl truncate">
                {flow.display_name || flow.displayName || flow.name}
              </DialogTitle>
              <DialogDescription className="flex items-center gap-2 mt-1">
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                  {flow.name}
                </code>
                <CopyButton text={flow.name} label="Copy name" />
              </DialogDescription>
            </div>
            {/* Action buttons in header */}
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="outline" size="sm" onClick={() => onCompare(flow)}>
                <GitCompareArrows className="h-4 w-4 mr-1.5" />
                Compare
              </Button>
              <Button variant="outline" size="sm" disabled={isExporting} onClick={() => onExport(flow)}>
                {isExporting ? (
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 mr-1.5" />
                )}
                Export
              </Button>
            </div>
          </div>
        </DialogHeader>

        {/* Body — two-panel layout */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Left: Visualization (takes ~60% width) */}
          <div className="flex-[3] flex flex-col min-w-0 border-r">
            {/* Visualization panel */}
            <div className="flex-1 flex flex-col min-h-0 p-4">
              {isLoadingDetail ? (
                <div className="flex-1 flex items-center justify-center gap-2 rounded-lg border border-dashed">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Loading flow details...</span>
                </div>
              ) : flowModel ? (
                <div className="flex flex-col h-full min-h-0">
                  <div className="flex items-center gap-2 mb-3 shrink-0">
                    <h4 className="text-sm font-medium">Flow Diagram</h4>
                    <FlowStatsSummary model={flowModel} />
                  </div>
                  <div className="flex-1 min-h-0">
                    <FlowVisualization model={flowModel} className="h-full" />
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex items-center justify-center">
                  <div className="rounded-lg border border-dashed p-6 space-y-3 max-w-md text-center">
                    <div className="flex items-start gap-3 text-left">
                      <Info className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div className="text-sm text-muted-foreground flex-1">
                        <p className="font-medium text-foreground mb-1">Flow Visualization</p>
                        <p>
                          The flow&apos;s DAG model (nodes &amp; edges) is not available from the REST API.
                          {activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost')
                            ? ' You can load it via CLI export from your local environment.'
                            : ' You can load it via CLI export if the Orchestrate CLI is configured.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleLoadCliModel}
                        disabled={isLoadingCliModel}
                      >
                        {isLoadingCliModel ? (
                          <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                        ) : (
                          <Terminal className="h-4 w-4 mr-1.5" />
                        )}
                        {isLoadingCliModel ? 'Exporting & Parsing...' : 'Load via CLI Export'}
                      </Button>
                    </div>
                    {cliModelError && (
                      <p className="text-xs text-destructive">{cliModelError}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Quick stats bar at bottom of viz panel */}
            <div className="shrink-0 border-t px-4 py-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="p-2.5 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Zap className="h-3.5 w-3.5" />
                    <span className="text-xs font-medium">Mode</span>
                  </div>
                  <Badge className={isAsync
                    ? "bg-amber-500/10 text-amber-600 border-amber-500/20 font-normal"
                    : "bg-blue-500/10 text-blue-600 border-blue-500/20 font-normal"
                  }>
                    {isAsync ? 'Async' : 'Sync'}
                  </Badge>
                </div>
                <div className="p-2.5 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Tag className="h-3.5 w-3.5" />
                    <span className="text-xs font-medium">Version</span>
                  </div>
                  <span className="text-sm font-semibold">
                    {flowVersion || '—'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2 text-muted-foreground mb-1">
                    <Layers className="h-3.5 w-3.5" />
                    <span className="text-xs font-medium">Dependencies</span>
                  </div>
                  <span className="text-sm font-semibold">
                    {(flowDeps?.tools?.length || 0) + (flowDeps?.agents?.length || 0) || '—'}
                  </span>
                </div>
              </div>
              {/* Flow model stats when loaded */}
              {flowModel && (
                <div className="grid grid-cols-3 gap-3 mt-2">
                  <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/10">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <GitBranch className="h-3.5 w-3.5" />
                      <span className="text-xs font-medium">Steps</span>
                    </div>
                    <span className="text-lg font-semibold">{totalSteps}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/10">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Layers className="h-3.5 w-3.5" />
                      <span className="text-xs font-medium">Edges</span>
                    </div>
                    <span className="text-lg font-semibold">{flowModel?.edges?.length || 0}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-primary/5 border border-primary/10">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1">
                      <Workflow className="h-3.5 w-3.5" />
                      <span className="text-xs font-medium">Tools Used</span>
                    </div>
                    <span className="text-lg font-semibold">{usedTools.length}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right: Metadata panel (~40% width), scrollable */}
          <ScrollArea className="flex-[2] min-w-0">
            <div className="p-5 space-y-5">
              {/* Description */}
              {flow.description && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Description</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {flow.description}
                  </p>
                </div>
              )}

              {/* Flow Binding Metadata */}
              {flowBinding && (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium">Flow Configuration</h4>
                  <div className="space-y-2 text-sm">
                    {flowId && (
                      <div className="py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-muted-foreground flex items-center gap-1.5 mb-1">
                          <Link2 className="h-3 w-3" /> Flow ID
                        </span>
                        <div className="flex items-center gap-1">
                          <code className="text-xs bg-muted px-1.5 py-0.5 rounded break-all">
                            {flowId}
                          </code>
                          <CopyButton text={flowId} label="Copy flow ID" />
                        </div>
                      </div>
                    )}
                    {flowServers && flowServers.length > 0 && (
                      <div className="py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-muted-foreground flex items-center gap-1.5 mb-1">
                          <Server className="h-3 w-3" /> Server
                        </span>
                        <div className="flex items-center gap-1">
                          <code className="text-xs bg-muted px-1.5 py-0.5 rounded break-all">
                            {flowServers[0]}
                          </code>
                          <CopyButton text={flowServers[0]} label="Copy server URL" />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Dependencies */}
                  {flowDeps && ((flowDeps.tools && flowDeps.tools.length > 0) || (flowDeps.agents && flowDeps.agents.length > 0)) && (
                    <div>
                      <h4 className="text-sm font-medium mb-2">Dependencies</h4>
                      <div className="flex flex-wrap gap-1.5">
                        {flowDeps.tools?.map((t) => {
                          const resolved = resolvedDeps.get(t);
                          const displayName = resolved?.name || t;
                          const isId = /^[0-9a-f]{8}-/.test(t);
                          return (
                            <TooltipProvider key={`tool-${t}`}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="secondary" className="text-xs">
                                    <Zap className="h-3 w-3 mr-1" />
                                    <span className="truncate max-w-[180px]">{displayName}</span>
                                    <span className="ml-1 text-muted-foreground">Tool</span>
                                  </Badge>
                                </TooltipTrigger>
                                {isId && (
                                  <TooltipContent>
                                    <p className="text-xs font-mono">{t}</p>
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            </TooltipProvider>
                          );
                        })}
                        {flowDeps.agents?.map((a) => {
                          const resolved = resolvedDeps.get(a);
                          const displayName = resolved?.name || a;
                          const isId = /^[0-9a-f]{8}-/.test(a);
                          return (
                            <TooltipProvider key={`agent-${a}`}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Badge variant="outline" className="text-xs">
                                    <Workflow className="h-3 w-3 mr-1" />
                                    <span className="truncate max-w-[180px]">{displayName}</span>
                                    <span className="ml-1 text-muted-foreground">Agent</span>
                                  </Badge>
                                </TooltipTrigger>
                                {isId && (
                                  <TooltipContent>
                                    <p className="text-xs font-mono">{a}</p>
                                  </TooltipContent>
                                )}
                              </Tooltip>
                            </TooltipProvider>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tools Used */}
              {usedTools.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Tools Used ({usedTools.length})</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {usedTools.map((tool) => (
                      <Badge key={tool} variant="secondary" className="text-xs">
                        {tool}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* Node Composition */}
              {nodeKinds.length > 0 && (
                <div>
                  <h4 className="text-sm font-medium mb-2">Node Composition</h4>
                  <div className="grid grid-cols-2 gap-2">
                    {nodeKinds.map(([kind, count]) => (
                      <div key={kind} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                        <span className="text-sm capitalize">{kind}</span>
                        <Badge variant="outline" className="text-xs">{count}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Separator />

              {/* Input Schema */}
              {inputSchema && inputPropsCount > 0 && (
                <Collapsible open={inputSchemaExpanded} onOpenChange={setInputSchemaExpanded}>
                  <CollapsibleTrigger className="flex items-center gap-2 w-full group">
                    {inputSchemaExpanded ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                    <h4 className="text-sm font-medium">Input Schema</h4>
                    <Badge variant="outline" className="text-xs ml-auto">
                      {inputPropsCount} properties
                    </Badge>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-2 space-y-1.5">
                    {renderSchemaProperties(inputSchema as Record<string, unknown>)}
                  </CollapsibleContent>
                </Collapsible>
              )}

              {/* Output Schema */}
              {outputSchema && outputPropsCount > 0 && (
                <Collapsible open={outputSchemaExpanded} onOpenChange={setOutputSchemaExpanded}>
                  <CollapsibleTrigger className="flex items-center gap-2 w-full group">
                    {outputSchemaExpanded ? (
                      <ChevronDown className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    )}
                    <h4 className="text-sm font-medium">Output Schema</h4>
                    <Badge variant="outline" className="text-xs ml-auto">
                      {outputPropsCount} properties
                    </Badge>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="mt-2 space-y-1.5">
                    {renderSchemaProperties(outputSchema as Record<string, unknown>)}
                  </CollapsibleContent>
                </Collapsible>
              )}

              <Separator />

              {/* Details */}
              <Collapsible open={detailsExpanded} onOpenChange={setDetailsExpanded}>
                <CollapsibleTrigger className="flex items-center gap-2 w-full group">
                  {detailsExpanded ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                  <h4 className="text-sm font-medium">Details</h4>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2 space-y-2">
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    {flow.id && (
                      <>
                        <span className="text-muted-foreground">ID</span>
                        <div className="flex items-center gap-1">
                          <code className="text-xs bg-muted px-1.5 py-0.5 rounded truncate">
                            {flow.id}
                          </code>
                          <CopyButton text={flow.id} label="Copy ID" />
                        </div>
                      </>
                    )}
                    {flow.version !== undefined && (
                      <>
                        <span className="text-muted-foreground">Version</span>
                        <span>{flow.version}</span>
                      </>
                    )}
                    {(flow.created_on || flow.createdOn) && (
                      <>
                        <span className="text-muted-foreground">Created</span>
                        <span>{formatRelativeTime(flow.created_on || flow.createdOn)}</span>
                      </>
                    )}
                    {(flow.updated_at || flow.updatedAt) && (
                      <>
                        <span className="text-muted-foreground">Updated</span>
                        <span>{formatRelativeTime(flow.updated_at || flow.updatedAt)}</span>
                      </>
                    )}
                    {(flow.created_by_username || flow.created_by || flow.createdBy) && (
                      <>
                        <span className="text-muted-foreground">Created By</span>
                        <span className="truncate">{flow.created_by_username || flow.created_by || flow.createdBy}</span>
                      </>
                    )}
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Flow Instances (Execution Runs) */}
              <Separator />
              <Collapsible open={instancesExpanded} onOpenChange={setInstancesExpanded}>
                <CollapsibleTrigger className="flex items-center gap-2 w-full group">
                  {instancesExpanded ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                  <h4 className="text-sm font-medium">Flow Instances</h4>
                  <Badge variant="outline" className="text-xs ml-auto">
                    {isLoadingInstances ? '...' : flowInstances.length}
                  </Badge>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-2 space-y-2">
                  {isLoadingInstances ? (
                    <div className="flex items-center gap-2 p-3 rounded-lg border border-dashed">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Loading instances...</span>
                    </div>
                  ) : flowInstances.length === 0 ? (
                    <div className="flex items-center gap-2 p-3 rounded-lg border border-dashed">
                      <Info className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">No execution runs found for this flow.</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {flowInstances.slice(0, 10).map((inst, idx) => {
                        const status = (inst.status as string) || 'unknown';
                        const instanceId = (inst.instance_id || inst.id) as string;
                        const startedAt = (inst.started_at || inst.created_at || inst.createdAt) as string | undefined;
                        const completedAt = (inst.completed_at || inst.ended_at) as string | undefined;

                        const statusColor = status === 'completed' || status === 'succeeded'
                          ? 'bg-green-500/10 text-green-600 border-green-500/20'
                          : status === 'failed' || status === 'error'
                            ? 'bg-red-500/10 text-red-600 border-red-500/20'
                            : status === 'working' || status === 'running'
                              ? 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                              : 'bg-muted text-muted-foreground';

                        return (
                          <div key={instanceId || idx} className="p-3 rounded-lg bg-muted/30 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <Play className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <code className="text-xs truncate">{instanceId || `Run #${idx + 1}`}</code>
                              </div>
                              <Badge className={`text-xs font-normal shrink-0 ${statusColor}`}>
                                {status}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              {startedAt && (
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {formatRelativeTime(startedAt as string)}
                                </span>
                              )}
                              {completedAt && (
                                <span>→ {formatRelativeTime(completedAt as string)}</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {flowInstances.length > 10 && (
                        <p className="text-xs text-muted-foreground text-center py-1">
                          Showing 10 of {flowInstances.length} instances
                        </p>
                      )}
                    </div>
                  )}
                </CollapsibleContent>
              </Collapsible>
            </div>
          </ScrollArea>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ----- Main Flows Page -----

export default function FlowsPage() {
  // Environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  // UI state
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);
  const [selectedFlow, setSelectedFlow] = useState<Tool | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareFlow, setCompareFlow] = useState<Tool | null>(null);

  // Sort state
  type FlowSortColumn = "name" | "updated";
  const [sortConfig, setSortConfig] = useState<SortConfig<FlowSortColumn>>({
    column: null,
    direction: null,
  });

  const handleSort = useCallback((column: FlowSortColumn) => {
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

  // Fetch flows (filtered from tools cache)
  const {
    data: flows,
    isLoading,
    error,
    refetch,
  } = useCachedFlows();

  // Filter and sort flows
  const filteredFlows = useMemo(() => {
    let result = (flows || []).filter((flow) => {
      const matchesSearch =
        !debouncedSearchQuery ||
        flow.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        flow.displayName?.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        flow.display_name?.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        flow.description?.toLowerCase().includes(debouncedSearchQuery.toLowerCase());

      return matchesSearch;
    });

    // Apply sorting
    if (sortConfig.column && sortConfig.direction) {
      result = [...result].sort((a, b) => {
        let aValue: string | number = "";
        let bValue: string | number = "";

        switch (sortConfig.column) {
          case "name":
            aValue = (a.displayName || a.display_name || a.name || "").toLowerCase();
            bValue = (b.displayName || b.display_name || b.name || "").toLowerCase();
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
  }, [flows, debouncedSearchQuery, sortConfig]);

  // Handlers
  const handleViewFlow = useCallback((flow: Tool) => {
    setSelectedFlow(flow);
    setDetailsOpen(true);
  }, []);

  const handleExport = useCallback(async (flow: Tool) => {
    if (!activeEnv) {
      toast.error("No active environment");
      return;
    }

    setIsExporting(true);
    try {
      const headers: Record<string, string> = {
        'x-orchestrate-endpoint': activeEnv.url,
        'x-orchestrate-deployment': activeEnv.type || 'local',
      };
      if (activeEnv.apiKey) {
        headers['x-orchestrate-apikey'] = activeEnv.apiKey;
      }

      const response = await fetch(`/api/orchestrate/flows/${flow.id}/export`, { headers });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${flow.name.replace(/[^a-zA-Z0-9-_]/g, '_')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast.success(`Exported ${flow.name}`);
    } catch (err) {
      toast.error(`Failed to export: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsExporting(false);
    }
  }, [activeEnv]);

  const handleCompare = useCallback((flow: Tool) => {
    setCompareFlow(flow);
    setCompareOpen(true);
  }, []);

  const handleRefresh = useCallback(() => {
    invalidateFlowsCache();
    refetch();
  }, [refetch]);

  // Auth guard
  if (!activeEnv) {
    return (
      <div className="flex-1 p-6">
        <Card className="max-w-lg mx-auto mt-20">
          <CardContent className="flex flex-col items-center gap-4 pt-8 pb-8">
            <AlertCircle className="h-12 w-12 text-muted-foreground" />
            <div className="text-center">
              <h3 className="font-semibold text-lg">No Environment Connected</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Connect to an environment to view agentic flows.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex-1 space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Workflow className="h-6 w-6" />
            Agentic Flows
          </h1>
          <p className="text-muted-foreground mt-1">
            View and manage agentic workflows deployed in your environment
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-4 w-4 mr-1.5" />
            Refresh
          </Button>
        </div>
      </div>

      {/* CLI Commands */}
      <CLICommandsCard
        categories={flowCommands}
        docsUrl={CLI_DOCS_URLS.flows}
        title="Flow CLI Commands"
        description="Manage agentic flows using the Orchestrate CLI. Flows are a type of tool with kind=flow."
      />

      {/* Search */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search flows..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="text-sm text-muted-foreground">
          {filteredFlows.length} of {flows.length} flows
        </div>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <TableSkeleton rows={5} columns={5} />
      ) : error ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 pt-8 pb-8">
            <AlertCircle className="h-8 w-8 text-destructive" />
            <div className="text-center">
              <h3 className="font-semibold">Failed to Load Flows</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {error.message}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={handleRefresh}>
              <RefreshCw className="h-4 w-4 mr-1.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : filteredFlows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 pt-12 pb-12">
            <Workflow className="h-12 w-12 text-muted-foreground" />
            <div className="text-center">
              <h3 className="font-semibold text-lg">
                {flows.length === 0 ? "No Flows Found" : "No Matching Flows"}
              </h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                {flows.length === 0
                  ? "This environment doesn't have any agentic flows yet. Import a flow using the CLI."
                  : "Try adjusting your search query."}
              </p>
            </div>
            {flows.length === 0 && (
              <div className="mt-2 p-3 bg-muted/50 rounded-lg">
                <code className="text-xs text-muted-foreground">
                  orchestrate tools import -k flow -f &lt;flow-file.yaml&gt;
                </code>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[40%]">
                    <SortableHeader<FlowSortColumn>
                      column="name"
                      label="Flow Name"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead className="w-[15%]">Created By</TableHead>
                  <TableHead className="w-[10%]">Mode</TableHead>
                  <TableHead className="w-[25%]">
                    <SortableHeader<FlowSortColumn>
                      column="updated"
                      label="Updated"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead className="w-[50px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredFlows.map((flow) => {
                  const createdBy = flow.created_by_username || flow.created_by || flow.createdBy || '';

                  return (
                    <TableRow
                      key={flow.id || flow.name}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => handleViewFlow(flow)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded-md bg-primary/10">
                            <Workflow className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium truncate">
                              {flow.display_name || flow.displayName || flow.name}
                            </div>
                            {flow.description && (
                              <div className="text-xs text-muted-foreground truncate max-w-[300px]">
                                {flow.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {createdBy ? (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                  <User className="h-3 w-3 shrink-0" />
                                  <code className="text-xs truncate max-w-[120px]">{createdBy}</code>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p className="text-xs">User ID: {createdBy}</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={flow.is_async
                          ? "bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs font-normal"
                          : "bg-blue-500/10 text-blue-600 border-blue-500/20 text-xs font-normal"
                        }>
                          {flow.is_async ? 'Async' : 'Sync'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-muted-foreground text-xs">
                          <Clock className="h-3 w-3" />
                          {formatRelativeTime(flow.updated_at || flow.updatedAt)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={(e) => {
                              e.stopPropagation();
                              handleViewFlow(flow);
                            }}>
                              <Eye className="h-4 w-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={(e) => {
                              e.stopPropagation();
                              handleExport(flow);
                            }}>
                              <FileOutput className="h-4 w-4 mr-2" />
                              Export JSON
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={(e) => {
                              e.stopPropagation();
                              handleCompare(flow);
                            }}>
                              <GitCompareArrows className="h-4 w-4 mr-2" />
                              Compare Across Environments
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Detail Sheet */}
      <FlowDetailSheet
        flow={selectedFlow}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        onExport={handleExport}
        onCompare={handleCompare}
        isExporting={isExporting}
        activeEnv={activeEnv}
      />

      {/* Cross-Environment Compare */}
      <CrossEnvCompare
        open={compareOpen}
        onOpenChange={setCompareOpen}
        resourceName={compareFlow?.name || ''}
        resourceType="tool"
      />

      {/* Info Note */}
      <Card className="border-dashed">
        <CardContent className="flex items-start gap-3 pt-4 pb-4">
          <Info className="h-5 w-5 text-muted-foreground mt-0.5 shrink-0" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground mb-1">About Agentic Flows</p>
            <p>
              Flows are agentic workflows that define a sequence of steps (nodes) connected by edges.
              They can include tools, agents, branches, loops, and other control flow constructs.
              Flows are managed as tools with <code className="bg-muted px-1 py-0.5 rounded text-xs">kind=flow</code> in 
              the Orchestrate API. Create and update flows in watsonx Orchestrate, then view them here.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
