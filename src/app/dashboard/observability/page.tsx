"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import {
  Activity,
  Search,
  Trash2,
  Download,
  Settings2,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Ban,
  Globe,
  Terminal,
  Navigation,
  Shield,
  Database,
  Settings,
  Cpu,
  Eye,
  Bookmark,
  BookmarkCheck,
  X,
  Tag,
  Layers,
  TrendingUp,
  MoreHorizontal,
  Copy,
  Check,
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useEnvironmentStore } from "@/lib/store";
import {
  useObservabilityStore,
  type ObservabilityEvent,
  type OperationCategory,
  type OperationStatus,
  type SeverityLevel,
  type OperationMethod,
} from "@/lib/store/observability-store";
import { useDebouncedValue } from "@/lib/performance/debounce";
import { SortableHeader, useSortableData } from "@/components/ui/sortable-header";
import { ObservabilityDetailSheet } from "@/components/dashboard/observability-detail-sheet";

// ---- Icons & Labels ----

const categoryIcons: Record<OperationCategory, React.ElementType> = {
  api: Globe,
  cli: Terminal,
  navigation: Navigation,
  auth: Shield,
  data: Database,
  config: Settings,
  system: Cpu,
};

const categoryLabels: Record<OperationCategory, string> = {
  api: "API Call",
  cli: "CLI Command",
  navigation: "Navigation",
  auth: "Authentication",
  data: "Data Operation",
  config: "Configuration",
  system: "System",
};

const categoryColors: Record<OperationCategory, string> = {
  api: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  cli: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  navigation: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400",
  auth: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  data: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  config: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-400",
  system: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
};

const statusIcons: Record<OperationStatus, React.ElementType> = {
  pending: Loader2,
  success: CheckCircle2,
  error: XCircle,
  timeout: AlertTriangle,
  cancelled: Ban,
};

const statusColors: Record<OperationStatus, string> = {
  pending: "text-yellow-500",
  success: "text-green-500",
  error: "text-red-500",
  timeout: "text-orange-500",
  cancelled: "text-gray-400",
};

const statusBgColors: Record<OperationStatus, string> = {
  pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  success: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  error: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  timeout: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  cancelled: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
};

const methodColors: Record<string, string> = {
  GET: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  POST: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  PUT: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  PATCH: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  DELETE: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  CLI: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  INTERNAL: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
};

// Stable empty array to avoid new-reference infinite loops in Zustand selectors
const EMPTY_EVENTS: ObservabilityEvent[] = [];

function formatDuration(ms?: number): string {
  if (ms == null) return "—";
  if (ms < 1) return "<1ms";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

function formatRelativeTime(dateString?: string): string {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return "—";
  return formatDistanceToNow(date, { addSuffix: true });
}

// ---- Stats Cards ----

function StatsOverview({ envName }: { envName: string }) {
  const events = useObservabilityStore((s) => s.eventsByEnvironment[envName] ?? EMPTY_EVENTS);
  const stats = useMemo(() => {
    const completed = events.filter((e) => e.status !== 'pending');
    const errors = events.filter((e) => e.status === 'error');
    const durations = completed.filter((e) => e.duration != null).map((e) => e.duration!);
    const operationsByCategory = {} as Record<string, number>;
    const operationsByStatus = {} as Record<string, number>;
    for (const e of events) {
      operationsByCategory[e.category] = (operationsByCategory[e.category] || 0) + 1;
      operationsByStatus[e.status] = (operationsByStatus[e.status] || 0) + 1;
    }
    return {
      totalOperations: events.length,
      successCount: events.filter((e) => e.status === 'success').length,
      errorCount: errors.length,
      avgDuration: durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0,
      lastActivity: events[0]?.startTime || '',
      operationsByCategory,
      operationsByStatus,
      errorRate: completed.length ? Math.round((errors.length / completed.length) * 100) : 0,
    };
  }, [events]);

  const cards = [
    {
      title: "Total Operations",
      value: stats.totalOperations,
      icon: Activity,
      color: "text-blue-500",
      bgColor: "bg-blue-500/10",
    },
    {
      title: "Successful",
      value: stats.successCount,
      icon: CheckCircle2,
      color: "text-green-500",
      bgColor: "bg-green-500/10",
    },
    {
      title: "Errors",
      value: stats.errorCount,
      icon: XCircle,
      color: "text-red-500",
      bgColor: "bg-red-500/10",
    },
    {
      title: "Avg Duration",
      value: formatDuration(stats.avgDuration),
      icon: Clock,
      color: "text-amber-500",
      bgColor: "bg-amber-500/10",
    },
    {
      title: "Error Rate",
      value: `${stats.errorRate}%`,
      icon: TrendingUp,
      color: stats.errorRate > 20 ? "text-red-500" : stats.errorRate > 5 ? "text-amber-500" : "text-green-500",
      bgColor: stats.errorRate > 20 ? "bg-red-500/10" : stats.errorRate > 5 ? "bg-amber-500/10" : "bg-green-500/10",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
      {cards.map((card) => (
        <Card key={card.title} className="relative overflow-hidden">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground font-medium">{card.title}</p>
                <p className="text-2xl font-bold mt-1">{card.value}</p>
              </div>
              <div className={cn("h-10 w-10 rounded-lg flex items-center justify-center", card.bgColor)}>
                <card.icon className={cn("h-5 w-5", card.color)} />
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ---- Category Breakdown ----

function CategoryBreakdown({ envName }: { envName: string }) {
  const events = useObservabilityStore((s) => s.eventsByEnvironment[envName] ?? EMPTY_EVENTS);
  const stats = useMemo(() => {
    const operationsByCategory = {} as Record<string, number>;
    for (const e of events) {
      operationsByCategory[e.category] = (operationsByCategory[e.category] || 0) + 1;
    }
    return { totalOperations: events.length, operationsByCategory };
  }, [events]);
  const total = stats.totalOperations || 1;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Layers className="h-4 w-4" />
          Operations by Category
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {(Object.keys(categoryLabels) as OperationCategory[]).map((cat) => {
          const count = stats.operationsByCategory[cat] || 0;
          if (count === 0) return null;
          const Icon = categoryIcons[cat];
          const pct = Math.round((count / total) * 100);
          return (
            <div key={cat} className="flex items-center gap-3">
              <div className={cn("h-7 w-7 rounded flex items-center justify-center shrink-0", categoryColors[cat])}>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{categoryLabels[cat]}</span>
                  <span className="text-muted-foreground">{count} ({pct}%)</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full mt-1 overflow-hidden">
                  <motion.div
                    className={cn("h-full rounded-full", categoryColors[cat].split(" ")[0])}
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                  />
                </div>
              </div>
            </div>
          );
        })}
        {total <= 1 && !stats.totalOperations && (
          <p className="text-xs text-muted-foreground text-center py-2">No operations recorded yet</p>
        )}
      </CardContent>
    </Card>
  );
}

// ---- Main Page ----

export default function ObservabilityPage() {
  // Environment
  const environments = useEnvironmentStore((s) => s.environments);
  const activeEnvironmentName = useEnvironmentStore((s) => s.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  const envName = activeEnv?.name || "unknown";

  // Store — select reactive state individually to avoid getSnapshot issues
  const events = useObservabilityStore((s) => s.eventsByEnvironment[envName] ?? EMPTY_EVENTS);
  const isEnabled = useObservabilityStore((s) => s.isEnabled);
  const captureHeaders = useObservabilityStore((s) => s.captureHeaders);
  const captureRequestBody = useObservabilityStore((s) => s.captureRequestBody);
  const captureResponseBody = useObservabilityStore((s) => s.captureResponseBody);
  const autoRefreshEventsVisible = useObservabilityStore((s) => s.autoRefreshEventsVisible);
  const maxEventsPerEnvironment = useObservabilityStore((s) => s.maxEventsPerEnvironment);
  const isLoading = useObservabilityStore((s) => s.isLoading);
  const storeActions = useMemo(() => ({
    getFilteredEvents: useObservabilityStore.getState().getFilteredEvents,
    updateEvent: useObservabilityStore.getState().updateEvent,
    clearEnvironmentEvents: useObservabilityStore.getState().clearEnvironmentEvents,
    toggleBookmark: useObservabilityStore.getState().toggleBookmark,
    removeEvent: useObservabilityStore.getState().removeEvent,
    setEnabled: useObservabilityStore.getState().setEnabled,
    setCaptureHeaders: useObservabilityStore.getState().setCaptureHeaders,
    setCaptureRequestBody: useObservabilityStore.getState().setCaptureRequestBody,
    setCaptureResponseBody: useObservabilityStore.getState().setCaptureResponseBody,
    setAutoRefreshEventsVisible: useObservabilityStore.getState().setAutoRefreshEventsVisible,
    setMaxEventsPerEnvironment: useObservabilityStore.getState().setMaxEventsPerEnvironment,
    loadEnvironmentEvents: useObservabilityStore.getState().loadEnvironmentEvents,
  }), []);

  // Load events from IndexedDB when environment changes
  useEffect(() => {
    storeActions.loadEnvironmentEvents(envName);
  }, [envName, storeActions]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery, 300);
  const [selectedCategories, setSelectedCategories] = useState<OperationCategory[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<OperationStatus[]>([]);
  const [selectedSeverities, setSelectedSeverities] = useState<SeverityLevel[]>([]);
  const [selectedMethods, setSelectedMethods] = useState<OperationMethod[]>([]);
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "errors" | "bookmarked">("all");

  // Detail sheet
  const [selectedEvent, setSelectedEvent] = useState<ObservabilityEvent | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Settings panel
  const [showSettings, setShowSettings] = useState(false);

  // Copy state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Apply filters
  const filteredEvents = useMemo(() => {
    let filtered = events.filter((e) => {
      if (debouncedSearch) {
        const q = debouncedSearch.toLowerCase();
        const match = e.operationType.toLowerCase().includes(q)
          || (e.componentName || '').toLowerCase().includes(q)
          || (e.componentType || '').toLowerCase().includes(q)
          || (e.request?.url || '').toLowerCase().includes(q)
          || e.id.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (selectedCategories.length && !selectedCategories.includes(e.category)) return false;
      if (selectedStatuses.length && !selectedStatuses.includes(e.status)) return false;
      if (selectedSeverities.length && !selectedSeverities.includes(e.severity)) return false;
      if (selectedMethods.length && !selectedMethods.includes(e.request?.method as OperationMethod)) return false;
      if (bookmarkedOnly && !e.isBookmarked) return false;
      return true;
    });

    if (activeTab === "errors") {
      filtered = filtered.filter((e) => e.status === "error");
    } else if (activeTab === "bookmarked") {
      filtered = filtered.filter((e) => e.isBookmarked);
    }

    return filtered;
  }, [events, debouncedSearch, selectedCategories, selectedStatuses, selectedSeverities, selectedMethods, bookmarkedOnly, activeTab]);

  // Sort
  const { sortedData, sortConfig, handleSort } = useSortableData<ObservabilityEvent, string>(
    filteredEvents,
    (item, column) => {
      switch (column) {
        case "time": return item.startTime;
        case "operation": return item.operationType;
        case "category": return item.category;
        case "status": return item.status;
        case "duration": return item.duration ?? 0;
        case "method": return item.request?.method || "";
        case "component": return item.componentType || "";
        default: return "";
      }
    }
  );

  // Has active filters
  const hasFilters =
    selectedCategories.length > 0 ||
    selectedStatuses.length > 0 ||
    selectedSeverities.length > 0 ||
    selectedMethods.length > 0 ||
    bookmarkedOnly;

  const clearFilters = useCallback(() => {
    setSelectedCategories([]);
    setSelectedStatuses([]);
    setSelectedSeverities([]);
    setSelectedMethods([]);
    setBookmarkedOnly(false);
    setSearchQuery("");
  }, []);

  const handleViewDetail = useCallback((event: ObservabilityEvent) => {
    setSelectedEvent(event);
    setDetailOpen(true);
    // Mark as read
    if (!event.isRead) {
      storeActions.updateEvent(event.id, envName, { isRead: true });
    }
  }, [storeActions, envName]);

  const handleCopyId = useCallback((id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  const handleExport = useCallback(() => {
    const data = JSON.stringify(filteredEvents, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `observability-${envName}-${format(new Date(), "yyyy-MM-dd-HHmmss")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredEvents.length} events`);
  }, [filteredEvents, envName]);

  // Error count for badge
  const errorCount = useMemo(
    () => events.filter((e) => e.status === "error").length,
    [events]
  );
  const bookmarkCount = useMemo(
    () => events.filter((e) => e.isBookmarked).length,
    [events]
  );

  const toggleCategory = (cat: OperationCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleStatus = (status: OperationStatus) => {
    setSelectedStatuses((prev) =>
      prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]
    );
  };

  const toggleMethod = (method: OperationMethod) => {
    setSelectedMethods((prev) =>
      prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method]
    );
  };

  return (
    <TooltipProvider>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Activity className="h-6 w-6 text-primary" />
              Observability
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Comprehensive operation tracking and diagnostics for{" "}
              <Badge variant="outline" className="font-mono text-xs">
                {envName}
              </Badge>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleExport}
                  disabled={filteredEvents.length === 0}
                >
                  <Download className="h-4 w-4 mr-1" />
                  Export
                </Button>
              </TooltipTrigger>
              <TooltipContent>Export filtered events as JSON</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSettings(!showSettings)}
                  className={cn(showSettings && "bg-muted")}
                >
                  <Settings2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Observability Settings</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    storeActions.clearEnvironmentEvents(envName);
                    toast.success("Events cleared");
                  }}
                  disabled={events.length === 0}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Clear all events for this environment</TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* Settings Panel */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium">Observability Settings</CardTitle>
                  <CardDescription className="text-xs">
                    Configure what data is captured for operations
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="flex items-center justify-between space-x-2">
                      <Label htmlFor="obs-enabled" className="text-sm">
                        Enable Observability
                      </Label>
                      <Switch
                        id="obs-enabled"
                        checked={isEnabled}
                        onCheckedChange={storeActions.setEnabled}
                      />
                    </div>
                    <div className="flex items-center justify-between space-x-2">
                      <Label htmlFor="obs-headers" className="text-sm">
                        Capture Headers
                      </Label>
                      <Switch
                        id="obs-headers"
                        checked={captureHeaders}
                        onCheckedChange={storeActions.setCaptureHeaders}
                      />
                    </div>
                    <div className="flex items-center justify-between space-x-2">
                      <Label htmlFor="obs-req-body" className="text-sm">
                        Capture Request Body
                      </Label>
                      <Switch
                        id="obs-req-body"
                        checked={captureRequestBody}
                        onCheckedChange={storeActions.setCaptureRequestBody}
                      />
                    </div>
                    <div className="flex items-center justify-between space-x-2">
                      <Label htmlFor="obs-res-body" className="text-sm">
                        Capture Response Body
                      </Label>
                      <Switch
                        id="obs-res-body"
                        checked={captureResponseBody}
                        onCheckedChange={storeActions.setCaptureResponseBody}
                      />
                    </div>
                    <div className="flex items-center justify-between space-x-2">
                      <Label htmlFor="obs-auto-refresh" className="text-sm">
                        Show Auto-Refresh Events
                      </Label>
                      <Switch
                        id="obs-auto-refresh"
                        checked={autoRefreshEventsVisible}
                        onCheckedChange={storeActions.setAutoRefreshEventsVisible}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <Label htmlFor="obs-max-events" className="text-sm shrink-0">
                        Max Events
                      </Label>
                      <Select
                        value={String(maxEventsPerEnvironment)}
                        onValueChange={(v) => storeActions.setMaxEventsPerEnvironment(Number(v))}
                      >
                        <SelectTrigger className="h-8 w-24">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="100">100</SelectItem>
                          <SelectItem value="250">250</SelectItem>
                          <SelectItem value="500">500</SelectItem>
                          <SelectItem value="1000">1000</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stats */}
        <StatsOverview envName={envName} />

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Left: Category breakdown */}
          <div className="lg:col-span-1 space-y-4">
            <CategoryBreakdown envName={envName} />

            {/* Quick Filters */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Tag className="h-4 w-4" />
                  Quick Filters
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">Status</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(["success", "error", "pending", "timeout", "cancelled"] as OperationStatus[]).map(
                      (status) => {
                        const Icon = statusIcons[status];
                        const isActive = selectedStatuses.includes(status);
                        return (
                          <Badge
                            key={status}
                            variant={isActive ? "default" : "outline"}
                            className={cn(
                              "cursor-pointer text-xs gap-1 capitalize transition-colors",
                              isActive && statusBgColors[status]
                            )}
                            onClick={() => toggleStatus(status)}
                          >
                            <Icon className={cn("h-3 w-3", status === "pending" && "animate-spin")} />
                            {status}
                          </Badge>
                        );
                      }
                    )}
                  </div>
                </div>

                <Separator />

                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">Category</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.keys(categoryLabels) as OperationCategory[]).map((cat) => {
                      const Icon = categoryIcons[cat];
                      const isActive = selectedCategories.includes(cat);
                      return (
                        <Badge
                          key={cat}
                          variant={isActive ? "default" : "outline"}
                          className={cn(
                            "cursor-pointer text-xs gap-1 transition-colors",
                            isActive && categoryColors[cat]
                          )}
                          onClick={() => toggleCategory(cat)}
                        >
                          <Icon className="h-3 w-3" />
                          {categoryLabels[cat]}
                        </Badge>
                      );
                    })}
                  </div>
                </div>

                <Separator />

                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-2">HTTP Method</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(["GET", "POST", "PUT", "PATCH", "DELETE", "CLI"] as OperationMethod[]).map(
                      (method) => {
                        const isActive = selectedMethods.includes(method);
                        return (
                          <Badge
                            key={method}
                            variant={isActive ? "default" : "outline"}
                            className={cn(
                              "cursor-pointer text-xs font-mono transition-colors",
                              isActive && methodColors[method]
                            )}
                            onClick={() => toggleMethod(method)}
                          >
                            {method}
                          </Badge>
                        );
                      }
                    )}
                  </div>
                </div>

                {hasFilters && (
                  <>
                    <Separator />
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full text-xs"
                      onClick={clearFilters}
                    >
                      <X className="h-3 w-3 mr-1" />
                      Clear All Filters
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right: Event Table */}
          <div className="lg:col-span-3">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
                    <TabsList className="h-8">
                      <TabsTrigger value="all" className="text-xs px-3">
                        All
                        <Badge variant="secondary" className="ml-1.5 text-[10px] h-4 px-1">
                          {filteredEvents.length}
                        </Badge>
                      </TabsTrigger>
                      <TabsTrigger value="errors" className="text-xs px-3">
                        Errors
                        {errorCount > 0 && (
                          <Badge variant="destructive" className="ml-1.5 text-[10px] h-4 px-1">
                            {errorCount}
                          </Badge>
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="bookmarked" className="text-xs px-3">
                        Bookmarked
                        {bookmarkCount > 0 && (
                          <Badge variant="secondary" className="ml-1.5 text-[10px] h-4 px-1">
                            {bookmarkCount}
                          </Badge>
                        )}
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>

                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search operations..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="h-8 w-64 pl-8 text-sm"
                      />
                      {searchQuery && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1/2 -translate-y-1/2 h-5 w-5"
                          onClick={() => setSearchQuery("")}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-0">
                <div className="rounded-md border-t">
                  <ScrollArea className="h-[calc(100vh-480px)] min-h-[400px]">
                    <Table>
                      <TableHeader className="sticky top-0 bg-background z-10">
                        <TableRow>
                          <TableHead className="w-[40px]"></TableHead>
                          <TableHead className="w-[180px]">
                            <SortableHeader
                              column="time"
                              label="Time"
                              sortConfig={sortConfig}
                              onSort={handleSort}
                            />
                          </TableHead>
                          <TableHead className="w-[80px]">
                            <SortableHeader
                              column="method"
                              label="Method"
                              sortConfig={sortConfig}
                              onSort={handleSort}
                            />
                          </TableHead>
                          <TableHead className="w-[120px]">
                            <SortableHeader
                              column="category"
                              label="Category"
                              sortConfig={sortConfig}
                              onSort={handleSort}
                            />
                          </TableHead>
                          <TableHead>
                            <SortableHeader
                              column="operation"
                              label="Operation"
                              sortConfig={sortConfig}
                              onSort={handleSort}
                            />
                          </TableHead>
                          <TableHead className="w-[100px]">
                            <SortableHeader
                              column="component"
                              label="Component"
                              sortConfig={sortConfig}
                              onSort={handleSort}
                            />
                          </TableHead>
                          <TableHead className="w-[80px]">
                            <SortableHeader
                              column="status"
                              label="Status"
                              sortConfig={sortConfig}
                              onSort={handleSort}
                            />
                          </TableHead>
                          <TableHead className="w-[80px]">
                            <SortableHeader
                              column="duration"
                              label="Duration"
                              sortConfig={sortConfig}
                              onSort={handleSort}
                            />
                          </TableHead>
                          <TableHead className="w-[50px]"></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {isLoading ? (
                          <TableRow>
                            <TableCell colSpan={9} className="h-40 text-center">
                              <div className="flex flex-col items-center justify-center text-muted-foreground">
                                <Loader2 className="h-8 w-8 mb-3 animate-spin opacity-40" />
                                <p className="text-sm font-medium">Loading events...</p>
                              </div>
                            </TableCell>
                          </TableRow>
                        ) : sortedData.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={9} className="h-40 text-center">
                              <div className="flex flex-col items-center justify-center text-muted-foreground">
                                <Activity className="h-10 w-10 mb-3 opacity-30" />
                                <p className="text-sm font-medium">No operations recorded</p>
                                <p className="text-xs mt-1">
                                  {hasFilters || searchQuery
                                    ? "Try adjusting your filters or search query"
                                    : "Operations will appear here as you use the application"}
                                </p>
                              </div>
                            </TableCell>
                          </TableRow>
                        ) : (
                          sortedData.map((event) => {
                            const StatusIcon = statusIcons[event.status];
                            const CatIcon = categoryIcons[event.category];

                            return (
                              <TableRow
                                key={event.id}
                                className={cn(
                                  "cursor-pointer hover:bg-muted/50 transition-colors",
                                  !event.isRead && "bg-primary/[0.02]",
                                  event.status === "error" && "bg-red-500/[0.02]"
                                )}
                                onClick={() => handleViewDetail(event)}
                              >
                                {/* Bookmark */}
                                <TableCell className="px-2">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      storeActions.toggleBookmark(event.id, envName);
                                    }}
                                  >
                                    {event.isBookmarked ? (
                                      <BookmarkCheck className="h-3.5 w-3.5 text-primary" />
                                    ) : (
                                      <Bookmark className="h-3.5 w-3.5 text-muted-foreground/30 hover:text-muted-foreground" />
                                    )}
                                  </Button>
                                </TableCell>

                                {/* Time */}
                                <TableCell className="font-mono text-xs">
                                  <Tooltip>
                                    <TooltipTrigger className="text-left">
                                      <div>
                                        <span className="text-muted-foreground">
                                          {formatRelativeTime(event.startTime)}
                                        </span>
                                        <br />
                                        <span className="text-[10px] text-muted-foreground/60">
                                          {format(new Date(event.startTime), "HH:mm:ss.SSS")}
                                        </span>
                                      </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      {format(new Date(event.startTime), "PPpp")}
                                    </TooltipContent>
                                  </Tooltip>
                                </TableCell>

                                {/* Method */}
                                <TableCell>
                                  {event.request?.method && (
                                    <Badge
                                      variant="outline"
                                      className={cn(
                                        "text-[10px] font-mono px-1.5 py-0",
                                        methodColors[event.request.method]
                                      )}
                                    >
                                      {event.request.method}
                                    </Badge>
                                  )}
                                </TableCell>

                                {/* Category */}
                                <TableCell>
                                  <Badge
                                    variant="outline"
                                    className={cn("text-xs gap-1", categoryColors[event.category])}
                                  >
                                    <CatIcon className="h-3 w-3" />
                                    {categoryLabels[event.category]}
                                  </Badge>
                                </TableCell>

                                {/* Operation */}
                                <TableCell>
                                  <div className="min-w-0">
                                    <p className="text-sm font-medium truncate">
                                      {event.operationType}
                                    </p>
                                    {event.request?.url && (
                                      <p className="text-[10px] text-muted-foreground font-mono truncate max-w-[300px]">
                                        {event.request.url}
                                      </p>
                                    )}
                                    {event.request?.command && (
                                      <p className="text-[10px] text-muted-foreground font-mono truncate max-w-[300px]">
                                        $ {event.request.command} {event.request.args?.join(" ")}
                                      </p>
                                    )}
                                    {event.error && (
                                      <p className="text-[10px] text-red-500 truncate max-w-[300px]">
                                        {event.error.message}
                                      </p>
                                    )}
                                  </div>
                                </TableCell>

                                {/* Component */}
                                <TableCell>
                                  {event.componentType && (
                                    <div>
                                      <Badge variant="secondary" className="text-[10px]">
                                        {event.componentType}
                                      </Badge>
                                      {event.componentName && (
                                        <p className="text-[10px] text-muted-foreground mt-0.5 truncate max-w-[100px]">
                                          {event.componentName}
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </TableCell>

                                {/* Status */}
                                <TableCell>
                                  <div className="flex items-center gap-1.5">
                                    <StatusIcon
                                      className={cn(
                                        "h-4 w-4",
                                        statusColors[event.status],
                                        event.status === "pending" && "animate-spin"
                                      )}
                                    />
                                    <span className={cn("text-xs capitalize", statusColors[event.status])}>
                                      {event.status}
                                    </span>
                                  </div>
                                  {event.response?.status && (
                                    <span className="text-[10px] text-muted-foreground font-mono">
                                      HTTP {event.response.status}
                                    </span>
                                  )}
                                </TableCell>

                                {/* Duration */}
                                <TableCell className="font-mono text-xs text-muted-foreground">
                                  {formatDuration(event.duration)}
                                </TableCell>

                                {/* Actions */}
                                <TableCell>
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <MoreHorizontal className="h-4 w-4" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                      <DropdownMenuItem onClick={() => handleViewDetail(event)}>
                                        <Eye className="mr-2 h-4 w-4" />
                                        View Details
                                      </DropdownMenuItem>
                                      <DropdownMenuItem onClick={() => handleCopyId(event.id)}>
                                        {copiedId === event.id ? (
                                          <Check className="mr-2 h-4 w-4" />
                                        ) : (
                                          <Copy className="mr-2 h-4 w-4" />
                                        )}
                                        Copy Event ID
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => storeActions.toggleBookmark(event.id, envName)}
                                      >
                                        {event.isBookmarked ? (
                                          <BookmarkCheck className="mr-2 h-4 w-4" />
                                        ) : (
                                          <Bookmark className="mr-2 h-4 w-4" />
                                        )}
                                        {event.isBookmarked ? "Remove Bookmark" : "Bookmark"}
                                      </DropdownMenuItem>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        onClick={() => storeActions.removeEvent(event.id, envName)}
                                        className="text-red-600"
                                      >
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        Remove
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </TableCell>
                              </TableRow>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </div>

                {/* Footer stats */}
                {sortedData.length > 0 && (
                  <div className="flex items-center justify-between px-4 py-2 border-t bg-muted/30 text-xs text-muted-foreground">
                    <span>
                      Showing {sortedData.length} of {events.length} events
                      {hasFilters && " (filtered)"}
                    </span>
                    <span>
                      Environment: <span className="font-mono font-medium">{envName}</span>
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Detail Sheet */}
        <ObservabilityDetailSheet
          event={selectedEvent}
          open={detailOpen}
          onOpenChange={setDetailOpen}
          envName={envName}
        />
      </div>
    </TooltipProvider>
  );
}
