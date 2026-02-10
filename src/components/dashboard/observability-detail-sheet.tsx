"use client";

import React, { useState } from "react";
import { format } from "date-fns";
import {
  Clock,
  Globe,
  Terminal,
  Navigation,
  Shield,
  Database,
  Settings,
  Cpu,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  Ban,
  Copy,
  Check,
  Bug,
  Info,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Tag,
  FileJson,
  User,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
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
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  useObservabilityStore,
  type ObservabilityEvent,
  type OperationCategory,
  type OperationStatus,
  type SeverityLevel,
  type OperationLog,
} from "@/lib/store/observability-store";

// ---- Shared icons/colors (duplicated for component independence) ----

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

const severityIcons: Record<SeverityLevel, React.ElementType> = {
  debug: Bug,
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
  critical: AlertCircle,
};

const severityColors: Record<SeverityLevel, string> = {
  debug: "text-gray-400",
  info: "text-blue-500",
  warning: "text-yellow-500",
  error: "text-red-500",
  critical: "text-red-700",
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

const initiatedByIcons: Record<string, React.ElementType> = {
  user: User,
  system: Cpu,
  "auto-refresh": RefreshCw,
};

function formatDuration(ms?: number): string {
  if (ms == null) return "—";
  if (ms < 1) return "<1ms";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

// ---- Collapsible JSON Section ----

function JsonSection({
  title,
  data,
  defaultOpen = false,
  icon: Icon,
}: {
  title: string;
  data: unknown;
  defaultOpen?: boolean;
  icon?: React.ElementType;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [copied, setCopied] = useState(false);

  if (data == null || (typeof data === "object" && Object.keys(data as object).length === 0)) {
    return null;
  }

  const jsonString = JSON.stringify(data, null, 2);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(jsonString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="flex items-center justify-between w-full py-2 px-3 rounded-md hover:bg-muted/50 transition-colors">
        <CollapsibleTrigger asChild>
          <button className="flex items-center gap-2 flex-1 text-left" type="button">
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            {Icon && <Icon className="h-3.5 w-3.5 text-muted-foreground" />}
            <span className="text-sm font-medium">{title}</span>
          </button>
        </CollapsibleTrigger>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0"
          onClick={handleCopy}
        >
          {copied ? (
            <Check className="h-3 w-3 text-green-500" />
          ) : (
            <Copy className="h-3 w-3 text-muted-foreground" />
          )}
        </Button>
      </div>
      <CollapsibleContent>
        <pre className="text-xs bg-muted/50 p-3 rounded-md overflow-x-auto font-mono mt-1 max-h-[300px] overflow-y-auto">
          {jsonString}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}

// ---- Key-Value Display ----

function KeyValue({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  if (value == null || value === "") return null;
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <span className="text-xs text-muted-foreground shrink-0">{label}</span>
      <span className={cn("text-xs text-right", mono && "font-mono")}>{value}</span>
    </div>
  );
}

// ---- Logs Timeline ----

function LogTimeline({ logs }: { logs: OperationLog[] }) {
  if (!logs.length) {
    return (
      <div className="flex flex-col items-center justify-center py-6 text-muted-foreground">
        <FileJson className="h-8 w-8 mb-2 opacity-30" />
        <p className="text-xs">No logs recorded</p>
      </div>
    );
  }

  return (
    <div className="space-y-1 py-2">
      {logs.map((log, i) => {
        const SevIcon = severityIcons[log.level];
        return (
          <div key={i} className="flex items-start gap-2 py-1.5 px-2 rounded hover:bg-muted/30 transition-colors">
            <SevIcon className={cn("h-3.5 w-3.5 mt-0.5 shrink-0", severityColors[log.level])} />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className={cn("text-xs font-medium capitalize", severityColors[log.level])}>
                  {log.level}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {format(new Date(log.timestamp), "HH:mm:ss.SSS")}
                </span>
              </div>
              <p className="text-xs text-foreground mt-0.5">{log.message}</p>
              {log.data != null && (
                <pre className="text-[10px] text-muted-foreground font-mono mt-1 bg-muted/30 p-1.5 rounded overflow-x-auto">
                  {JSON.stringify(log.data, null, 2)}
                </pre>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---- Main Detail Sheet ----

interface ObservabilityDetailSheetProps {
  event: ObservabilityEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  envName: string;
}

export function ObservabilityDetailSheet({
  event,
  open,
  onOpenChange,
  envName,
}: ObservabilityDetailSheetProps) {
  const store = useObservabilityStore();
  const [copiedId, setCopiedId] = useState(false);

  if (!event) return null;

  const StatusIcon = statusIcons[event.status];
  const CatIcon = categoryIcons[event.category];
  const InitiatedIcon = initiatedByIcons[event.initiatedBy] || User;

  const handleCopyId = () => {
    navigator.clipboard.writeText(event.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
    toast.success("Event ID copied");
  };

  const handleCopyAll = () => {
    navigator.clipboard.writeText(JSON.stringify(event, null, 2));
    toast.success("Full event data copied");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-[480px] sm:w-[580px] p-0 flex flex-col">
        {/* Header */}
        <SheetHeader className="p-4 pb-3 border-b shrink-0">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-base flex items-center gap-2">
                <StatusIcon
                  className={cn(
                    "h-5 w-5 shrink-0",
                    statusColors[event.status],
                    event.status === "pending" && "animate-spin"
                  )}
                />
                <span className="truncate">{event.operationType}</span>
              </SheetTitle>
              <SheetDescription className="mt-1 flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className={cn("text-[10px] gap-1", categoryColors[event.category])}>
                  <CatIcon className="h-3 w-3" />
                  {categoryLabels[event.category]}
                </Badge>
                {event.request?.method && (
                  <Badge
                    variant="outline"
                    className={cn("text-[10px] font-mono", methodColors[event.request.method])}
                  >
                    {event.request.method}
                  </Badge>
                )}
                <Badge variant="outline" className={cn("text-[10px] capitalize gap-1", statusBgColors[event.status])}>
                  {event.status}
                </Badge>
              </SheetDescription>
            </div>
            <div className="flex items-center gap-1 ml-2 shrink-0">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => store.toggleBookmark(event.id, envName)}
                  >
                    {event.isBookmarked ? (
                      <BookmarkCheck className="h-4 w-4 text-primary" />
                    ) : (
                      <Bookmark className="h-4 w-4 text-muted-foreground" />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{event.isBookmarked ? "Remove bookmark" : "Bookmark"}</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleCopyAll}>
                    <FileJson className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Copy full event JSON</TooltipContent>
              </Tooltip>
            </div>
          </div>
        </SheetHeader>

        {/* Content */}
        <TooltipProvider>
          <Tabs defaultValue="overview" className="w-full flex flex-col flex-1 min-h-0">
            <TabsList className="w-full justify-start rounded-none border-b h-9 px-4 shrink-0">
              <TabsTrigger value="overview" className="text-xs">Overview</TabsTrigger>
              <TabsTrigger value="request" className="text-xs">Request</TabsTrigger>
              <TabsTrigger value="response" className="text-xs">Response</TabsTrigger>
              <TabsTrigger value="logs" className="text-xs">
                Logs
                {event.logs.length > 0 && (
                  <Badge variant="secondary" className="ml-1 text-[10px] h-4 px-1">
                    {event.logs.length}
                  </Badge>
                )}
              </TabsTrigger>
              {event.error && <TabsTrigger value="error" className="text-xs text-red-500">Error</TabsTrigger>}
            </TabsList>

            <div className="flex-1 min-h-0 overflow-y-auto">

              {/* Overview Tab */}
              <TabsContent value="overview" className="p-4 space-y-4 mt-0">
                {/* Event ID */}
                <div className="flex items-center gap-2 bg-muted/30 rounded-lg p-3">
                  <span className="text-xs text-muted-foreground">Event ID</span>
                  <code className="text-[10px] font-mono text-muted-foreground flex-1 truncate">
                    {event.id}
                  </code>
                  <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={handleCopyId}>
                    {copiedId ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                  </Button>
                </div>

                {/* Timing */}
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Clock className="h-3 w-3" />
                    Timing
                  </h4>
                  <div className="bg-muted/20 rounded-lg p-3 space-y-0.5">
                    <KeyValue label="Started" value={format(new Date(event.startTime), "PPpp")} mono />
                    <KeyValue
                      label="Ended"
                      value={event.endTime ? format(new Date(event.endTime), "PPpp") : "In progress..."}
                      mono
                    />
                    <KeyValue label="Duration" value={formatDuration(event.duration)} mono />
                  </div>
                </div>

                {/* Context */}
                <div className="space-y-1">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Info className="h-3 w-3" />
                    Context
                  </h4>
                  <div className="bg-muted/20 rounded-lg p-3 space-y-0.5">
                    <KeyValue label="Environment" value={event.environment} mono />
                    <KeyValue label="Source" value={event.source} />
                    <KeyValue label="Component Type" value={event.componentType} />
                    <KeyValue label="Component Name" value={event.componentName} mono />
                    <KeyValue
                      label="Initiated By"
                      value={
                        <span className="flex items-center gap-1 capitalize">
                          <InitiatedIcon className="h-3 w-3" />
                          {event.initiatedBy}
                        </span>
                      }
                    />
                    <KeyValue label="Severity" value={
                      <span className={cn("capitalize flex items-center gap-1", severityColors[event.severity])}>
                        {React.createElement(severityIcons[event.severity], { className: "h-3 w-3" })}
                        {event.severity}
                      </span>
                    } />
                    {event.correlationId && <KeyValue label="Correlation ID" value={event.correlationId} mono />}
                    {event.parentId && <KeyValue label="Parent ID" value={event.parentId} mono />}
                  </div>
                </div>

                {/* Tags */}
                {event.tags.length > 0 && (
                  <div className="space-y-1">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Tag className="h-3 w-3" />
                      Tags
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {event.tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-[10px]">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Metadata */}
                <JsonSection title="Metadata" data={event.metadata} icon={FileJson} />
              </TabsContent>

              {/* Request Tab */}
              <TabsContent value="request" className="p-4 space-y-4 mt-0">
                {event.request ? (
                  <>
                    {/* URL / Command */}
                    {event.request.url && (
                      <div className="space-y-1">
                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                          URL
                        </h4>
                        <div className="bg-muted/30 rounded-lg p-3 flex items-center gap-2">
                          {event.request.method && (
                            <Badge
                              variant="outline"
                              className={cn("text-[10px] font-mono shrink-0", methodColors[event.request.method])}
                            >
                              {event.request.method}
                            </Badge>
                          )}
                          <code className="text-xs font-mono break-all">{event.request.url}</code>
                        </div>
                      </div>
                    )}
                    {event.request.command && (
                      <div className="space-y-1">
                        <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                          Command
                        </h4>
                        <div className="bg-muted/30 rounded-lg p-3">
                          <code className="text-xs font-mono">
                            $ {event.request.command} {event.request.args?.join(" ")}
                          </code>
                        </div>
                      </div>
                    )}
                    <JsonSection title="Headers" data={event.request.headers} defaultOpen={false} />
                    <JsonSection title="Parameters" data={event.request.params} icon={Settings} />
                    <JsonSection title="Request Body" data={event.request.body} defaultOpen icon={FileJson} />
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    <Globe className="h-8 w-8 mb-2 opacity-30" />
                    <p className="text-xs">No request data captured</p>
                  </div>
                )}
              </TabsContent>

              {/* Response Tab */}
              <TabsContent value="response" className="p-4 space-y-4 mt-0">
                {event.response ? (
                  <>
                    <div className="space-y-1">
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Status
                      </h4>
                      <div className="bg-muted/30 rounded-lg p-3 flex items-center gap-3">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-sm font-mono",
                            event.response.status && event.response.status < 300
                              ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : event.response.status && event.response.status < 400
                              ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400"
                              : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                          )}
                        >
                          {event.response.status}
                        </Badge>
                        <span className="text-sm text-muted-foreground">{event.response.statusText}</span>
                        {event.response.size && (
                          <span className="text-xs text-muted-foreground font-mono ml-auto">
                            {event.response.size > 1024
                              ? `${(event.response.size / 1024).toFixed(1)} KB`
                              : `${event.response.size} B`}
                          </span>
                        )}
                      </div>
                    </div>
                    <JsonSection title="Response Headers" data={event.response.headers} />
                    <JsonSection title="Response Body" data={event.response.body} defaultOpen icon={FileJson} />
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
                    {event.status === "pending" ? (
                      <>
                        <Loader2 className="h-8 w-8 mb-2 animate-spin opacity-30" />
                        <p className="text-xs">Awaiting response...</p>
                      </>
                    ) : (
                      <>
                        <Database className="h-8 w-8 mb-2 opacity-30" />
                        <p className="text-xs">No response data captured</p>
                      </>
                    )}
                  </div>
                )}
              </TabsContent>

              {/* Logs Tab */}
              <TabsContent value="logs" className="p-4 mt-0">
                <LogTimeline logs={event.logs} />
              </TabsContent>

              {/* Error Tab */}
              {event.error && (
                <TabsContent value="error" className="p-4 space-y-4 mt-0">
                  <div className="bg-red-500/5 border border-red-200 dark:border-red-900/50 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        {event.error.code && (
                          <Badge variant="outline" className="text-[10px] font-mono bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 mb-2">
                            {event.error.code}
                          </Badge>
                        )}
                        <p className="text-sm font-medium text-red-700 dark:text-red-400">
                          {event.error.message}
                        </p>
                      </div>
                    </div>
                  </div>

                  {event.error.stack && (
                    <div className="space-y-1">
                      <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                        Stack Trace
                      </h4>
                      <pre className="text-[10px] bg-muted/50 p-3 rounded-md overflow-x-auto font-mono max-h-[300px] overflow-y-auto whitespace-pre-wrap break-all">
                        {event.error.stack}
                      </pre>
                    </div>
                  )}

                  <JsonSection title="Error Details" data={event.error.details} defaultOpen icon={AlertCircle} />
                </TabsContent>
              )}
            </div>
          </Tabs>
        </TooltipProvider>

        {/* Footer */}
        <div className="border-t p-3 shrink-0 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() => {
                store.toggleBookmark(event.id, envName);
              }}
            >
              {event.isBookmarked ? (
                <BookmarkCheck className="h-3.5 w-3.5 mr-1 text-primary" />
              ) : (
                <Bookmark className="h-3.5 w-3.5 mr-1" />
              )}
              {event.isBookmarked ? "Bookmarked" : "Bookmark"}
            </Button>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground hover:text-destructive"
            onClick={() => {
              store.removeEvent(event.id, envName);
              onOpenChange(false);
            }}
          >
            <Trash2 className="h-3.5 w-3.5 mr-1" />
            Remove
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default ObservabilityDetailSheet;
