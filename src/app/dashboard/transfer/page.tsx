"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  ArrowRight,
  ArrowLeftRight,
  Bot,
  Wrench,
  Package,
  Link2,
  CheckCircle,
  XCircle,
  Loader2,
  AlertCircle,
  ChevronRight,
  ChevronDown,
  Search,
  Globe,
  Server,
  RefreshCw,
  Info,
  Check,
  X,
  FileText,
  Clock,
  TriangleAlert,
  Play,
  History,
  Plus,
  Trash2,
  Calendar,
  Workflow,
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
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { useEnvironmentStore, useActivityStore } from "@/lib/store";
import {
  useCachedAgents,
  useCachedTools,
  useCachedToolkits,
  useCachedConnections,
} from "@/lib/hooks/use-dashboard-data";

// Component type configuration
const componentTypes = {
  agent: {
    icon: Bot,
    label: "Agents",
    color: "text-purple-500",
    bgColor: "bg-purple-500/10",
    borderColor: "border-purple-500/20",
  },
  flow: {
    icon: Workflow,
    label: "Flows",
    color: "text-indigo-500",
    bgColor: "bg-indigo-500/10",
    borderColor: "border-indigo-500/20",
  },
  tool: {
    icon: Wrench,
    label: "Tools",
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
    borderColor: "border-blue-500/20",
  },
  toolkit: {
    icon: Package,
    label: "Toolkits",
    color: "text-green-500",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/20",
  },
  connection: {
    icon: Link2,
    label: "Connections",
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/20",
  },
};

type ComponentType = keyof typeof componentTypes;
type WizardStep = "target" | "select" | "validate" | "review" | "transfer" | "complete";

interface TransferableComponent {
  id: string;
  name: string;
  displayName?: string;
  type: ComponentType;
  description?: string;
  /** For agents: 'native' | 'external'; for tools: 'python' | 'openapi' | 'mcp' */
  kind?: string;
}

interface TransferResult {
  componentName: string;
  componentType: string;
  success: boolean;
  error?: string;
  duration?: number;
}

interface TransferProgress {
  current: number;
  total: number;
  currentComponent: string;
  status: "exporting" | "importing" | "complete" | "error" | "cancelled";
}

interface ValidationResult {
  canTransfer: boolean;
  conflicts: Array<{
    componentName: string;
    componentType: string;
    existsInTarget: boolean;
  }>;
  warnings: string[];
  missingDependencies: Array<{
    componentName: string;
    componentType: string;
    dependencyName: string;
    dependencyType: string;
    required: boolean;
    suggestion: string;
  }>;
  importOrder: Array<{
    component: TransferableComponent;
    order: number;
    dependsOn: string[];
    status: 'ready' | 'blocked';
    blockReason?: string;
  }>;
}

interface TransferLog {
  timestamp: Date;
  level: "info" | "success" | "error" | "warning";
  message: string;
  component?: string;
}

interface TransferSession {
  id: string;
  startTime: Date;
  endTime?: Date;
  sourceEnv: string;
  targetEnv: string;
  components: number;
  successful: number;
  failed: number;
  skipped: number;
  status: "running" | "completed" | "failed" | "cancelled";
  logs: TransferLog[];
  results: TransferResult[];
}

// Local storage key for transfer history
const TRANSFER_HISTORY_KEY = "orchestrate-transfer-history";

// Load transfer history from localStorage
function loadTransferHistory(): TransferSession[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(TRANSFER_HISTORY_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      // Convert date strings back to Date objects
      return parsed.map((session: TransferSession) => ({
        ...session,
        startTime: new Date(session.startTime),
        endTime: session.endTime ? new Date(session.endTime) : undefined,
        logs: session.logs.map((log: TransferLog) => ({
          ...log,
          timestamp: new Date(log.timestamp),
        })),
      }));
    }
  } catch (e) {
    console.error("Failed to load transfer history:", e);
  }
  return [];
}

// Save transfer history to localStorage
function saveTransferHistory(sessions: TransferSession[]) {
  if (typeof window === "undefined") return;
  try {
    // Keep only last 50 sessions
    const toSave = sessions.slice(-50);
    localStorage.setItem(TRANSFER_HISTORY_KEY, JSON.stringify(toSave));
  } catch (e) {
    console.error("Failed to save transfer history:", e);
  }
}

// Step indicator component
function StepIndicator({ 
  steps, 
  currentStep 
}: { 
  steps: { id: WizardStep; label: string }[];
  currentStep: WizardStep;
}) {
  const currentIndex = steps.findIndex(s => s.id === currentStep);
  
  return (
    <div className="flex items-center justify-center gap-1 mb-6">
      {steps.map((step, index) => {
        const isActive = step.id === currentStep;
        const isCompleted = index < currentIndex;
        
        return (
          <div key={step.id} className="flex items-center">
            <div className="flex items-center gap-1.5">
              <div
                className={`
                  w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium
                  transition-colors duration-200
                  ${isCompleted 
                    ? "bg-green-500 text-white" 
                    : isActive 
                      ? "bg-primary text-primary-foreground" 
                      : "bg-muted text-muted-foreground"
                  }
                `}
              >
                {isCompleted ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </div>
              <span className={`text-xs hidden md:inline ${isActive ? "font-medium" : "text-muted-foreground"}`}>
                {step.label}
              </span>
            </div>
            {index < steps.length - 1 && (
              <ChevronRight className="h-3.5 w-3.5 mx-1 text-muted-foreground" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// Environment card component
function EnvironmentCard({
  label,
  environment,
  isSource = false,
}: {
  label: string;
  environment: { name: string; url: string; type?: string } | null | undefined;
  isSource?: boolean;
}) {
  const isLocal = environment?.type === 'local' || environment?.url?.includes('localhost');
  const iconColor = isSource ? 'text-blue-500' : 'text-green-500';
  
  return (
    <div className={`p-3 rounded-lg border min-h-[86px] ${isSource ? 'bg-blue-500/5 border-blue-500/20' : 'bg-green-500/5 border-green-500/20'}`}>
      <div className="flex items-center gap-2 mb-1">
        {isLocal ? (
          <Server className={`h-3.5 w-3.5 ${iconColor}`} />
        ) : (
          <Globe className={`h-3.5 w-3.5 ${iconColor}`} />
        )}
        <span className="text-xs font-medium text-muted-foreground uppercase">{label}</span>
      </div>
      {environment ? (
        <>
          <p className="font-medium text-sm h-5 flex items-center">{environment.name}</p>
          <p className="text-xs text-muted-foreground truncate" title={environment.url}>{environment.url}</p>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">Not selected</p>
      )}
    </div>
  );
}

// Transfer log component
function TransferLogView({ logs }: { logs: TransferLog[] }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const getLevelIcon = (level: TransferLog["level"]) => {
    switch (level) {
      case "success": return <CheckCircle className="h-3 w-3 text-green-500" />;
      case "error": return <XCircle className="h-3 w-3 text-red-500" />;
      case "warning": return <TriangleAlert className="h-3 w-3 text-yellow-500" />;
      default: return <Info className="h-3 w-3 text-blue-500" />;
    }
  };

  return (
    <div ref={scrollRef} className="h-[180px] overflow-y-auto font-mono text-xs bg-muted/30 rounded-lg p-3 space-y-1">
      {logs.length === 0 ? (
        <p className="text-muted-foreground text-center py-4">No logs yet</p>
      ) : (
        logs.map((log, index) => (
          <div key={index} className="flex items-start gap-2">
            <span className="text-muted-foreground shrink-0">
              {log.timestamp.toLocaleTimeString()}
            </span>
            {getLevelIcon(log.level)}
            <span className={`flex-1 ${
              log.level === 'error' ? 'text-red-400' : 
              log.level === 'success' ? 'text-green-400' : 
              log.level === 'warning' ? 'text-yellow-400' : ''
            }`}>
              {log.component && <span className="text-muted-foreground">[{log.component}] </span>}
              {log.message}
            </span>
          </div>
        ))
      )}
    </div>
  );
}

// Transfer Wizard Dialog
function TransferWizardDialog({
  open,
  onOpenChange,
  onComplete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: (session: TransferSession) => void;
}) {
  // Environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const sourceEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  // Wizard state
  const [step, setStep] = useState<WizardStep>("target");
  const [targetEnvName, setTargetEnvName] = useState<string>("");
  const [selectedComponents, setSelectedComponents] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedTypes, setExpandedTypes] = useState<Set<ComponentType>>(
    new Set(["agent", "flow", "tool", "toolkit", "connection"])
  );
  
  // Validation state
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<ValidationResult | null>(null);
  const [conflictActions, setConflictActions] = useState<Record<string, 'replace' | 'skip'>>({});
  
  // Transfer state
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferProgress, setTransferProgress] = useState<TransferProgress | null>(null);
  const [transferResults, setTransferResults] = useState<TransferResult[]>([]);
  const [transferLogs, setTransferLogs] = useState<TransferLog[]>([]);
  const logsRef = useRef<TransferLog[]>([]); // Ref to track logs synchronously
  const cancelledRef = useRef(false);
  
  // Activity logging
  const addActivity = useActivityStore((state) => state.addActivity);
  
  // Dialog state
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  
  // Fetch components from source environment
  const { data: agents, isLoading: agentsLoading, refetch: refetchAgents } = useCachedAgents();
  const { data: tools, isLoading: toolsLoading, refetch: refetchTools } = useCachedTools();
  const { data: toolkits, isLoading: toolkitsLoading, refetch: refetchToolkits } = useCachedToolkits();
  const { data: connections, isLoading: connectionsLoading, refetch: refetchConnections } = useCachedConnections();

  const isLoading = agentsLoading || toolsLoading || toolkitsLoading || connectionsLoading;

  // Target environment
  const targetEnv = useMemo(
    () => environments.find((e) => e.name === targetEnvName),
    [environments, targetEnvName]
  );

  // Available target environments (exclude source)
  const availableTargets = useMemo(
    () => environments.filter((e) => e.name !== activeEnvironmentName && e.isConnected),
    [environments, activeEnvironmentName]
  );

  // Build transferable components list
  const allComponents: TransferableComponent[] = useMemo(() => {
    const components: TransferableComponent[] = [];

    (agents || []).forEach((agent: { id: string; name: string; displayName?: string; description?: string; kind?: string }) => {
      components.push({
        id: agent.id,
        name: agent.name,
        displayName: agent.displayName,
        type: "agent",
        description: agent.description,
        kind: agent.kind || 'native',
      });
    });

    (tools || []).forEach((tool: { id: string; name: string; displayName?: string; description?: string; kind?: string; type?: string }) => {
      // Categorize flow-type tools separately (check binding.flow too - API may not set kind/type)
      const isFlow = tool.kind === 'flow' || tool.type === 'flow' || !!(tool as Record<string, unknown> & { binding?: { flow?: unknown } }).binding?.flow;
      components.push({
        id: tool.id,
        name: tool.name,
        displayName: tool.displayName,
        type: isFlow ? "flow" : "tool",
        description: tool.description,
        kind: tool.kind,
      });
    });

    (toolkits || []).forEach((toolkit: { id: string; name: string; displayName?: string; description?: string }) => {
      components.push({
        id: toolkit.id,
        name: toolkit.name,
        displayName: toolkit.displayName,
        type: "toolkit",
        description: toolkit.description,
      });
    });

    (connections || []).forEach((connection: { id: string; name: string; displayName?: string; description?: string }) => {
      components.push({
        id: connection.id,
        name: connection.name,
        displayName: connection.displayName,
        type: "connection",
        description: connection.description,
      });
    });

    return components;
  }, [agents, tools, toolkits, connections]);

  // Filter components by search
  const filteredComponents = useMemo(() => {
    if (!searchQuery) return allComponents;
    const query = searchQuery.toLowerCase();
    return allComponents.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.displayName?.toLowerCase().includes(query) ||
        c.description?.toLowerCase().includes(query)
    );
  }, [allComponents, searchQuery]);

  // Group components by type
  const groupedComponents = useMemo(() => {
    const groups: Record<ComponentType, TransferableComponent[]> = {
      agent: [],
      flow: [],
      tool: [],
      toolkit: [],
      connection: [],
    };
    filteredComponents.forEach((c) => {
      groups[c.type].push(c);
    });
    return groups;
  }, [filteredComponents]);

  // Selected components data
  const selectedComponentsData = useMemo(() => {
    return allComponents.filter((c) => selectedComponents.has(c.id));
  }, [allComponents, selectedComponents]);

  // Wizard steps configuration
  const wizardSteps: { id: WizardStep; label: string }[] = [
    { id: "target", label: "Target" },
    { id: "select", label: "Select" },
    { id: "validate", label: "Validate" },
    { id: "review", label: "Review" },
    { id: "transfer", label: "Transfer" },
    { id: "complete", label: "Done" },
  ];

  // Reset wizard when dialog opens
  useEffect(() => {
    if (open) {
      setStep("target");
      setTargetEnvName("");
      setSelectedComponents(new Set());
      setSearchQuery("");
      setTransferProgress(null);
      setTransferResults([]);
      setTransferLogs([]);
      logsRef.current = []; // Reset logs ref
      setIsTransferring(false);
      setValidationResult(null);
      setConflictActions({});
      cancelledRef.current = false;
    }
  }, [open]);

  // Add log entry - updates both state and ref for synchronous access
  const addLog = useCallback((level: TransferLog["level"], message: string, component?: string) => {
    const logEntry: TransferLog = { timestamp: new Date(), level, message, component };
    logsRef.current = [...logsRef.current, logEntry];
    setTransferLogs(prev => [...prev, logEntry]);
  }, []);

  // Toggle component selection
  const toggleComponent = useCallback((id: string) => {
    setSelectedComponents((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Select all of a type
  const selectAllOfType = useCallback((type: ComponentType) => {
    const typeComponents = groupedComponents[type];
    setSelectedComponents((prev) => {
      const next = new Set(prev);
      typeComponents.forEach((c) => next.add(c.id));
      return next;
    });
  }, [groupedComponents]);

  // Deselect all of a type
  const deselectAllOfType = useCallback((type: ComponentType) => {
    const typeComponents = groupedComponents[type];
    setSelectedComponents((prev) => {
      const next = new Set(prev);
      typeComponents.forEach((c) => next.delete(c.id));
      return next;
    });
  }, [groupedComponents]);

  // Toggle section expansion
  const toggleTypeExpansion = useCallback((type: ComponentType) => {
    setExpandedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) {
        next.delete(type);
      } else {
        next.add(type);
      }
      return next;
    });
  }, []);

  // Import order priority (lower = imported first, matching repository import wizard)
  const TYPE_PRIORITY: Record<ComponentType, number> = useMemo(() => ({
    connection: 1,
    tool: 2,
    flow: 3,
    toolkit: 4,
    agent: 5,
  }), []);

  // Validate transfer
  const handleValidate = useCallback(async () => {
    if (!sourceEnv || !targetEnv) return;
    
    setIsValidating(true);
    addLog("info", "Starting validation...");
    
    try {
      // Build target headers to check existing components
      const targetHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        "x-orchestrate-endpoint": targetEnv.url,
        "x-orchestrate-deployment": targetEnv.type || "local",
      };
      if (targetEnv.apiKey) {
        targetHeaders["x-orchestrate-apikey"] = targetEnv.apiKey;
      }

      // Fetch existing components in target environment
      const [targetAgentsRes, targetToolsRes, targetToolkitsRes, targetConnectionsRes] = await Promise.all([
        fetch("/api/orchestrate/agents", { headers: targetHeaders }).then(r => r.json()).catch(() => ({ data: [] })),
        fetch("/api/orchestrate/tools", { headers: targetHeaders }).then(r => r.json()).catch(() => ({ data: [] })),
        fetch("/api/orchestrate/toolkits", { headers: targetHeaders }).then(r => r.json()).catch(() => ({ data: [] })),
        fetch("/api/orchestrate/connections", { headers: targetHeaders }).then(r => r.json()).catch(() => ({ data: [] })),
      ]);

      // Extract arrays from response (handle both { data: [] } and [] formats)
      const targetAgents = Array.isArray(targetAgentsRes) ? targetAgentsRes : (targetAgentsRes?.data || []);
      const targetTools = Array.isArray(targetToolsRes) ? targetToolsRes : (targetToolsRes?.data || []);
      const targetToolkits = Array.isArray(targetToolkitsRes) ? targetToolkitsRes : (targetToolkitsRes?.data || []);
      const targetConnections = Array.isArray(targetConnectionsRes) ? targetConnectionsRes : (targetConnectionsRes?.data || []);

      // Build existing component name sets in target (by type)
      const existingByType: Record<string, Set<string>> = {
        agent: new Set(targetAgents.map((a: { name: string }) => a.name)),
        tool: new Set(targetTools.map((t: { name: string }) => t.name)),
        toolkit: new Set(targetToolkits.map((tk: { name: string }) => tk.name)),
        connection: new Set([
          ...targetConnections.map((c: { name: string }) => c.name),
          ...targetConnections.map((c: { app_id?: string }) => c.app_id).filter(Boolean),
        ]),
      };

      // Build selected component name sets (by type)
      const selectedByType: Record<string, Set<string>> = {
        agent: new Set<string>(),
        tool: new Set<string>(),
        toolkit: new Set<string>(),
        connection: new Set<string>(),
      };
      for (const comp of selectedComponentsData) {
        selectedByType[comp.type]?.add(comp.name);
      }

      // --- Dependency Extraction ---
      // Fetch actual dependency info from the SOURCE environment APIs.
      // The list endpoints don't return dependency details, so we must fetch
      // per-agent tools and per-tool connections from the source.
      
      // Build SOURCE headers (for fetching dependency details)
      const sourceHeaders: Record<string, string> = {
        "Content-Type": "application/json",
        "x-orchestrate-endpoint": sourceEnv.url,
        "x-orchestrate-deployment": sourceEnv.type || "local",
      };
      if (sourceEnv.apiKey) {
        sourceHeaders["x-orchestrate-apikey"] = sourceEnv.apiKey;
      }

      interface ComponentDep {
        name: string;
        type: string;
        required: boolean;
      }
      const dependencyMap = new Map<string, { type: ComponentType; deps: ComponentDep[] }>();

      // Build a lookup map: tool ID → tool name (from full tools list)
      // CIO agent detail may return tool IDs (UUIDs) instead of names
      const allToolsList = (tools || []) as Array<{ id: string; name: string; app_id?: string; connectionName?: string; connection_name?: string }>;
      const toolIdToName = new Map<string, string>();
      const toolNameToData = new Map<string, { app_id?: string; connectionName?: string; connection_name?: string }>();
      for (const t of allToolsList) {
        toolIdToName.set(t.id, t.name);
        toolNameToData.set(t.name, { app_id: t.app_id, connectionName: t.connectionName, connection_name: t.connection_name });
      }

      // Agents: fetch agent DETAIL from source to get tools[] array
      // The list API doesn't include tools, but GET /agents/{id} does
      const selectedAgents = (agents || []).filter((a: { id: string }) => selectedComponents.has(a.id));
      addLog("info", `Fetching details for ${selectedAgents.length} agent(s) from source...`);

      const agentDetailFetches = selectedAgents.map(async (agent: { id: string; name: string; toolkits?: string[]; collaborators?: string[] }) => {
        try {
          const res = await fetch(`/api/orchestrate/agents/${agent.id}`, { headers: sourceHeaders });
          const data = await res.json();
          // Agent detail returns tools as AgentTool[] with { toolId, name, ... }
          // or in some cases the tools field may contain raw IDs
          const agentDetail = data?.data || data;
          const rawTools: Array<{ toolId?: string; name?: string }> = agentDetail?.tools || [];
          
          // Resolve tool names — tools may come as objects or as UUID strings
          const resolvedToolNames: string[] = [];
          for (const t of rawTools) {
            if (typeof t === 'string') {
              // UUID string — look up in tools list
              const name = toolIdToName.get(t) || t;
              resolvedToolNames.push(name);
            } else if (t.name) {
              resolvedToolNames.push(t.name);
            } else if (t.toolId) {
              const name = toolIdToName.get(t.toolId) || t.toolId;
              resolvedToolNames.push(name);
            }
          }

          return {
            agent: {
              ...agent,
              toolkits: agentDetail?.toolkits || agent.toolkits,
              collaborators: agentDetail?.collaborators || agent.collaborators,
            },
            toolNames: resolvedToolNames,
          };
        } catch (err) {
          console.warn(`[Validate] Failed to fetch detail for agent "${agent.name}":`, err);
          return { agent, toolNames: [] as string[] };
        }
      });

      const agentDetailResults = await Promise.all(agentDetailFetches);

      for (const { agent, toolNames } of agentDetailResults) {
        const deps: ComponentDep[] = [];

        // Tool dependencies (resolved from agent detail)
        for (const toolName of toolNames) {
          deps.push({ name: toolName, type: 'tool', required: true });
        }

        // Toolkit dependencies
        if (agent.toolkits && Array.isArray(agent.toolkits)) {
          for (const tk of agent.toolkits) {
            if (typeof tk === 'string') {
              deps.push({ name: tk, type: 'toolkit', required: true });
            }
          }
        }

        // Collaborator dependencies (other agents — optional)
        if (agent.collaborators && Array.isArray(agent.collaborators)) {
          for (const c of agent.collaborators) {
            if (typeof c === 'string') {
              deps.push({ name: c, type: 'agent', required: false });
            }
          }
        }

        if (deps.length > 0) {
          addLog("info", `Agent "${agent.name}" depends on: ${deps.map(d => `${d.type}:${d.name}`).join(', ')}`);
        }

        dependencyMap.set(agent.name, { type: 'agent', deps });
      }

      // Tools: depend on connections (use app_id / connection_name from list data)
      for (const tool of (tools || []) as Array<{
        id: string; name: string;
        app_id?: string; connectionName?: string; connection_name?: string;
      }>) {
        if (!selectedComponents.has(tool.id)) continue;
        const deps: ComponentDep[] = [];
        const connName = tool.app_id || tool.connectionName || tool.connection_name;
        if (connName) {
          deps.push({ name: connName, type: 'connection', required: true });
        }
        dependencyMap.set(tool.name, { type: 'tool', deps });
      }

      // Also extract tool→connection deps from agent's tools (these tools may not be selected individually)
      for (const { toolNames } of agentDetailResults) {
        for (const toolName of toolNames) {
          if (!dependencyMap.has(toolName)) {
            const deps: ComponentDep[] = [];
            // Look up connection info from the full tools list
            const toolData = toolNameToData.get(toolName);
            const connName = toolData?.app_id || toolData?.connectionName || toolData?.connection_name;
            if (connName) {
              deps.push({ name: connName, type: 'connection', required: true });
            }
            dependencyMap.set(toolName, { type: 'tool', deps });
          }
        }
      }

      // Toolkits: depend on connections
      for (const toolkit of (toolkits || []) as Array<{
        id: string; name: string;
        connectionId?: string; connectionName?: string;
      }>) {
        if (!selectedComponents.has(toolkit.id)) continue;
        const deps: ComponentDep[] = [];
        const connName = toolkit.connectionName || toolkit.connectionId;
        if (connName) {
          deps.push({ name: connName, type: 'connection', required: true });
        }
        dependencyMap.set(toolkit.name, { type: 'toolkit', deps });
      }

      // Connections: leaf nodes (no dependencies)
      for (const conn of (connections || []) as Array<{ id: string; name: string }>) {
        if (!selectedComponents.has(conn.id)) continue;
        dependencyMap.set(conn.name, { type: 'connection', deps: [] });
      }

      // --- Analyze Dependencies & Build Import Order ---
      const conflicts: ValidationResult["conflicts"] = [];
      const missingDependencies: ValidationResult["missingDependencies"] = [];
      const importOrder: ValidationResult["importOrder"] = [];
      const warnings: string[] = [];

      // Sort selected components by type priority (connections first, agents last)
      const sortedComponents = [...selectedComponentsData].sort(
        (a, b) => TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type]
      );

      for (const component of sortedComponents) {
        const depInfo = dependencyMap.get(component.name);
        const deps = depInfo?.deps || [];
        const dependsOn: string[] = [];
        let status: 'ready' | 'blocked' = 'ready';
        let blockReason: string | undefined;

        // Check each dependency
        for (const dep of deps) {
          const existsInTarget = existingByType[dep.type]?.has(dep.name) || false;
          const isSelected = selectedByType[dep.type]?.has(dep.name) || false;

          if (dep.required && !existsInTarget && !isSelected) {
            // Required dependency is missing — block this component
            status = 'blocked';
            blockReason = `Missing required ${dep.type}: "${dep.name}"`;

            missingDependencies.push({
              componentName: component.name,
              componentType: component.type,
              dependencyName: dep.name,
              dependencyType: dep.type,
              required: true,
              suggestion: `Add "${dep.name}" ${dep.type} to the transfer, or ensure it exists in the target environment`,
            });
          } else if (isSelected && !existsInTarget) {
            // Dependency is selected for transfer but doesn't exist yet in target
            dependsOn.push(dep.name);
          }

          // Warn about optional missing dependencies
          if (!dep.required && !existsInTarget && !isSelected) {
            warnings.push(
              `${component.type} "${component.name}" has optional dependency "${dep.name}" (${dep.type}) which is not available`
            );
          }
        }

        // Check for conflicts (component already exists in target)
        const existsInTarget = existingByType[component.type]?.has(component.name) || false;
        if (existsInTarget) {
          conflicts.push({
            componentName: component.name,
            componentType: component.type,
            existsInTarget: true,
          });
        }

        importOrder.push({
          component,
          order: TYPE_PRIORITY[component.type],
          dependsOn,
          status,
          blockReason,
        });
      }

      // Build warnings
      if (conflicts.length > 0) {
        warnings.push(`${conflicts.length} component(s) already exist in target environment`);
      }
      
      const blockedCount = importOrder.filter(i => i.status === 'blocked').length;
      if (blockedCount > 0) {
        warnings.unshift(`${blockedCount} component(s) have missing dependencies and cannot be transferred`);
      }

      // Can transfer if no blocked items (conflicts are handled via replace/skip)
      const canTransfer = importOrder.every(item => item.status !== 'blocked');

      setValidationResult({
        canTransfer,
        conflicts,
        warnings,
        missingDependencies,
        importOrder,
      });

      addLog("success", `Validation complete. ${blockedCount} blocked, ${conflicts.length} conflicts.`);
      
      if (blockedCount > 0) {
        addLog("warning", `${blockedCount} component(s) are blocked due to missing dependencies`);
      }
      
      setStep("validate");
    } catch (error) {
      addLog("error", `Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      toast.error("Validation failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsValidating(false);
    }
  }, [sourceEnv, targetEnv, selectedComponentsData, selectedComponents, agents, tools, toolkits, connections, addLog, TYPE_PRIORITY]);

  // Execute the transfer using CLI-based export/import (matching repository import flow)
  const executeTransfer = useCallback(async () => {
    if (!sourceEnv || !targetEnv) return;

    // Get components to transfer (excluding skipped ones and blocked ones)
    const componentsToTransfer = selectedComponentsData
      .filter(c => conflictActions[c.name] !== 'skip')
      .filter(c => {
        // Also exclude blocked components from importOrder
        const orderItem = validationResult?.importOrder?.find(o => o.component.id === c.id);
        return !orderItem || orderItem.status !== 'blocked';
      })
      // Sort by TYPE_PRIORITY: connections(1) → tools(2) → toolkits(3) → agents(4)
      .sort((a, b) => TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type]);

    if (componentsToTransfer.length === 0) {
      toast.warning("No components to transfer", {
        description: "All components are set to skip",
      });
      return;
    }

    cancelledRef.current = false;
    setIsTransferring(true);
    setStep("transfer");
    setTransferResults([]);
    setTransferProgress({
      current: 0,
      total: componentsToTransfer.length,
      currentComponent: "",
      status: "exporting",
    });

    addLog("info", `Starting CLI-based transfer of ${componentsToTransfer.length} components`);
    addLog("info", `Import order: ${componentsToTransfer.map(c => `${c.type}:${c.name}`).join(' → ')}`);

    const results: TransferResult[] = [];
    const startTime = new Date();

    // Build transfer headers (both source and target info needed by CLI route)
    const transferHeaders: Record<string, string> = {
      "Content-Type": "application/json",
      // Source environment
      "x-source-endpoint": sourceEnv.url,
      "x-source-deployment": sourceEnv.type || "local",
      // Target environment
      "x-orchestrate-endpoint": targetEnv.url,
      "x-orchestrate-deployment": targetEnv.type || "local",
    };
    if (sourceEnv.apiKey) {
      transferHeaders["x-source-apikey"] = sourceEnv.apiKey;
    }
    if (targetEnv.apiKey) {
      transferHeaders["x-orchestrate-apikey"] = targetEnv.apiKey;
    }

    for (let i = 0; i < componentsToTransfer.length; i++) {
      // Check if cancelled
      if (cancelledRef.current) {
        addLog("warning", "Transfer cancelled by user");
        setTransferProgress(prev => prev ? { ...prev, status: "cancelled" } : null);
        break;
      }

      const component = componentsToTransfer[i];
      const compStartTime = Date.now();
      
      setTransferProgress({
        current: i,
        total: componentsToTransfer.length,
        currentComponent: component.displayName || component.name,
        status: "exporting",
      });

      addLog("info", `[${i + 1}/${componentsToTransfer.length}] Transferring ${component.type}: "${component.name}" via CLI...`, component.name);

      try {
        // Use the new CLI transfer route which handles:
        // 1. Activate source CLI env → export (ZIP with source files for agents/tools)
        // 2. Activate target CLI env → import (with requirements.txt, app_id, connection auto-configure)
        const response = await fetch("/api/orchestrate/transfer/cli", {
          method: "POST",
          headers: transferHeaders,
          body: JSON.stringify({
            componentType: component.type === 'flow' ? 'flow' : component.type,
            componentName: component.name,
            componentId: component.id,
            agentKind: component.type === 'agent' ? (component.kind || 'native') : undefined,
            toolKind: (component.type === 'tool' || component.type === 'flow') ? (component.kind || 'python') : undefined,
            conflictAction: conflictActions[component.name] || undefined,
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.error || `Transfer failed: ${response.statusText}`);
        }

        const duration = Date.now() - compStartTime;
        
        if (data.warning) {
          addLog("warning", `${data.warning} (${duration}ms)`, component.name);
        } else {
          addLog("success", `Transferred successfully via CLI (${duration}ms)`, component.name);
        }

        results.push({
          componentName: component.name,
          componentType: component.type,
          success: true,
          duration,
        });
      } catch (error) {
        const duration = Date.now() - compStartTime;
        const errorMsg = error instanceof Error ? error.message : "Unknown error";
        addLog("error", errorMsg, component.name);

        results.push({
          componentName: component.name,
          componentType: component.type,
          success: false,
          error: errorMsg,
          duration,
        });
      }

      // Update results progressively
      setTransferResults([...results]);
    }

    // Add skipped components to results
    const skippedComponents = selectedComponentsData.filter(
      c => conflictActions[c.name] === 'skip'
    );
    for (const component of skippedComponents) {
      results.push({
        componentName: component.name,
        componentType: component.type,
        success: true,
        error: "Skipped by user",
      });
      addLog("info", `Skipped (already exists)`, component.name);
    }

    const endTime = new Date();
    const finalStatus = cancelledRef.current ? "cancelled" : "complete";

    setTransferProgress({
      current: componentsToTransfer.length,
      total: componentsToTransfer.length,
      currentComponent: "",
      status: finalStatus,
    });

    setIsTransferring(false);

    // Calculate stats
    const successful = results.filter((r) => r.success && !r.error?.includes("Skipped")).length;
    const failed = results.filter((r) => !r.success).length;
    const skipped = results.filter((r) => r.error?.includes("Skipped")).length;

    // Add final completion log BEFORE creating session
    addLog("info", `Transfer complete: ${successful} succeeded, ${failed} failed, ${skipped} skipped`);

    // Create session for history - use logsRef.current for complete log history
    const session: TransferSession = {
      id: `transfer-${Date.now()}`,
      startTime,
      endTime,
      sourceEnv: sourceEnv.name,
      targetEnv: targetEnv.name,
      components: selectedComponentsData.length,
      successful,
      failed,
      skipped,
      status: cancelledRef.current ? "cancelled" : failed === 0 ? "completed" : "failed",
      logs: logsRef.current, // Use ref for complete log history
      results,
    };

    // Log to Activity system
    const duration = endTime.getTime() - startTime.getTime();
    const activityStatus = cancelledRef.current ? "error" : failed === 0 ? "success" : failed === results.length ? "error" : "success";
    
    // Log the overall transfer activity
    addActivity({
      type: "transfer",
      componentType: "agent", // Using agent as primary type for transfers
      componentName: `${sourceEnv.name} → ${targetEnv.name}`,
      status: activityStatus,
      message: `Transferred ${successful} component(s)${failed > 0 ? `, ${failed} failed` : ''}${skipped > 0 ? `, ${skipped} skipped` : ''}`,
      error: failed > 0 ? `${failed} component(s) failed to transfer` : undefined,
      environment: targetEnv.name,
      duration,
      details: {
        sourceEnv: sourceEnv.name,
        targetEnv: targetEnv.name,
        total: selectedComponentsData.length,
        successful,
        failed,
        skipped,
        components: results.map(r => ({ name: r.componentName, type: r.componentType, success: r.success })),
      },
    });

    // Log individual component transfers to Activity
    for (const result of results) {
      if (result.error?.includes("Skipped")) continue; // Don't log skipped items
      
      addActivity({
        type: "transfer",
        componentType: result.componentType as "agent" | "tool" | "flow" | "toolkit" | "connection",
        componentName: result.componentName,
        status: result.success ? "success" : "error",
        message: result.success 
          ? `Transferred to ${targetEnv.name}` 
          : `Failed to transfer to ${targetEnv.name}`,
        error: result.error,
        environment: targetEnv.name,
        duration: result.duration,
        details: {
          sourceEnv: sourceEnv.name,
          targetEnv: targetEnv.name,
        },
      });
    }

    if (!cancelledRef.current) {
      setStep("complete");
      onComplete(session);
    }

    // Show summary toast
    if (failed === 0) {
      toast.success("Transfer complete", {
        description: `Successfully transferred ${successful} component(s)`,
      });
    } else if (successful === 0) {
      toast.error("Transfer failed", {
        description: `All ${failed} component(s) failed to transfer`,
      });
    } else {
      toast.warning("Transfer partially complete", {
        description: `${successful} succeeded, ${failed} failed`,
      });
    }
  }, [sourceEnv, targetEnv, selectedComponentsData, conflictActions, validationResult, TYPE_PRIORITY, addLog, onComplete, addActivity]);

  // Cancel transfer
  const cancelTransfer = useCallback(() => {
    cancelledRef.current = true;
    addLog("warning", "Cancelling transfer...");
    setShowCancelDialog(false);
  }, [addLog]);

  // Handle dialog close attempt
  const handleCloseAttempt = useCallback(() => {
    if (isTransferring) {
      setShowCancelDialog(true);
    } else {
      onOpenChange(false);
    }
  }, [isTransferring, onOpenChange]);

  // Refresh source data
  const refreshData = useCallback(() => {
    refetchAgents();
    refetchTools();
    refetchToolkits();
    refetchConnections();
    toast.success("Data refreshed");
  }, [refetchAgents, refetchTools, refetchToolkits, refetchConnections]);

  // Can proceed to next step?
  const canProceed = useMemo(() => {
    switch (step) {
      case "target":
        return !!targetEnvName;
      case "select":
        return selectedComponents.size > 0;
      case "validate":
        return validationResult?.canTransfer;
      case "review":
        return true;
      default:
        return false;
    }
  }, [step, targetEnvName, selectedComponents.size, validationResult]);

  // Go to next step
  const nextStep = useCallback(() => {
    switch (step) {
      case "target":
        setStep("select");
        break;
      case "select":
        handleValidate();
        break;
      case "validate":
        setStep("review");
        break;
      case "review":
        executeTransfer();
        break;
    }
  }, [step, handleValidate, executeTransfer]);

  // Go to previous step
  const prevStep = useCallback(() => {
    switch (step) {
      case "select":
        setStep("target");
        break;
      case "validate":
        setStep("select");
        break;
      case "review":
        setStep("validate");
        break;
    }
  }, [step]);

  // Render step content
  const renderStepContent = () => {
    switch (step) {
      case "target":
        return (
          <div className="space-y-6">
            <div className="text-center">
              <h3 className="font-semibold mb-1">Select Target Environment</h3>
              <p className="text-sm text-muted-foreground">
                Choose where to transfer components
              </p>
            </div>

            <div className="flex items-center justify-center gap-4">
              {/* Source Card */}
              <div className="flex-1 max-w-[200px]">
                <EnvironmentCard label="Source" environment={sourceEnv} isSource />
              </div>
              
              {/* Arrow */}
              <div className="flex-shrink-0">
                <ArrowRight className="h-5 w-5 text-muted-foreground" />
              </div>
              
              {/* Target Card */}
              <div className="flex-1 max-w-[200px]">
                <div className="p-3 rounded-lg border min-h-[86px] bg-green-500/5 border-green-500/20">
                  <div className="flex items-center gap-2 mb-1">
                    <Globe className="h-3.5 w-3.5 text-green-500" />
                    <span className="text-xs font-medium text-muted-foreground uppercase">Target</span>
                  </div>
                  <Select value={targetEnvName} onValueChange={setTargetEnvName}>
                    <SelectTrigger className="h-5 border-0 bg-transparent p-0 font-medium text-sm shadow-none focus:ring-0 [&>span]:truncate">
                      <SelectValue placeholder="Select target..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableTargets.length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground text-center">
                          No targets available
                        </div>
                      ) : (
                        availableTargets.map((env) => (
                          <SelectItem key={env.name} value={env.name}>
                            <div className="flex items-center gap-2">
                              {env.type === "local" ? <Server className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                              <span>{env.name}</span>
                            </div>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                  {targetEnv ? (
                    <p className="text-xs text-muted-foreground truncate" title={targetEnv.url}>
                      {targetEnv.url}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">Not selected</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        );

      case "select":
        return (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Select Components</h3>
                <p className="text-xs text-muted-foreground">
                  Choose components to transfer
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {selectedComponents.size} selected
                </Badge>
                <Button variant="outline" size="sm" className="h-7" onClick={refreshData} disabled={isLoading}>
                  <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
                </Button>
              </div>
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Search..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>

            <ScrollArea className="h-[280px] pr-2">
              {isLoading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-2">
                  {(Object.keys(componentTypes) as ComponentType[]).map((type) => {
                    const config = componentTypes[type];
                    const Icon = config.icon;
                    const typeComps = groupedComponents[type];
                    const isExpanded = expandedTypes.has(type);
                    const selectedInType = typeComps.filter((c) => selectedComponents.has(c.id)).length;
                    const allSelected = typeComps.length > 0 && selectedInType === typeComps.length;

                    if (typeComps.length === 0) return null;

                    return (
                      <div key={type} className={`rounded-lg border ${config.borderColor} overflow-hidden`}>
                        <div
                          role="button"
                          tabIndex={0}
                          className={`flex items-center justify-between p-2 ${config.bgColor} cursor-pointer`}
                          onClick={() => toggleTypeExpansion(type)}
                          onKeyDown={(e) => e.key === 'Enter' && toggleTypeExpansion(type)}
                        >
                          <div className="flex items-center gap-2">
                            {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                            <Icon className={`h-3.5 w-3.5 ${config.color}`} />
                            <span className="text-sm font-medium">{config.label}</span>
                            <Badge variant="secondary" className="text-xs h-5">{typeComps.length}</Badge>
                          </div>
                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <span className="text-xs text-muted-foreground">{selectedInType}/{typeComps.length}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 px-1.5 text-xs"
                              onClick={() => allSelected ? deselectAllOfType(type) : selectAllOfType(type)}
                            >
                              {allSelected ? "None" : "All"}
                            </Button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="divide-y">
                            {typeComps.map((component) => (
                              <label
                                key={component.id}
                                className="flex items-center gap-2 p-2 hover:bg-muted/50 cursor-pointer"
                              >
                                <Checkbox
                                  checked={selectedComponents.has(component.id)}
                                  onCheckedChange={() => toggleComponent(component.id)}
                                  className="h-3.5 w-3.5"
                                />
                                <span className="text-sm truncate flex-1">
                                  {component.displayName || component.name}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </div>
        );

      case "validate":
        return (
          <div className="space-y-3">
            <div className="text-center">
              <h3 className="font-semibold mb-1">Validation Results</h3>
              <p className="text-xs text-muted-foreground">Resolve conflicts and dependencies</p>
            </div>

            {validationResult && (
              <>
                {/* Overall status */}
                {validationResult.missingDependencies.length === 0 && validationResult.conflicts.length === 0 ? (
                  <Alert className="bg-green-500/5 border-green-500/20 py-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <AlertDescription className="text-sm">
                      All {selectedComponentsData.length} components ready to transfer
                    </AlertDescription>
                  </Alert>
                ) : validationResult.missingDependencies.length > 0 ? (
                  <Alert className="bg-red-500/5 border-red-500/20 py-2">
                    <XCircle className="h-4 w-4 text-red-500" />
                    <AlertDescription className="text-sm flex items-center justify-between">
                      <span>{validationResult.missingDependencies.length} missing dependency(ies)</span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-6 text-xs px-2 ml-2 border-blue-500/30 text-blue-500 hover:bg-blue-500/10"
                        onClick={() => {
                          const missingDeps = validationResult.missingDependencies;
                          const newSelected = new Set(selectedComponents);
                          let addedCount = 0;
                          for (const dep of missingDeps) {
                            const match = allComponents.find(
                              c => c.name === dep.dependencyName && c.type === dep.dependencyType
                            );
                            if (match && !newSelected.has(match.id)) {
                              newSelected.add(match.id);
                              addedCount++;
                            }
                          }
                          if (addedCount > 0) {
                            setSelectedComponents(newSelected);
                            setValidationResult(null);
                            toast.success(`Added ${addedCount} missing component(s)`, {
                              description: "Click Re-validate to check dependencies again",
                            });
                          } else {
                            toast.warning("Components not found in source", {
                              description: "The missing dependencies may not be available in the source environment",
                            });
                          }
                        }}
                      >
                        <Plus className="h-3 w-3 mr-1" />
                        Add All
                      </Button>
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Alert className="bg-amber-500/5 border-amber-500/20 py-2">
                    <TriangleAlert className="h-4 w-4 text-amber-500" />
                    <AlertDescription className="text-sm">
                      {validationResult.conflicts.length} conflicts found
                    </AlertDescription>
                  </Alert>
                )}

                <ScrollArea className="h-[220px] pr-2">
                  <div className="space-y-3">
                    {/* Missing Dependencies section */}
                    {validationResult.missingDependencies.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <XCircle className="h-3.5 w-3.5 text-red-500" />
                          <span className="text-xs font-medium text-red-500">Blocked — Missing Dependencies</span>
                        </div>
                        <div className="space-y-1">
                          {validationResult.missingDependencies.map((dep, index) => {
                            const config = componentTypes[dep.componentType as ComponentType];
                            const Icon = config?.icon || Package;
                            const depConfig = componentTypes[dep.dependencyType as ComponentType];
                            const DepIcon = depConfig?.icon || Package;
                            return (
                              <div key={index} className="p-2 rounded-lg bg-red-500/5 border border-red-500/10 text-xs">
                                <div className="flex items-center gap-1.5">
                                  <Icon className={`h-3 w-3 ${config?.color || ''} shrink-0`} />
                                  <span className="font-medium">{dep.componentName}</span>
                                  <ArrowRight className="h-3 w-3 text-muted-foreground" />
                                  <DepIcon className={`h-3 w-3 ${depConfig?.color || ''} shrink-0`} />
                                  <span className="text-red-500">{dep.dependencyName}</span>
                                  <Badge variant="outline" className="text-[10px] h-4">{dep.dependencyType}</Badge>
                                  {(() => {
                                    const match = allComponents.find(
                                      c => c.name === dep.dependencyName && c.type === dep.dependencyType
                                    );
                                    const isAlreadyAdded = match && selectedComponents.has(match.id);
                                    return match ? (
                                      <Button
                                        size="sm"
                                        variant={isAlreadyAdded ? "secondary" : "outline"}
                                        className={`h-5 text-[10px] px-1.5 ml-auto shrink-0 ${
                                          isAlreadyAdded
                                            ? 'text-green-500 border-green-500/30'
                                            : 'text-blue-500 border-blue-500/30 hover:bg-blue-500/10'
                                        }`}
                                        disabled={isAlreadyAdded}
                                        onClick={() => {
                                          setSelectedComponents(prev => {
                                            const next = new Set(prev);
                                            next.add(match.id);
                                            return next;
                                          });
                                          setValidationResult(null);
                                          toast.success(`Added "${dep.dependencyName}" to transfer`);
                                        }}
                                      >
                                        {isAlreadyAdded ? (
                                          <><Check className="h-3 w-3 mr-0.5" />Added</>
                                        ) : (
                                          <><Plus className="h-3 w-3 mr-0.5" />Add</>
                                        )}
                                      </Button>
                                    ) : (
                                      <span className="text-[10px] text-muted-foreground ml-auto">Not in source</span>
                                    );
                                  })()}
                                </div>
                                <p className="text-muted-foreground mt-1 ml-4">{dep.suggestion}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Conflicts section */}
                    {validationResult.conflicts.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <TriangleAlert className="h-3.5 w-3.5 text-amber-500" />
                          <span className="text-xs font-medium text-amber-500">Conflicts — Already Exist in Target</span>
                        </div>
                        <div className="space-y-1">
                          {validationResult.conflicts.map((conflict, index) => {
                            const config = componentTypes[conflict.componentType as ComponentType];
                            const Icon = config?.icon || Package;
                            const action = conflictActions[conflict.componentName];
                            return (
                              <div
                                key={`${conflict.componentType}-${conflict.componentName}-${index}`}
                                className="flex items-center gap-2 p-2 rounded-lg bg-amber-500/5 border border-amber-500/10"
                              >
                                <Icon className={`h-3.5 w-3.5 ${config?.color || 'text-muted-foreground'} shrink-0`} />
                                <span className="text-sm flex-1 truncate">{conflict.componentName}</span>
                                <div className="flex gap-1 shrink-0">
                                  <Button
                                    size="sm"
                                    variant={action === 'replace' ? 'default' : 'outline'}
                                    className="h-6 text-xs px-2"
                                    onClick={() => setConflictActions(prev => ({ ...prev, [conflict.componentName]: 'replace' }))}
                                  >
                                    Replace
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant={action === 'skip' ? 'secondary' : 'outline'}
                                    className="h-6 text-xs px-2"
                                    onClick={() => setConflictActions(prev => ({ ...prev, [conflict.componentName]: 'skip' }))}
                                  >
                                    Skip
                                  </Button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Import order preview */}
                    {validationResult.importOrder.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <FileText className="h-3.5 w-3.5 text-blue-500" />
                          <span className="text-xs font-medium text-blue-500">Import Order</span>
                          <span className="text-[10px] text-muted-foreground">(connections → tools → toolkits → agents)</span>
                        </div>
                        <div className="space-y-0.5">
                          {validationResult.importOrder
                            .filter(item => item.status !== 'blocked' && conflictActions[item.component.name] !== 'skip')
                            .map((item, index) => {
                              const config = componentTypes[item.component.type];
                              const Icon = config?.icon || Package;
                              return (
                                <div key={item.component.id} className="flex items-center gap-2 p-1.5 rounded text-xs">
                                  <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium shrink-0">
                                    {index + 1}
                                  </span>
                                  <Icon className={`h-3 w-3 ${config?.color || ''} shrink-0`} />
                                  <span className="truncate">{item.component.displayName || item.component.name}</span>
                                  {item.dependsOn.length > 0 && (
                                    <span className="text-[10px] text-muted-foreground ml-auto shrink-0">
                                      depends on: {item.dependsOn.join(', ')}
                                    </span>
                                  )}
                                </div>
                              );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>

                <div className="grid grid-cols-4 gap-2 text-xs p-2 bg-muted/50 rounded-lg">
                  <div>Total: <span className="font-medium">{selectedComponentsData.length}</span></div>
                  <div>Ready: <span className="font-medium text-green-500">
                    {validationResult.importOrder.filter(i => i.status === 'ready' && conflictActions[i.component.name] !== 'skip').length}
                  </span></div>
                  <div>Blocked: <span className="font-medium text-red-500">
                    {validationResult.importOrder.filter(i => i.status === 'blocked').length}
                  </span></div>
                  <div>Skip: <span className="font-medium text-muted-foreground">
                    {Object.values(conflictActions).filter(a => a === 'skip').length}
                  </span></div>
                </div>
              </>
            )}
          </div>
        );

      case "review":
        // Order types by import priority: connections → tools → toolkits → agents
        const orderedTypes: ComponentType[] = ["connection", "tool", "toolkit", "agent"];
        
        return (
          <div className="space-y-3">
            <div className="text-center">
              <h3 className="font-semibold mb-1">Review Transfer</h3>
              <p className="text-xs text-muted-foreground">Components will be imported in dependency order</p>
            </div>

            <div className="grid grid-cols-3 gap-3 items-center">
              <EnvironmentCard label="Source" environment={sourceEnv} isSource />
              <div className="flex justify-center">
                <ArrowRight className="h-5 w-5 text-muted-foreground" />
              </div>
              <EnvironmentCard label="Target" environment={targetEnv} />
            </div>

            <ScrollArea className="h-[180px] pr-2">
              <div className="space-y-2">
                {orderedTypes.map((type, groupIndex) => {
                  const config = componentTypes[type];
                  const Icon = config.icon;
                  const comps = selectedComponentsData.filter(c => c.type === type && conflictActions[c.name] !== 'skip');

                  if (comps.length === 0) return null;

                  return (
                    <div key={type} className={`p-2 rounded-lg ${config.bgColor} ${config.borderColor} border`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium shrink-0">
                          {groupIndex + 1}
                        </span>
                        <Icon className={`h-3.5 w-3.5 ${config.color}`} />
                        <span className="text-sm font-medium">{config.label}</span>
                        <Badge variant="secondary" className="ml-auto text-xs h-5">{comps.length}</Badge>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {comps.map((c) => (
                          <Badge key={c.id} variant="outline" className="text-xs">
                            {c.displayName || c.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>

            <TransferLogView logs={transferLogs} />
          </div>
        );

      case "transfer":
        return (
          <div className="space-y-4">
            <div className="text-center">
              <h3 className="font-semibold mb-1">
                {transferProgress?.status === "cancelled" ? "Transfer Cancelled" : "Transferring..."}
              </h3>
              <p className="text-xs text-muted-foreground">
                {transferProgress?.currentComponent || "Processing..."}
              </p>
            </div>

            {transferProgress && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span>{transferProgress.status === "exporting" ? "Exporting" : "Importing"}</span>
                  <span className="text-muted-foreground">
                    {transferProgress.current} / {transferProgress.total}
                  </span>
                </div>
                <Progress value={(transferProgress.current / transferProgress.total) * 100} className="h-1.5" />
              </div>
            )}

            <ScrollArea className="h-[180px] pr-2">
              <div className="space-y-1">
                {transferResults.map((result, index) => {
                  const config = componentTypes[result.componentType as ComponentType];
                  const Icon = config?.icon || Package;
                  
                  return (
                    <div key={index} className={`flex items-center gap-2 p-1.5 rounded ${result.success ? "bg-green-500/5" : "bg-red-500/5"}`}>
                      {result.success ? (
                        <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />
                      )}
                      <Icon className={`h-3.5 w-3.5 ${config?.color || 'text-muted-foreground'} shrink-0`} />
                      <span className="text-sm flex-1 truncate">{result.componentName}</span>
                      {result.duration && <span className="text-xs text-muted-foreground">{result.duration}ms</span>}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>

            {isTransferring && (
              <Button variant="destructive" size="sm" className="w-full" onClick={() => setShowCancelDialog(true)}>
                <X className="h-3.5 w-3.5 mr-1" />
                Cancel Transfer
              </Button>
            )}
          </div>
        );

      case "complete":
        const successful = transferResults.filter((r) => r.success && !r.error?.includes("Skipped")).length;
        const failed = transferResults.filter((r) => !r.success).length;

        return (
          <div className="space-y-4">
            <div className="text-center">
              {failed === 0 ? (
                <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-2" />
              ) : successful === 0 ? (
                <XCircle className="h-12 w-12 text-red-500 mx-auto mb-2" />
              ) : (
                <AlertCircle className="h-12 w-12 text-yellow-500 mx-auto mb-2" />
              )}
              <h3 className="font-semibold">
                {failed === 0 ? "Transfer Complete!" : successful === 0 ? "Transfer Failed" : "Partial Success"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {successful} succeeded, {failed} failed
              </p>
            </div>

            <ScrollArea className="h-[200px] pr-2">
              <div className="space-y-1">
                {transferResults.map((result, index) => {
                  const config = componentTypes[result.componentType as ComponentType];
                  const Icon = config?.icon || Package;
                  
                  return (
                    <div key={index} className={`flex items-center gap-2 p-1.5 rounded ${result.success ? "bg-green-500/5" : "bg-red-500/5"}`}>
                      {result.success ? (
                        <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />
                      )}
                      <Icon className={`h-3.5 w-3.5 ${config?.color || 'text-muted-foreground'} shrink-0`} />
                      <span className="text-sm flex-1 truncate">{result.componentName}</span>
                      {result.error && !result.error.includes("Skipped") && (
                        <span className="text-xs text-red-500 truncate max-w-[150px]">{result.error}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>
        );

      default:
        return null;
    }
  };

  if (!sourceEnv?.isConnected) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Environment Transfer</DialogTitle>
          </DialogHeader>
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>No Environment Connected</AlertTitle>
            <AlertDescription>
              Please connect to an environment first.
            </AlertDescription>
          </Alert>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <>
      <Dialog open={open} onOpenChange={handleCloseAttempt}>
        <DialogContent className="sm:max-w-[750px] max-h-[85vh] overflow-y-auto" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4" />
              Transfer Components
            </DialogTitle>
            <DialogDescription>
              Transfer from {sourceEnv.name} to another environment
            </DialogDescription>
          </DialogHeader>

          <StepIndicator steps={wizardSteps} currentStep={step} />

          <div className="min-h-[350px]">
            {renderStepContent()}
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            {step === "complete" ? (
              <>
                <div />
                <Button onClick={() => onOpenChange(false)}>
                  Done
                </Button>
              </>
            ) : step === "transfer" ? (
              <>
                <div />
                <Button disabled>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Transferring...
                </Button>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={prevStep} disabled={step === "target"}>
                  Back
                </Button>
                <div className="flex gap-2">
                  {step === "validate" && !validationResult && (
                    <Button onClick={handleValidate} disabled={isValidating} variant="secondary">
                      {isValidating ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Validating...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Re-validate
                        </>
                      )}
                    </Button>
                  )}
                  <Button onClick={nextStep} disabled={!canProceed || isValidating}>
                    {isValidating ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Validating...
                      </>
                    ) : step === "review" ? (
                      <>
                        <Play className="h-4 w-4 mr-2" />
                        Start Transfer
                      </>
                    ) : step === "select" ? (
                      "Validate"
                    ) : (
                      "Continue"
                    )}
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Transfer Dialog */}
      <AlertDialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Transfer?</AlertDialogTitle>
            <AlertDialogDescription>
              Components already transferred will remain in the target environment.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continue</AlertDialogCancel>
            <AlertDialogAction onClick={cancelTransfer} className="bg-destructive text-destructive-foreground">
              Cancel Transfer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

// Enhanced Transfer History Item with more details
function EnhancedTransferHistoryItem({ 
  session, 
  isSelected,
  onViewDetails,
  onDelete,
  onRepeat,
}: { 
  session: TransferSession;
  isSelected: boolean;
  onViewDetails: () => void;
  onDelete: () => void;
  onRepeat: () => void;
}) {
  const statusConfig = {
    running: { color: "bg-blue-500", textColor: "text-blue-500", label: "Running", icon: Loader2 },
    completed: { color: "bg-green-500", textColor: "text-green-500", label: "Completed", icon: CheckCircle },
    failed: { color: "bg-red-500", textColor: "text-red-500", label: "Failed", icon: XCircle },
    cancelled: { color: "bg-yellow-500", textColor: "text-yellow-500", label: "Cancelled", icon: TriangleAlert },
  };

  const config = statusConfig[session.status];
  const StatusIcon = config.icon;

  const duration = session.endTime 
    ? Math.round((session.endTime.getTime() - session.startTime.getTime()) / 1000)
    : null;

  // Group results by type
  const componentsByType = useMemo(() => {
    const grouped: Record<string, { total: number; success: number; failed: number }> = {};
    session.results.forEach(r => {
      if (!grouped[r.componentType]) {
        grouped[r.componentType] = { total: 0, success: 0, failed: 0 };
      }
      grouped[r.componentType].total++;
      if (r.success && !r.error?.includes("Skipped")) {
        grouped[r.componentType].success++;
      } else if (!r.success) {
        grouped[r.componentType].failed++;
      }
    });
    return grouped;
  }, [session.results]);

  const successRate = session.components > 0 
    ? Math.round((session.successful / session.components) * 100) 
    : 0;

  return (
    <div 
      className={`p-4 rounded-xl border transition-all cursor-pointer ${
        isSelected 
          ? "border-primary bg-primary/5 shadow-md" 
          : "hover:bg-muted/50 hover:border-muted-foreground/20"
      }`}
      onClick={onViewDetails}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onViewDetails()}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full ${config.color}/10 flex items-center justify-center`}>
            <StatusIcon className={`h-5 w-5 ${config.textColor} ${session.status === 'running' ? 'animate-spin' : ''}`} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold">{session.sourceEnv}</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
              <span className="font-semibold">{session.targetEnv}</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
              <span className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {session.startTime.toLocaleDateString()}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {session.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              {duration && (
                <span className="flex items-center gap-1">
                  <Play className="h-3 w-3" />
                  {duration < 60 ? `${duration}s` : `${Math.floor(duration / 60)}m ${duration % 60}s`}
                </span>
              )}
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onRepeat} title="Repeat transfer">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={onDelete} title="Delete">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Component Type Breakdown */}
      <div className="flex flex-wrap gap-2 mb-3">
        {Object.entries(componentsByType).map(([type, stats]) => {
          const typeConfig = componentTypes[type as ComponentType];
          if (!typeConfig) return null;
          const Icon = typeConfig.icon;
          return (
            <div 
              key={type} 
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md ${typeConfig.bgColor} ${typeConfig.borderColor} border text-xs`}
            >
              <Icon className={`h-3 w-3 ${typeConfig.color}`} />
              <span className="font-medium">{stats.success}</span>
              <span className="text-muted-foreground">/ {stats.total}</span>
              <span className="text-muted-foreground">{typeConfig.label}</span>
            </div>
          );
        })}
      </div>

      {/* Progress Bar & Stats */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">
            {session.successful} of {session.components} components transferred
          </span>
          <span className={`font-medium ${config.textColor}`}>
            {successRate}% success
          </span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div 
            className={`h-full ${session.status === 'failed' ? 'bg-red-500' : 'bg-green-500'} transition-all`}
            style={{ width: `${successRate}%` }}
          />
        </div>
      </div>
    </div>
  );
}

// Component breakdown card for details panel
function ComponentBreakdownCard({ results }: { results: TransferResult[] }) {
  const grouped = useMemo(() => {
    const groups: Record<string, TransferResult[]> = {};
    results.forEach(r => {
      if (!groups[r.componentType]) {
        groups[r.componentType] = [];
      }
      groups[r.componentType].push(r);
    });
    return groups;
  }, [results]);

  return (
    <div className="space-y-3">
      {Object.entries(grouped).map(([type, items]) => {
        const typeConfig = componentTypes[type as ComponentType];
        if (!typeConfig) return null;
        const Icon = typeConfig.icon;
        const successCount = items.filter(i => i.success && !i.error?.includes("Skipped")).length;
        const failedCount = items.filter(i => !i.success).length;
        const skippedCount = items.filter(i => i.error?.includes("Skipped")).length;

        return (
          <div key={type} className={`rounded-lg border ${typeConfig.borderColor} overflow-hidden`}>
            <div className={`flex items-center justify-between p-2 ${typeConfig.bgColor}`}>
              <div className="flex items-center gap-2">
                <Icon className={`h-4 w-4 ${typeConfig.color}`} />
                <span className="font-medium text-sm">{typeConfig.label}</span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                {successCount > 0 && <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">{successCount} ✓</Badge>}
                {failedCount > 0 && <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20">{failedCount} ✗</Badge>}
                {skippedCount > 0 && <Badge variant="outline" className="bg-muted">{skippedCount} skipped</Badge>}
              </div>
            </div>
            <div className="divide-y divide-border">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 px-3 py-2 text-sm">
                  {item.success ? (
                    item.error?.includes("Skipped") ? (
                      <div className="w-4 h-4 rounded-full bg-muted flex items-center justify-center">
                        <span className="text-[10px]">—</span>
                      </div>
                    ) : (
                      <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                    )
                  ) : (
                    <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                  )}
                  <span className="flex-1 truncate">{item.componentName}</span>
                  {item.duration && !item.error?.includes("Skipped") && (
                    <span className="text-xs text-muted-foreground">{item.duration}ms</span>
                  )}
                  {item.error && !item.error.includes("Skipped") && (
                    <span className="text-xs text-red-500 truncate max-w-[120px]" title={item.error}>
                      {item.error}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Mini bar chart for stats visualization
function MiniBarChart({ data, maxValue }: { data: { label: string; value: number; color: string }[]; maxValue: number }) {
  return (
    <div className="space-y-2">
      {data.map((item, idx) => (
        <div key={idx} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-medium">{item.value}</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div 
              className={`h-full ${item.color} transition-all duration-500`}
              style={{ width: `${maxValue > 0 ? (item.value / maxValue) * 100 : 0}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// Main Transfer Dashboard Page
export default function TransferPage() {
  const [showWizard, setShowWizard] = useState(false);
  const [transferHistory, setTransferHistory] = useState<TransferSession[]>(() => loadTransferHistory());
  const [selectedSession, setSelectedSession] = useState<TransferSession | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [detailsTab, setDetailsTab] = useState<"overview" | "components" | "logs">("overview");
  
  // Environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const sourceEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  // Handle transfer complete
  const handleTransferComplete = useCallback((session: TransferSession) => {
    setTransferHistory(prev => {
      const updated = [...prev, session];
      saveTransferHistory(updated);
      return updated;
    });
    setSelectedSession(session);
  }, []);

  // Delete a session
  const handleDeleteSession = useCallback((sessionId: string) => {
    setTransferHistory(prev => {
      const updated = prev.filter(s => s.id !== sessionId);
      saveTransferHistory(updated);
      return updated;
    });
    if (selectedSession?.id === sessionId) {
      setSelectedSession(null);
    }
  }, [selectedSession]);

  // Clear all history
  const handleClearHistory = useCallback(() => {
    setTransferHistory([]);
    saveTransferHistory([]);
    setSelectedSession(null);
  }, []);

  // Filter history
  const filteredHistory = useMemo(() => {
    let filtered = transferHistory;
    
    if (filterStatus !== "all") {
      filtered = filtered.filter(s => s.status === filterStatus);
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(s => 
        s.sourceEnv.toLowerCase().includes(query) ||
        s.targetEnv.toLowerCase().includes(query) ||
        s.results.some(r => r.componentName.toLowerCase().includes(query))
      );
    }
    
    return filtered;
  }, [transferHistory, filterStatus, searchQuery]);

  // Calculate comprehensive stats
  const stats = useMemo(() => {
    const total = transferHistory.length;
    const successful = transferHistory.filter(s => s.status === "completed").length;
    const failed = transferHistory.filter(s => s.status === "failed").length;
    const cancelled = transferHistory.filter(s => s.status === "cancelled").length;
    
    const totalComponents = transferHistory.reduce((acc, s) => acc + s.successful, 0);
    const totalFailed = transferHistory.reduce((acc, s) => acc + s.failed, 0);
    const totalSkipped = transferHistory.reduce((acc, s) => acc + s.skipped, 0);
    
    const successRate = total > 0 ? Math.round((successful / total) * 100) : 0;
    
    // Components by type
    const componentsByType: Record<string, number> = {};
    transferHistory.forEach(s => {
      s.results.forEach(r => {
        if (r.success && !r.error?.includes("Skipped")) {
          componentsByType[r.componentType] = (componentsByType[r.componentType] || 0) + 1;
        }
      });
    });
    
    // Average duration
    const durations = transferHistory
      .filter(s => s.endTime)
      .map(s => s.endTime!.getTime() - s.startTime.getTime());
    const avgDuration = durations.length > 0 
      ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length / 1000) 
      : 0;
    
    // Recent activity (last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const recentTransfers = transferHistory.filter(s => s.startTime > weekAgo).length;
    
    // Most used routes
    const routes: Record<string, number> = {};
    transferHistory.forEach(s => {
      const route = `${s.sourceEnv} → ${s.targetEnv}`;
      routes[route] = (routes[route] || 0) + 1;
    });
    const topRoutes = Object.entries(routes)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    
    return { 
      total, successful, failed, cancelled, 
      totalComponents, totalFailed, totalSkipped, 
      successRate, componentsByType, avgDuration,
      recentTransfers, topRoutes
    };
  }, [transferHistory]);

  if (!sourceEnv?.isConnected) {
    return (
      <div className="p-6">
        <Card className="max-w-2xl mx-auto">
          <CardHeader className="text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
              <ArrowLeftRight className="h-8 w-8 text-muted-foreground" />
            </div>
            <CardTitle>Environment Transfer</CardTitle>
            <CardDescription>
              Transfer components between environments seamlessly
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>No Environment Connected</AlertTitle>
              <AlertDescription>
                Please connect to an environment first to use the transfer feature.
                Go to Environments to configure and connect.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center">
              <ArrowLeftRight className="h-5 w-5 text-white" />
            </div>
            Environment Transfer
          </h1>
          <p className="text-muted-foreground mt-1">
            Transfer agents, tools, toolkits, and connections between environments
          </p>
        </div>
        <Button onClick={() => setShowWizard(true)} size="lg" className="gap-2">
          <Plus className="h-5 w-5" />
          New Transfer
        </Button>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
        <Card className="col-span-2">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-3xl font-bold">{stats.total}</p>
                <p className="text-sm text-muted-foreground">Total Transfers</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-green-500">{stats.successRate}%</p>
                <p className="text-xs text-muted-foreground">Success Rate</p>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Badge variant="outline" className="bg-green-500/10 text-green-500 border-green-500/20">
                {stats.successful} completed
              </Badge>
              <Badge variant="outline" className="bg-red-500/10 text-red-500 border-red-500/20">
                {stats.failed} failed
              </Badge>
              {stats.cancelled > 0 && (
                <Badge variant="outline" className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
                  {stats.cancelled} cancelled
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-purple-500/10">
                <Package className="h-5 w-5 text-purple-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalComponents}</p>
                <p className="text-xs text-muted-foreground">Components</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-blue-500/10">
                <Clock className="h-5 w-5 text-blue-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.avgDuration}s</p>
                <p className="text-xs text-muted-foreground">Avg Duration</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-green-500/10">
                <History className="h-5 w-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.recentTransfers}</p>
                <p className="text-xs text-muted-foreground">This Week</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <p className="text-xs text-muted-foreground mb-2">Component Breakdown</p>
            <div className="flex flex-wrap gap-1">
              {Object.entries(stats.componentsByType).map(([type, count]) => {
                const config = componentTypes[type as ComponentType];
                if (!config) return null;
                const Icon = config.icon;
                return (
                  <div key={type} className={`flex items-center gap-1 px-1.5 py-0.5 rounded ${config.bgColor} text-xs`}>
                    <Icon className={`h-3 w-3 ${config.color}`} />
                    <span>{count}</span>
                  </div>
                );
              })}
              {Object.keys(stats.componentsByType).length === 0 && (
                <span className="text-xs text-muted-foreground">No data</span>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Transfer History */}
        <Card className="lg:col-span-3">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Transfer History</CardTitle>
                <CardDescription>
                  {filteredHistory.length} transfer{filteredHistory.length !== 1 ? 's' : ''} 
                  {filterStatus !== "all" && ` (${filterStatus})`}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {transferHistory.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={handleClearHistory}>
                    <Trash2 className="h-4 w-4 mr-1" />
                    Clear All
                  </Button>
                )}
              </div>
            </div>
            
            {/* Filters */}
            <div className="flex items-center gap-3 mt-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search by environment or component..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            {filteredHistory.length === 0 ? (
              <div className="text-center py-16">
                <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <History className="h-10 w-10 text-muted-foreground" />
                </div>
                <h3 className="font-semibold mb-1">No transfers yet</h3>
                <p className="text-sm text-muted-foreground mb-6 max-w-sm mx-auto">
                  Start transferring components between environments to build your history
                </p>
                <Button onClick={() => setShowWizard(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Start Your First Transfer
                </Button>
              </div>
            ) : (
              <ScrollArea className="h-[500px] pr-4">
                <div className="space-y-4">
                  {[...filteredHistory].reverse().map((session) => (
                    <EnhancedTransferHistoryItem
                      key={session.id}
                      session={session}
                      isSelected={selectedSession?.id === session.id}
                      onViewDetails={() => {
                        setSelectedSession(session);
                        setDetailsTab("overview");
                      }}
                      onDelete={() => handleDeleteSession(session.id)}
                      onRepeat={() => {
                        toast.info("Starting new transfer with same configuration");
                        setShowWizard(true);
                      }}
                    />
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Session Details Panel */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Transfer Details
            </CardTitle>
            {selectedSession && (
              <CardDescription className="flex items-center gap-2">
                <Server className="h-3 w-3" />
                {selectedSession.sourceEnv}
                <ArrowRight className="h-3 w-3" />
                <Globe className="h-3 w-3" />
                {selectedSession.targetEnv}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent>
            {selectedSession ? (
              <div className="space-y-4">
                {/* Tab Navigation */}
                <div className="flex gap-1 p-1 bg-muted rounded-lg">
                  {[
                    { id: "overview" as const, label: "Overview", icon: Info },
                    { id: "components" as const, label: "Components", icon: Package },
                    { id: "logs" as const, label: "Logs", icon: FileText },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setDetailsTab(tab.id)}
                      className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                        detailsTab === tab.id
                          ? "bg-background shadow-sm"
                          : "hover:bg-background/50 text-muted-foreground"
                      }`}
                    >
                      <tab.icon className="h-3.5 w-3.5" />
                      {tab.label}
                    </button>
                  ))}
                </div>

                <ScrollArea className="h-[420px] pr-3">
                  {detailsTab === "overview" && (
                    <div className="space-y-4">
                      {/* Status Badge */}
                      <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <span className="text-sm font-medium">Status</span>
                        <Badge 
                          variant={
                            selectedSession.status === "completed" ? "default" :
                            selectedSession.status === "failed" ? "destructive" : "secondary"
                          }
                          className="text-sm"
                        >
                          {selectedSession.status.charAt(0).toUpperCase() + selectedSession.status.slice(1)}
                        </Badge>
                      </div>

                      {/* Stats Grid */}
                      <div className="grid grid-cols-3 gap-3">
                        <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-center">
                          <CheckCircle className="h-5 w-5 text-green-500 mx-auto mb-1" />
                          <p className="text-xl font-bold text-green-500">{selectedSession.successful}</p>
                          <p className="text-xs text-muted-foreground">Successful</p>
                        </div>
                        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-center">
                          <XCircle className="h-5 w-5 text-red-500 mx-auto mb-1" />
                          <p className="text-xl font-bold text-red-500">{selectedSession.failed}</p>
                          <p className="text-xs text-muted-foreground">Failed</p>
                        </div>
                        <div className="p-3 rounded-lg bg-muted text-center">
                          <div className="h-5 w-5 mx-auto mb-1 flex items-center justify-center text-muted-foreground">—</div>
                          <p className="text-xl font-bold">{selectedSession.skipped}</p>
                          <p className="text-xs text-muted-foreground">Skipped</p>
                        </div>
                      </div>

                      {/* Time Details */}
                      <div className="space-y-2 p-3 rounded-lg bg-muted/50">
                        <h4 className="text-sm font-medium flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          Time Details
                        </h4>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <p className="text-muted-foreground">Started</p>
                            <p className="font-medium">{selectedSession.startTime.toLocaleString()}</p>
                          </div>
                          {selectedSession.endTime && (
                            <>
                              <div>
                                <p className="text-muted-foreground">Ended</p>
                                <p className="font-medium">{selectedSession.endTime.toLocaleString()}</p>
                              </div>
                              <div className="col-span-2">
                                <p className="text-muted-foreground">Duration</p>
                                <p className="font-medium">
                                  {(() => {
                                    const duration = Math.round((selectedSession.endTime.getTime() - selectedSession.startTime.getTime()) / 1000);
                                    if (duration < 60) return `${duration} seconds`;
                                    return `${Math.floor(duration / 60)}m ${duration % 60}s`;
                                  })()}
                                </p>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Component Type Summary */}
                      <div className="space-y-2 p-3 rounded-lg bg-muted/50">
                        <h4 className="text-sm font-medium flex items-center gap-2">
                          <Package className="h-4 w-4" />
                          Components by Type
                        </h4>
                        <MiniBarChart 
                          data={Object.entries(
                            selectedSession.results.reduce((acc, r) => {
                              if (r.success && !r.error?.includes("Skipped")) {
                                acc[r.componentType] = (acc[r.componentType] || 0) + 1;
                              }
                              return acc;
                            }, {} as Record<string, number>)
                          ).map(([type, count]) => ({
                            label: componentTypes[type as ComponentType]?.label || type,
                            value: count,
                            color: type === 'agent' ? 'bg-purple-500' : 
                                   type === 'tool' ? 'bg-blue-500' : 
                                   type === 'toolkit' ? 'bg-green-500' : 'bg-orange-500'
                          }))}
                          maxValue={Math.max(...selectedSession.results.filter(r => r.success).map(() => 1).concat([1]))}
                        />
                      </div>
                    </div>
                  )}

                  {detailsTab === "components" && (
                    <ComponentBreakdownCard results={selectedSession.results} />
                  )}

                  {detailsTab === "logs" && (
                    <TransferLogView logs={selectedSession.logs} />
                  )}
                </ScrollArea>
              </div>
            ) : (
              <div className="text-center py-16">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <FileText className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="font-semibold mb-1">No Transfer Selected</h3>
                <p className="text-sm text-muted-foreground">
                  Select a transfer from the history to view its details
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats Row */}
      {stats.topRoutes.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Frequent Transfer Routes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {stats.topRoutes.map(([route, count], idx) => (
                <div 
                  key={route} 
                  className={`flex items-center gap-3 px-4 py-2 rounded-lg border ${
                    idx === 0 ? 'bg-primary/5 border-primary/20' : 'bg-muted/50'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-medium">
                    <Server className="h-4 w-4 text-muted-foreground" />
                    {route.split(' → ')[0]}
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    {route.split(' → ')[1]}
                  </div>
                  <Badge variant="secondary">{count} transfers</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Transfer Wizard Dialog */}
      <TransferWizardDialog
        open={showWizard}
        onOpenChange={setShowWizard}
        onComplete={handleTransferComplete}
      />
    </div>
  );
}
