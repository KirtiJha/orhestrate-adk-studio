"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import {
  Bot,
  Plus,
  Search,
  MoreHorizontal,
  Trash2,
  Eye,
  RefreshCw,
  Filter,
  Loader2,
  AlertCircle,
  Wrench,
  Users,
  Brain,
  ChevronDown,
  ChevronRight,
  Copy,
  Check,
  Settings2,
  Info,
  Tag,
  Layers,
  FileText,
  Zap,
  Sparkles,
  Upload,
  Rocket,
  CircleOff,
  FileUp,
  BookOpen,
  MessageSquare,
  EyeOff,
  Lock,
  Unlock,
  Globe,
  User,
  Download,
  FileCode,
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
import { Checkbox } from "@/components/ui/checkbox";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useEnvironmentStore, useRepositoryStore } from "@/lib/store";
import { useCachedAgents, useCachedTools, invalidateAgentsCache } from "@/lib/hooks/use-dashboard-data";
import { useActivityLogger } from "@/hooks/use-activity-logger";
import { YamlEditor, CLICommandsCard, agentCommands, CLI_DOCS_URLS, AgentChat, CrossEnvCompare } from "@/components/dashboard";
import { useDebouncedValue } from "@/lib/performance/debounce";
import { TableSkeleton, GridSkeleton } from "@/lib/performance/skeletons";
import { SortableHeader, type SortConfig } from "@/components/ui/sortable-header";
import type { Agent, AgentTool, Tool, KnowledgeBase } from "@/types/orchestrate";

// Extended agent type to handle various API response fields
interface ExtendedAgent extends Agent {
  kind?: 'native' | 'external' | 'assistant';
  style?: string;
  llm?: string;
  instructions?: string;
  app_id?: string;
  spec_version?: string;
  grounding?: {
    enabled?: boolean;
    knowledge_bases?: string[];
  };
  environment?: string;
  // Additional API fields
  tenant_id?: string;
  created_by?: string;
  updated_by?: string;
  created_on?: string;
  updated_at?: string;
  hidden?: boolean;
  knowledge_base?: string[];
  environments?: Array<{
    id?: string;
    name?: string;
    current_version?: number | null;
    voice?: string | null;
    enable_wxg_integration?: string;
  }>;
  chat_with_docs?: {
    enabled?: boolean;
    supports_full_document?: boolean;
    query_rewrite?: { enabled?: boolean };
    generation?: { enabled?: boolean };
  };
  context_access_enabled?: boolean;
  hide_reasoning?: boolean;
  restrictions?: string;
  guidelines?: string[];
  tags?: string[] | null;
  additional_properties?: {
    icon?: string | null;
    starter_prompts?: string[] | null;
    welcome_content?: {
      welcome_message?: string;
      description?: string;
    };
  };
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

// ============================================================================
// Import Agent Dialog
// ============================================================================

interface ImportAgentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  activeEnv: { name: string; url: string; apiKey?: string };
}

function ImportAgentDialog({ open, onOpenChange, onSuccess, activeEnv }: ImportAgentDialogProps) {
  const [content, setContent] = useState("");
  const [filename, setFilename] = useState("");
  const [isImporting, setIsImporting] = useState(false);

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setFilename(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setContent(text);
    };
    reader.readAsText(file);
  }, []);

  const handleImport = async () => {
    if (!content.trim()) {
      toast.error("Please provide agent definition content");
      return;
    }

    if (!activeEnv.apiKey) {
      toast.error("API key is required");
      return;
    }

    setIsImporting(true);
    try {
      const response = await fetch("/api/orchestrate/agents/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
        } as HeadersInit,
        body: JSON.stringify({
          content,
          filename,
          format: "auto",
        }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success(result.message || "Agent imported successfully");
        setContent("");
        setFilename("");
        onOpenChange(false);
        onSuccess();
      } else {
        toast.error(result.error || "Failed to import agent");
      }
    } catch (error) {
      toast.error("Failed to import agent");
      console.error("Import error:", error);
    } finally {
      setIsImporting(false);
    }
  };

  const sampleYaml = `spec_version: v1
kind: native
name: my_agent
description: A helpful assistant agent
llm: llama-3-3-70b-instruct
style: default
instructions: |
  You are a helpful assistant.
  Be concise and accurate.
tools: []
collaborators: []`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="h-5 w-5" />
            Import Agent
          </DialogTitle>
          <DialogDescription>
            Import an agent from a YAML or JSON definition file
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-4">
          {/* File Upload */}
          <div className="space-y-2">
            <Label htmlFor="file-upload">Upload File</Label>
            <div className="flex items-center gap-2">
              <input
                id="file-upload"
                type="file"
                accept=".yaml,.yml,.json"
                onChange={handleFileUpload}
                className="flex-1 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
              />
              {filename && (
                <Badge variant="secondary">
                  <FileUp className="h-3 w-3 mr-1" />
                  {filename}
                </Badge>
              )}
            </div>
          </div>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Or paste content
              </span>
            </div>
          </div>

          {/* Content Textarea */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="content">Agent Definition (YAML/JSON)</Label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setContent(sampleYaml)}
              >
                Load Sample
              </Button>
            </div>
            <Textarea
              id="content"
              placeholder="Paste your agent YAML or JSON here..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[300px] font-mono text-sm"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={isImporting || !content.trim()}>
            {isImporting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Importing...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Import Agent
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// Agent Detail Sheet with Actions
// ============================================================================

interface AgentDetailSheetProps {
  agent: ExtendedAgent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  toolsMapById: Map<string, Tool>;
  toolsMapByName: Map<string, Tool>;
  knowledgeBasesMap: Map<string, KnowledgeBase>;
  isLoadingKnowledgeBases?: boolean;
  onDelete: (agent: ExtendedAgent) => void;
  onDeploy: (agent: ExtendedAgent) => void;
  onUndeploy: (agent: ExtendedAgent) => void;
  onExport: (agent: ExtendedAgent) => void;
  onExportCLI: (agent: ExtendedAgent, withDependencies: boolean) => void;
  onViewYaml: (agent: ExtendedAgent) => void;
  onCompare: (agent: ExtendedAgent) => void;
  isDeploying: boolean;
  isExporting: boolean;
  isLocalEnv: boolean;
}

function AgentDetailSheet({
  agent,
  open,
  onOpenChange,
  toolsMapById,
  toolsMapByName,
  knowledgeBasesMap,
  isLoadingKnowledgeBases,
  onDelete,
  onDeploy,
  onUndeploy,
  onExport,
  onExportCLI,
  onViewYaml,
  onCompare,
  isDeploying,
  isExporting,
  isLocalEnv,
}: AgentDetailSheetProps) {
  const [instructionsExpanded, setInstructionsExpanded] = useState(false);

  if (!agent) return null;

  const getKindBadge = (kind?: string) => {
    switch (kind) {
      case 'native':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-200">Native</Badge>;
      case 'external':
        return <Badge className="bg-purple-500/10 text-purple-600 border-purple-200">External</Badge>;
      case 'assistant':
        return <Badge className="bg-green-500/10 text-green-600 border-green-200">Assistant</Badge>;
      default:
        return <Badge variant="outline">{kind || 'Native'}</Badge>;
    }
  };

  const getStatusBadge = (status?: string, environment?: string) => {
    const effectiveStatus = status || environment;
    
    switch (effectiveStatus) {
      case "live":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Live
          </Badge>
        );
      case "draft":
        return (
          <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Draft
          </Badge>
        );
      case "disabled":
        return (
          <Badge variant="outline" className="text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-gray-400 mr-1.5" />
            Disabled
          </Badge>
        );
      default:
        return (
          <Badge variant="secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mr-1.5" />
            Draft
          </Badge>
        );
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col p-6 pb-8">
        <SheetHeader className="pb-4">
          <div className="flex items-start gap-4">
            <div className="p-2.5 rounded-lg bg-primary/10">
              <Bot className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-xl truncate">
                {agent.displayName || agent.name}
              </SheetTitle>
              <SheetDescription className="flex items-center gap-2 mt-1">
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                  {agent.name}
                </code>
                <CopyButton text={agent.name} label="Copy name" />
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
                {getKindBadge(agent.kind)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Zap className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Status</span>
                </div>
                {getStatusBadge(agent.status, agent.environment)}
              </div>
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Layers className="h-3.5 w-3.5" />
                  <span className="text-xs font-medium">Version</span>
                </div>
                <Badge variant="outline">
                  v{agent.versionLabel || agent.version || 1}
                </Badge>
              </div>
            </div>

            {/* Description */}
            {agent.description && (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Description
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {agent.description}
                </p>
              </div>
            )}

            <Separator />

            {/* LLM Configuration */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Brain className="h-4 w-4" />
                LLM Configuration
              </h4>
              <div className="grid gap-2">
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="text-sm text-muted-foreground">Model</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="font-mono text-xs">
                      {agent.llm || agent.llmConfig?.model || 'llama-3-3-70b-instruct'}
                    </Badge>
                    <CopyButton text={agent.llm || agent.llmConfig?.model || 'llama-3-3-70b-instruct'} />
                  </div>
                </div>
                {agent.style && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-sm text-muted-foreground">Style</span>
                    <Badge variant="outline" className="capitalize">
                      {agent.style}
                    </Badge>
                  </div>
                )}
              </div>
            </div>

            <Separator />

            {/* Tools */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Wrench className="h-4 w-4" />
                Tools
                <Badge variant="secondary" className="ml-auto">
                  {agent.tools?.length || 0}
                </Badge>
              </h4>
              {agent.tools && agent.tools.length > 0 ? (
                <div className="space-y-2">
                  {agent.tools.map((tool: AgentTool | string | Record<string, unknown>, index: number) => {
                    // Handle various API response formats
                    let toolName: string = "";
                    let toolVersion: number | undefined;
                    let toolKey: string | number;
                    let toolId: string | undefined;
                    
                    if (typeof tool === 'string') {
                      toolId = tool;
                      toolKey = tool;
                    } else {
                      const t = tool as Record<string, unknown>;
                      toolId = (t.toolId || t.id || t.toolVersionId) as string | undefined;
                      toolKey = toolId || index;
                      
                      // Check if the tool object itself has name info
                      const embeddedName = (t.displayName || t.name || t.toolName) as string | undefined;
                      if (embeddedName) {
                        toolName = embeddedName;
                        toolVersion = (t.versionLabel || t.version) as number | undefined;
                      }
                    }
                    
                    // If we don't have a name yet, try to look up by ID
                    if (!toolName && toolId) {
                      // Try lookup by ID
                      let lookedUpTool = toolsMapById.get(toolId);
                      
                      // If not found, maybe toolId is actually the tool name
                      if (!lookedUpTool) {
                        lookedUpTool = toolsMapByName.get(toolId.toLowerCase());
                      }
                      
                      if (lookedUpTool) {
                        toolName = lookedUpTool.displayName || lookedUpTool.name;
                        toolVersion = lookedUpTool.versionLabel || lookedUpTool.version;
                      }
                    }
                    
                    // Final fallback - show a friendly label
                    if (!toolName) {
                      toolName = `Tool ${index + 1}`;
                    }
                    
                    return (
                      <div
                        key={toolKey}
                        className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Wrench className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                          <span className="text-sm font-medium truncate">
                            {toolName}
                          </span>
                        </div>
                        {toolVersion && (
                          <Badge variant="outline" className="text-xs flex-shrink-0">
                            v{toolVersion}
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  No tools configured
                </p>
              )}
            </div>

            {/* Collaborators */}
            {agent.collaborators && agent.collaborators.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    Collaborators
                    <Badge variant="secondary" className="ml-auto">
                      {agent.collaborators.length}
                    </Badge>
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {agent.collaborators.map((collab, index) => (
                      <Badge key={index} variant="outline" className="font-normal">
                        <Bot className="h-3 w-3 mr-1.5" />
                        {collab}
                      </Badge>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Grounding */}
            {agent.grounding?.enabled && (
              <>
                <Separator />
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    Grounding
                    <Badge className="bg-green-500/10 text-green-600 border-green-200 ml-auto">
                      Enabled
                    </Badge>
                  </h4>
                </div>
              </>
            )}

            {/* Instructions */}
            {agent.instructions && (
              <>
                <Separator />
                <Collapsible open={instructionsExpanded} onOpenChange={setInstructionsExpanded}>
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      className="w-full justify-between p-0 h-auto hover:bg-transparent"
                    >
                      <h4 className="text-sm font-semibold flex items-center gap-2">
                        <Settings2 className="h-4 w-4" />
                        Instructions
                      </h4>
                      {instructionsExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-3">
                    <div className="relative">
                      <div className="bg-muted/50 p-3 rounded-lg max-h-[200px] overflow-y-auto">
                        <pre className="text-xs whitespace-pre-wrap break-words">
                          {agent.instructions}
                        </pre>
                      </div>
                      <div className="absolute top-2 right-2">
                        <CopyButton text={agent.instructions} label="Copy instructions" />
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </>
            )}

            <Separator />

            {/* Chat with Docs / Knowledge Configuration */}
            {(agent.chat_with_docs?.enabled || (agent.knowledge_base && agent.knowledge_base.length > 0)) && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <BookOpen className="h-4 w-4" />
                    Knowledge & Chat Configuration
                  </h4>
                  <div className="space-y-2">
                    {agent.chat_with_docs?.enabled && (
                      <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-sm text-muted-foreground">Chat with Docs</span>
                        <Badge variant="outline" className="font-normal text-green-600 dark:text-green-400">
                          <MessageSquare className="h-3 w-3 mr-1" />
                          Enabled
                        </Badge>
                      </div>
                    )}
                    {agent.chat_with_docs?.supports_full_document && (
                      <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                        <span className="text-sm text-muted-foreground">Full Document Support</span>
                        <Badge variant="outline" className="font-normal">Yes</Badge>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Knowledge Bases List */}
                {agent.knowledge_base && agent.knowledge_base.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-sm font-semibold flex items-center gap-2">
                      <BookOpen className="h-4 w-4" />
                      Knowledge Bases
                      {isLoadingKnowledgeBases && (
                        <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                      )}
                      <Badge variant="secondary" className="ml-auto font-normal">{agent.knowledge_base.length}</Badge>
                    </h4>
                    <div className="space-y-2 max-h-[150px] overflow-y-auto">
                      {agent.knowledge_base.map((kbId, index) => {
                        const kbInfo = knowledgeBasesMap.get(kbId);
                        const displayName = kbInfo?.displayName || kbInfo?.name || kbId;
                        const isIdOnly = !kbInfo && !isLoadingKnowledgeBases;
                        
                        return (
                          <div
                            key={kbId || index}
                            className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <BookOpen className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                              <div className="flex flex-col min-w-0">
                                <span className="text-sm truncate font-medium" title={displayName}>
                                  {displayName.length > 35 ? `${displayName.slice(0, 15)}...${displayName.slice(-10)}` : displayName}
                                </span>
                                {!isIdOnly && kbInfo?.description && (
                                  <span className="text-xs text-muted-foreground truncate" title={kbInfo.description}>
                                    {kbInfo.description.length > 40 ? `${kbInfo.description.slice(0, 40)}...` : kbInfo.description}
                                  </span>
                                )}
                                {isIdOnly && (
                                  <span className="text-xs text-muted-foreground/70 italic">ID: {kbId.slice(0, 8)}...</span>
                                )}
                                {isLoadingKnowledgeBases && !kbInfo && (
                                  <span className="text-xs text-muted-foreground/70 italic">Loading...</span>
                                )}
                              </div>
                            </div>
                            <CopyButton text={kbId} label="Copy KB ID" />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                <Separator />
              </>
            )}

            {/* Welcome Content */}
            {agent.additional_properties?.welcome_content?.welcome_message && (
              <>
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Welcome Content
                  </h4>
                  <div className="py-2 px-3 rounded-lg bg-muted/30">
                    <p className="text-sm">{agent.additional_properties.welcome_content.welcome_message}</p>
                    {agent.additional_properties.welcome_content.description && (
                      <p className="text-xs text-muted-foreground mt-1 italic">
                        {agent.additional_properties.welcome_content.description}
                      </p>
                    )}
                  </div>
                </div>
                <Separator />
              </>
            )}

            {/* Agent Settings */}
            <div className="space-y-3">
              <h4 className="text-sm font-semibold flex items-center gap-2">
                <Settings2 className="h-4 w-4" />
                Agent Settings
              </h4>
              <div className="grid grid-cols-2 gap-2">
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="text-xs text-muted-foreground">Context Access</span>
                  {agent.context_access_enabled ? (
                    <Badge variant="outline" className="font-normal text-[10px]">
                      <Globe className="h-3 w-3 mr-1" />On
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="font-normal text-[10px] text-muted-foreground">Off</Badge>
                  )}
                </div>
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="text-xs text-muted-foreground">Hide Reasoning</span>
                  {agent.hide_reasoning ? (
                    <Badge variant="outline" className="font-normal text-[10px]">
                      <EyeOff className="h-3 w-3 mr-1" />Yes
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="font-normal text-[10px] text-muted-foreground">No</Badge>
                  )}
                </div>
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="text-xs text-muted-foreground">Restrictions</span>
                  <Badge variant="outline" className="font-normal text-[10px] capitalize">
                    {agent.restrictions === 'editable' ? (
                      <><Unlock className="h-3 w-3 mr-1" />Editable</>
                    ) : (
                      <><Lock className="h-3 w-3 mr-1" />{agent.restrictions || 'None'}</>
                    )}
                  </Badge>
                </div>
                <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                  <span className="text-xs text-muted-foreground">Hidden</span>
                  <Badge variant="outline" className="font-normal text-[10px] text-muted-foreground">
                    {agent.hidden ? 'Yes' : 'No'}
                  </Badge>
                </div>
              </div>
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
                    <code className="text-xs font-mono">{agent.id.slice(0, 12)}...</code>
                    <CopyButton text={agent.id} label="Copy ID" />
                  </div>
                </div>
                {(agent.created_on || agent.createdOn) && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created</span>
                    <span className="text-xs">
                      {new Date(agent.created_on || agent.createdOn!).toLocaleString()}
                    </span>
                  </div>
                )}
                {(agent.updated_at || agent.updatedAt) && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="text-xs">
                      {new Date(agent.updated_at || agent.updatedAt!).toLocaleString()}
                    </span>
                  </div>
                )}
                {(agent.created_by || agent.createdBy) && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Created By</span>
                    <div className="flex items-center gap-1">
                      <User className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs">{agent.created_by || agent.createdBy}</span>
                    </div>
                  </div>
                )}
                {(agent.updated_by || agent.updatedBy) && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Updated By</span>
                    <div className="flex items-center gap-1">
                      <User className="h-3 w-3 text-muted-foreground" />
                      <span className="text-xs">{agent.updated_by || agent.updatedBy}</span>
                    </div>
                  </div>
                )}
                {/* Environment Info */}
                {agent.environments && agent.environments.length > 0 && (
                  <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Environments</span>
                    <div className="flex gap-1">
                      {agent.environments.map((env, idx) => (
                        <Badge key={idx} variant="outline" className="text-[10px] capitalize">
                          {env.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </ScrollArea>

        {/* Action Footer */}
        <div className="mt-auto pt-4 pb-4 border-t shrink-0">
          <div className="flex items-center gap-2">
            <Button 
              variant="outline"
              size="sm"
              onClick={() => onViewYaml(agent)}
            >
              <FileCode className="mr-1.5 h-3.5 w-3.5" />
              YAML
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onCompare(agent)}
            >
              <GitCompareArrows className="mr-1.5 h-3.5 w-3.5" />
              Compare
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="outline"
                  size="sm"
                  disabled={isExporting}
                >
                  {isExporting ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Export
                  <ChevronDown className="ml-1 h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onExport(agent)}>
                  <FileCode className="mr-2 h-4 w-4" />
                  Export YAML (Browser)
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => onExportCLI(agent, false)}>
                  <FileText className="mr-2 h-4 w-4" />
                  Export YAML (CLI)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onExportCLI(agent, true)}>
                  <Layers className="mr-2 h-4 w-4" />
                  Export with Dependencies (ZIP)
                  <Badge variant="secondary" className="ml-2 text-xs">CLI</Badge>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {(!agent.kind || agent.kind === 'native') && (
              agent.status === 'live' ? (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => onUndeploy(agent)}
                  disabled={isDeploying}
                >
                  {isDeploying ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CircleOff className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Undeploy
                </Button>
              ) : (
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => onDeploy(agent)}
                  disabled={isDeploying}
                >
                  {isDeploying ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Rocket className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Deploy
                </Button>
              )
            )}
            <div className="ml-auto">
              <Button 
                variant="destructive" 
                size="sm"
                onClick={() => onDelete(agent)}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete
              </Button>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default function AgentsPage() {
  // Use reactive selectors instead of getActiveEnvironment() snapshot
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  // Activity logger for tracking operations
  const { logDelete, logDeploy, logExport } = useActivityLogger({ componentType: 'agent' });

  const [searchQuery, setSearchQuery] = useState("");
  // Debounce search query to prevent excessive filtering on each keystroke
  const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);
  
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [kindFilter, setKindFilter] = useState<string>("all");
  const [selectedAgent, setSelectedAgent] = useState<ExtendedAgent | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [agentToDelete, setAgentToDelete] = useState<ExtendedAgent | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeploying, setIsDeploying] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareAgent, setCompareAgent] = useState<ExtendedAgent | null>(null);

  // Check if connected to local environment
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');

  // Sort state for table columns
  type AgentSortColumn = "name" | "llm" | "tools" | "status" | "updated";
  const [sortConfig, setSortConfig] = useState<SortConfig<AgentSortColumn>>({
    column: null,
    direction: null,
  });

  const handleSort = useCallback((column: AgentSortColumn) => {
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

  // Bulk selection state
  const [selectedAgentIds, setSelectedAgentIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // YAML editor state
  const [yamlEditorOpen, setYamlEditorOpen] = useState(false);
  const [yamlContent, setYamlContent] = useState("");
  const [yamlAgent, setYamlAgent] = useState<ExtendedAgent | null>(null);
  const [isLoadingYaml, setIsLoadingYaml] = useState(false);
  const [yamlError, setYamlError] = useState<string | undefined>();

  // Chat state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatAgent, setChatAgent] = useState<ExtendedAgent | null>(null);

  // Use cached agents data from dashboard store
  const {
    data: agents,
    isLoading,
    error,
    refetch,
  } = useCachedAgents();

  // Use cached tools data to create a lookup map for tool names
  const { data: tools } = useCachedTools();
  
  // Create maps for tool lookup by various IDs using useMemo
  const toolsMapById = useMemo(() => {
    const map = new Map<string, Tool>();
    if (tools) {
      tools.forEach((tool: Tool) => {
        map.set(tool.id, tool);
      });
    }
    return map;
  }, [tools]);

  const toolsMapByName = useMemo(() => {
    const map = new Map<string, Tool>();
    if (tools) {
      tools.forEach((tool: Tool) => {
        if (tool.name) {
          map.set(tool.name.toLowerCase(), tool);
        }
      });
    }
    return map;
  }, [tools]);

  // Knowledge bases state and fetching
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [isLoadingKBs, setIsLoadingKBs] = useState(false);

  // Check if connected - local environments don't need API key
  // (isLocalEnv is already defined above)
  const hasAuth = isLocalEnv || activeEnv?.apiKey;

  // Fetch knowledge bases for lookup
  useEffect(() => {
    const fetchKnowledgeBases = async () => {
      // Only fetch if environment is connected
      if (!hasAuth || !activeEnv?.isConnected) return;
      
      setIsLoadingKBs(true);
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          'x-orchestrate-endpoint': activeEnv!.url,
          'x-orchestrate-deployment': activeEnv!.type || 'local',
        };
        
        if (activeEnv?.apiKey) {
          headers['x-orchestrate-apikey'] = activeEnv.apiKey;
        }

        const response = await fetch('/api/orchestrate/knowledge-bases', { headers });
        const data = await response.json();
        if (response.ok && data.success) {
          setKnowledgeBases(data.data || []);
        }
      } catch (error) {
        console.error('Failed to fetch knowledge bases:', error);
      } finally {
        setIsLoadingKBs(false);
      }
    };

    fetchKnowledgeBases();
  }, [hasAuth, activeEnv?.isConnected, activeEnv?.url, activeEnv?.type, activeEnv?.apiKey]);

  // Create a map for knowledge base lookup by ID
  const knowledgeBasesMap = useMemo(() => {
    const map = new Map<string, KnowledgeBase>();
    knowledgeBases.forEach((kb) => {
      map.set(kb.id, kb);
    });
    return map;
  }, [knowledgeBases]);

  // Helper to derive status from environments array
  const getAgentStatus = useCallback((agent: ExtendedAgent): string => {
    const envs = agent.environments || [];
    const envNames = envs.map(e => e.name?.toLowerCase()).filter(Boolean);
    
    if (envNames.includes('live') && envNames.includes('draft')) return 'both';
    if (envNames.includes('live')) return 'live';
    if (envNames.includes('draft')) return 'draft';
    
    // Fallback to legacy status field
    return agent.status || 'not-deployed';
  }, []);

  // Filter agents using debounced search query for better performance
  const filteredAgents = useMemo(() => {
    let result = ((agents || []) as ExtendedAgent[]).filter((agent) => {
      const matchesSearch =
        !debouncedSearchQuery ||
        agent.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        agent.displayName?.toLowerCase().includes(debouncedSearchQuery.toLowerCase()) ||
        agent.description?.toLowerCase().includes(debouncedSearchQuery.toLowerCase());

      const effectiveStatus = getAgentStatus(agent);
      const matchesStatus =
        statusFilter === "all" || 
        effectiveStatus === statusFilter ||
        (statusFilter === "live" && effectiveStatus === "both") ||
        (statusFilter === "draft" && effectiveStatus === "both");

      const effectiveKind = agent.kind || 'native';
      const matchesKind =
        kindFilter === "all" || effectiveKind === kindFilter;

      return matchesSearch && matchesStatus && matchesKind;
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
          case "llm":
            aValue = (a.llm || "").toLowerCase();
            bValue = (b.llm || "").toLowerCase();
            break;
          case "tools":
            aValue = a.tools?.length || 0;
            bValue = b.tools?.length || 0;
            break;
          case "status":
            aValue = getAgentStatus(a);
            bValue = getAgentStatus(b);
            break;
          case "updated":
            aValue = a.updated_at ? new Date(a.updated_at).getTime() : 0;
            bValue = b.updated_at ? new Date(b.updated_at).getTime() : 0;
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
  }, [agents, debouncedSearchQuery, statusFilter, kindFilter, sortConfig, getAgentStatus]);

  // Handler functions
  const handleViewDetails = useCallback((agent: ExtendedAgent) => {
    setSelectedAgent(agent);
    setDetailsOpen(true);
  }, []);

  const handleDeleteClick = useCallback((agent: ExtendedAgent) => {
    setAgentToDelete(agent);
    setDeleteDialogOpen(true);
    setDetailsOpen(false);
  }, []);

  const handleConfirmDelete = useCallback(async () => {
    if (!agentToDelete || !activeEnv || !activeEnv.apiKey) return;

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/orchestrate/agents/${agentToDelete.id}`, {
        method: "DELETE",
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
        } as HeadersInit,
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`Agent "${agentToDelete.displayName || agentToDelete.name}" deleted successfully`);
        logDelete(
          agentToDelete.displayName || agentToDelete.name,
          true,
          'Agent deleted successfully',
          undefined,
          { componentId: agentToDelete.id, environment: activeEnv.name }
        );
        invalidateAgentsCache();
        refetch();
      } else {
        toast.error(result.error || "Failed to delete agent");
        logDelete(
          agentToDelete.displayName || agentToDelete.name,
          false,
          undefined,
          result.error || "Failed to delete agent",
          { componentId: agentToDelete.id, environment: activeEnv.name }
        );
      }
    } catch (error) {
      toast.error("Failed to delete agent");
      logDelete(
        agentToDelete.displayName || agentToDelete.name,
        false,
        undefined,
        error instanceof Error ? error.message : "Failed to delete agent",
        { componentId: agentToDelete.id, environment: activeEnv.name }
      );
      console.error("Delete error:", error);
    } finally {
      setIsDeleting(false);
      setDeleteDialogOpen(false);
      setAgentToDelete(null);
    }
  }, [agentToDelete, activeEnv, refetch, logDelete]);

  const handleDeploy = useCallback(async (agent: ExtendedAgent) => {
    if (!activeEnv || !activeEnv.apiKey) return;

    setIsDeploying(true);
    try {
      const response = await fetch(`/api/orchestrate/agents/${agent.id}/deploy`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
        } as HeadersInit,
        body: JSON.stringify({ action: "deploy" }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`Agent "${agent.displayName || agent.name}" deployed to live environment`);
        logDeploy(
          agent.displayName || agent.name,
          true,
          'Deployed to live environment',
          undefined,
          { componentId: agent.id, environment: activeEnv.name }
        );
        invalidateAgentsCache();
        refetch();
        setDetailsOpen(false);
      } else {
        toast.error(result.error || "Failed to deploy agent");
        logDeploy(
          agent.displayName || agent.name,
          false,
          undefined,
          result.error || "Failed to deploy agent",
          { componentId: agent.id, environment: activeEnv.name }
        );
      }
    } catch (error) {
      toast.error("Failed to deploy agent. This feature may not be available on Developer Edition.");
      logDeploy(
        agent.displayName || agent.name,
        false,
        undefined,
        "Failed to deploy - may not be available on Developer Edition",
        { componentId: agent.id, environment: activeEnv.name }
      );
      console.error("Deploy error:", error);
    } finally {
      setIsDeploying(false);
    }
  }, [activeEnv, refetch, logDeploy]);

  const handleUndeploy = useCallback(async (agent: ExtendedAgent) => {
    if (!activeEnv || !activeEnv.apiKey) return;

    setIsDeploying(true);
    try {
      const response = await fetch(`/api/orchestrate/agents/${agent.id}/deploy`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
        } as HeadersInit,
        body: JSON.stringify({ action: "undeploy" }),
      });

      const result = await response.json();

      if (result.success) {
        toast.success(`Agent "${agent.displayName || agent.name}" undeployed from live environment`);
        logDeploy(
          agent.displayName || agent.name,
          true,
          'Undeployed from live environment',
          undefined,
          { componentId: agent.id, environment: activeEnv.name, details: { action: 'undeploy' } }
        );
        invalidateAgentsCache();
        refetch();
        setDetailsOpen(false);
      } else {
        toast.error(result.error || "Failed to undeploy agent");
        logDeploy(
          agent.displayName || agent.name,
          false,
          undefined,
          result.error || "Failed to undeploy agent",
          { componentId: agent.id, environment: activeEnv.name, details: { action: 'undeploy' } }
        );
      }
    } catch (error) {
      toast.error("Failed to undeploy agent");
      logDeploy(
        agent.displayName || agent.name,
        false,
        undefined,
        error instanceof Error ? error.message : "Failed to undeploy agent",
        { componentId: agent.id, environment: activeEnv.name, details: { action: 'undeploy' } }
      );
      console.error("Undeploy error:", error);
    } finally {
      setIsDeploying(false);
    }
  }, [activeEnv, refetch, logDeploy]);

  const handleExport = useCallback(async (agent: ExtendedAgent) => {
    if (!activeEnv || !activeEnv.apiKey) return;

    setIsExporting(true);
    try {
      const response = await fetch(`/api/orchestrate/agents/${agent.id}/export`, {
        headers: {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
          "x-orchestrate-deployment": activeEnv.type || 'local',
        } as HeadersInit,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to export agent");
      }

      // Get the filename from Content-Disposition header or use default
      const contentDisposition = response.headers.get('Content-Disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const filename = filenameMatch ? filenameMatch[1] : `${agent.name || 'agent'}.yaml`;

      // Create blob and download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast.success(`Agent "${agent.displayName || agent.name}" exported successfully`);
      logExport(
        agent.displayName || agent.name,
        true,
        `Exported as ${filename}`,
        undefined,
        { componentId: agent.id, environment: activeEnv.name }
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to export agent");
      logExport(
        agent.displayName || agent.name,
        false,
        undefined,
        error instanceof Error ? error.message : "Failed to export agent",
        { componentId: agent.id, environment: activeEnv.name }
      );
      console.error("Export error:", error);
    } finally {
      setIsExporting(false);
    }
  }, [activeEnv, logExport]);

  // Get repository store for adding exported folders
  const { addRepository } = useRepositoryStore();

  // Handle CLI-based export (exports with dependencies)
  const handleExportCLI = useCallback(async (agent: ExtendedAgent, withDependencies: boolean) => {
    if (!activeEnv) return;

    setIsExporting(true);
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-orchestrate-endpoint': activeEnv.url,
        'x-orchestrate-deployment': activeEnv.type || 'local',
      };
      if (activeEnv.apiKey) {
        headers['x-orchestrate-apikey'] = activeEnv.apiKey;
      }

      const response = await fetch(`/api/orchestrate/agents/${agent.id}/export-cli`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          agentName: agent.name,
          agentKind: agent.kind || 'native',
          agentOnly: !withDependencies,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to export agent via CLI");
      }

      const exportType = withDependencies ? 'ZIP with dependencies' : 'YAML';
      
      // If ZIP was extracted, automatically add it as a repository
      if (result.data.extractedFolder) {
        try {
          // Scan the extracted folder to add as repository
          const scanResponse = await fetch('/api/repositories/scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ folderPath: result.data.extractedFolder }),
          });
          const scanResult = await scanResponse.json();
          
          if (scanResult.success) {
            addRepository({
              id: crypto.randomUUID(),
              name: scanResult.data.name,
              path: scanResult.data.path,
              type: 'local',
              branch: 'main',
              lastScanned: new Date().toISOString(),
              components: scanResult.data.components,
            });
            toast.success(
              `Agent "${agent.displayName || agent.name}" exported & added to Repositories!`,
              {
                description: `Found ${scanResult.data.components.length} components in ${scanResult.data.name}`,
                duration: 5000,
              }
            );
          } else {
            // Export succeeded but scan failed - still show success
            toast.success(
              `Agent "${agent.displayName || agent.name}" exported successfully!`,
              {
                description: `Extracted to: ${result.data.extractedFolder}. Add folder manually in Repositories.`,
                duration: 5000,
              }
            );
          }
        } catch (err) {
          // Export succeeded but adding to repo failed
          console.error('Failed to add to repositories:', err);
          toast.success(
            `Agent "${agent.displayName || agent.name}" exported successfully!`,
            {
              description: `Extracted to: ${result.data.extractedFolder}`,
              duration: 5000,
            }
          );
        }
      } else {
        toast.success(
          `Agent "${agent.displayName || agent.name}" exported successfully!`,
          {
            description: `Saved to: ${result.data.exportPath}`,
            duration: 5000,
          }
        );
      }
      
      logExport(
        agent.displayName || agent.name,
        true,
        `Exported as ${exportType} to ${result.data.exportPath}`,
        undefined,
        { componentId: agent.id, environment: activeEnv.name, details: { exportType } }
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to export agent via CLI");
      logExport(
        agent.displayName || agent.name,
        false,
        undefined,
        error instanceof Error ? error.message : "Failed to export agent via CLI",
        { componentId: agent.id, environment: activeEnv.name }
      );
      console.error("CLI Export error:", error);
    } finally {
      setIsExporting(false);
    }
  }, [activeEnv, logExport, addRepository]);

  // Handle viewing agent YAML
  const handleViewYaml = useCallback(async (agent: ExtendedAgent) => {
    if (!hasAuth) return;

    setYamlAgent(agent);
    setYamlEditorOpen(true);
    setIsLoadingYaml(true);
    setYamlError(undefined);
    setYamlContent("");

    try {
      const headers: Record<string, string> = {
        "x-orchestrate-endpoint": activeEnv!.url,
        "x-orchestrate-deployment": activeEnv!.type || 'local',
      };
      
      if (activeEnv?.apiKey) {
        headers["x-orchestrate-apikey"] = activeEnv.apiKey;
      }

      const response = await fetch(`/api/orchestrate/agents/${agent.id}/export`, {
        headers: headers as HeadersInit,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to fetch agent YAML");
      }

      const text = await response.text();
      setYamlContent(text);
    } catch (error) {
      setYamlError(error instanceof Error ? error.message : "Failed to load YAML");
      console.error("YAML fetch error:", error);
    } finally {
      setIsLoadingYaml(false);
    }
  }, [activeEnv]);

  // Refresh YAML content
  const handleRefreshYaml = useCallback(() => {
    if (yamlAgent) {
      handleViewYaml(yamlAgent);
    }
  }, [yamlAgent, handleViewYaml]);

  // Compare across environments
  const handleCompare = useCallback((agent: ExtendedAgent) => {
    setCompareAgent(agent);
    setCompareOpen(true);
  }, []);

  // Bulk selection handlers
  const toggleSelectAgent = useCallback((agentId: string) => {
    setSelectedAgentIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(agentId)) {
        newSet.delete(agentId);
      } else {
        newSet.add(agentId);
      }
      return newSet;
    });
  }, []);

  const selectAllAgents = useCallback(() => {
    if (filteredAgents) {
      setSelectedAgentIds(new Set(filteredAgents.map((a) => a.id)));
    }
  }, [filteredAgents]);

  const deselectAllAgents = useCallback(() => {
    setSelectedAgentIds(new Set());
  }, []);

  const handleBulkDelete = useCallback(async () => {
    if (!activeEnv || !hasAuth || selectedAgentIds.size === 0) return;

    setIsBulkDeleting(true);
    const toDelete = Array.from(selectedAgentIds);
    let successCount = 0;
    let failCount = 0;

    for (const agentId of toDelete) {
      try {
        const agent = agents?.find((a) => a.id === agentId);
        const headers: Record<string, string> = {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-deployment": activeEnv.type || 'local',
        };
        
        if (activeEnv.apiKey) {
          headers["x-orchestrate-apikey"] = activeEnv.apiKey;
        }

        const response = await fetch(`/api/orchestrate/agents/${agentId}`, {
          method: "DELETE",
          headers: headers as HeadersInit,
        });

        const result = await response.json();

        if (result.success) {
          successCount++;
          logDelete(
            agent?.displayName || agent?.name || agentId,
            true,
            'Deleted via bulk operation',
            undefined,
            { componentId: agentId, environment: activeEnv.name }
          );
        } else {
          failCount++;
          logDelete(
            agent?.displayName || agent?.name || agentId,
            false,
            undefined,
            result.error || "Failed to delete",
            { componentId: agentId, environment: activeEnv.name }
          );
        }
      } catch {
        failCount++;
      }
    }

    setBulkDeleteOpen(false);
    setIsBulkDeleting(false);
    setSelectedAgentIds(new Set());
    invalidateAgentsCache();
    refetch();

    if (failCount === 0) {
      toast.success(`Deleted ${successCount} agents`);
    } else {
      toast.warning(`Deleted ${successCount}, failed ${failCount}`);
    }
  }, [activeEnv, hasAuth, selectedAgentIds, agents, refetch, logDelete]);

  // Helper to get kind badge in table
  const getKindBadgeCompact = (kind?: string) => {
    switch (kind) {
      case 'native':
        return <Badge className="bg-blue-500/10 text-blue-600 border-blue-200 text-xs">Native</Badge>;
      case 'external':
        return <Badge className="bg-purple-500/10 text-purple-600 border-purple-200 text-xs">External</Badge>;
      case 'assistant':
        return <Badge className="bg-green-500/10 text-green-600 border-green-200 text-xs">Assistant</Badge>;
      default:
        return <Badge variant="outline" className="text-xs">Native</Badge>;
    }
  };

  const getStatusBadge = (agent: ExtendedAgent) => {
    // Derive status from environments array - this is how the API returns deployment info
    const envs = agent.environments || [];
    const envNames = envs.map(e => e.name?.toLowerCase()).filter(Boolean);
    
    const isLive = envNames.includes('live');
    const isDraft = envNames.includes('draft');
    
    // If deployed to both environments
    if (isLive && isDraft) {
      return (
        <div className="flex gap-1">
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Live
          </Badge>
          <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Draft
          </Badge>
        </div>
      );
    }
    
    if (isLive) {
      return (
        <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
          Live
        </Badge>
      );
    }
    
    if (isDraft) {
      return (
        <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
          <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
          Draft
        </Badge>
      );
    }
    
    // Fallback: check legacy status field
    const status = agent.status;
    switch (status) {
      case "live":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
            Live
          </Badge>
        );
      case "draft":
        return (
          <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 border-yellow-200">
            <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mr-1.5" />
            Draft
          </Badge>
        );
      case "disabled":
        return (
          <Badge variant="outline" className="text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-gray-400 mr-1.5" />
            Disabled
          </Badge>
        );
      default:
        // No environments and no status - show as not deployed
        return (
          <Badge variant="outline" className="text-muted-foreground">
            <span className="w-1.5 h-1.5 rounded-full bg-gray-400 mr-1.5" />
            Not Deployed
          </Badge>
        );
    }
  };

  if (!activeEnv || !hasAuth) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agents</h1>
          <p className="text-muted-foreground mt-2">
            View and manage your AI agents
          </p>
        </div>
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Bot className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Environment Connected</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please connect to an environment to view your agents.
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
          <h1 className="text-3xl font-bold tracking-tight">Agents</h1>
          <p className="text-muted-foreground mt-2">
            View and manage AI agents in {activeEnv.name}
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
          <Button onClick={() => setImportOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Import Agent
          </Button>
        </div>
      </div>

      {/* CLI Reference - Enhanced */}
      <CLICommandsCard
        title="CLI Commands"
        description="Equivalent ADK CLI commands for agent management"
        categories={agentCommands}
        docsUrl={CLI_DOCS_URLS.agents}
      />

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search agents..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[130px]">
            <Filter className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="live">Live</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="disabled">Disabled</SelectItem>
          </SelectContent>
        </Select>
        <Select value={kindFilter} onValueChange={setKindFilter}>
          <SelectTrigger className="w-[130px]">
            <Tag className="mr-2 h-4 w-4" />
            <SelectValue placeholder="Kind" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Kinds</SelectItem>
            <SelectItem value="native">Native</SelectItem>
            <SelectItem value="external">External</SelectItem>
            <SelectItem value="assistant">Assistant</SelectItem>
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
                Failed to load agents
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

      {/* Agents Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>All Agents</CardTitle>
              <CardDescription>
                {isLoading
                  ? "Loading agents..."
                  : `${filteredAgents.length} agent${filteredAgents.length !== 1 ? "s" : ""} found`}
              </CardDescription>
            </div>

            {/* Bulk Actions */}
            {selectedAgentIds.size > 0 && (
              <div className="flex items-center gap-3 px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg">
                <Badge variant="secondary" className="font-mono">
                  {selectedAgentIds.size} selected
                </Badge>
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => setBulkDeleteOpen(true)}
                  disabled={isBulkDeleting}
                >
                  {isBulkDeleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Selected
                    </>
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={deselectAllAgents}
                >
                  Clear
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <TableSkeleton rows={8} columns={8} />
          ) : (
            <Table className="table-fixed">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[3%]">
                    <Checkbox
                      checked={filteredAgents.length > 0 && selectedAgentIds.size === filteredAgents.length}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          selectAllAgents();
                        } else {
                          deselectAllAgents();
                        }
                      }}
                      aria-label="Select all"
                    />
                  </TableHead>
                  <TableHead className="w-[21%]">
                    <SortableHeader
                      column="name"
                      label="Name"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead className="w-[11%]">
                    <SortableHeader
                      column="llm"
                      label="LLM"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead className="w-[6%]">
                    <SortableHeader
                      column="tools"
                      label="Tools"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead className="w-[5%]">KB</TableHead>
                  <TableHead className="w-[13%]">Features</TableHead>
                  <TableHead className="w-[10%]">
                    <SortableHeader
                      column="status"
                      label="Status"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead className="w-[10%]">
                    <SortableHeader
                      column="updated"
                      label="Updated"
                      sortConfig={sortConfig}
                      onSort={handleSort}
                    />
                  </TableHead>
                  <TableHead className="w-[5%]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAgents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8">
                      <p className="text-muted-foreground">
                        {agents?.length === 0
                          ? "No agents found in this instance"
                          : "No agents match your filters"}
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAgents.map((agent) => (
                    <TableRow
                      key={agent.id}
                      className={`cursor-pointer hover:bg-muted/50 ${selectedAgentIds.has(agent.id) ? 'bg-primary/5' : ''}`}
                      onClick={() => handleViewDetails(agent)}
                    >
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={selectedAgentIds.has(agent.id)}
                          onCheckedChange={() => toggleSelectAgent(agent.id)}
                          aria-label={`Select ${agent.displayName || agent.name}`}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded-md bg-primary/10 flex-shrink-0">
                            <Bot className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-medium truncate">
                              {agent.displayName || agent.name}
                            </p>
                            {agent.description && (
                              <p className="text-xs text-muted-foreground truncate">
                                {agent.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="overflow-hidden">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger className="block w-full">
                              <Badge variant="secondary" className="font-mono text-[10px] inline-block max-w-[100px] truncate">
                                {(() => {
                                  const model = agent.llm || agent.llmConfig?.model || '';
                                  // Extract model name from path like "virtual-model/openai/gpt-4.1-nano"
                                  const parts = model.split('/');
                                  const modelName = parts[parts.length - 1] || 'default';
                                  // Shorten long model names (e.g., llama-3-2-90b-vision-instruct -> llama-3-2-90b)
                                  if (modelName.length > 15) {
                                    const shortParts = modelName.split('-').slice(0, 4);
                                    return shortParts.join('-');
                                  }
                                  return modelName;
                                })()}
                              </Badge>
                            </TooltipTrigger>
                            <TooltipContent>
                              {agent.llm || agent.llmConfig?.model || 'Default model'}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <Wrench className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm">{agent.tools?.length || 0}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-sm">{agent.knowledge_base?.length || 0}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 flex-wrap">
                          {agent.chat_with_docs?.enabled && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="outline" className="text-[10px] px-1 py-0">
                                    <MessageSquare className="h-3 w-3" />
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>Chat with Docs enabled</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          {agent.collaborators && agent.collaborators.length > 0 && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="outline" className="text-[10px] px-1 py-0">
                                    <Users className="h-3 w-3 mr-0.5" />
                                    {agent.collaborators.length}
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>{agent.collaborators.length} collaborators</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          {agent.grounding?.enabled && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="outline" className="text-[10px] px-1 py-0">
                                    <Sparkles className="h-3 w-3" />
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>Grounding enabled</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          {agent.context_access_enabled && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <Badge variant="outline" className="text-[10px] px-1 py-0">
                                    <Globe className="h-3 w-3" />
                                  </Badge>
                                </TooltipTrigger>
                                <TooltipContent>Context access enabled</TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(agent)}</TableCell>
                      <TableCell>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger className="text-sm text-muted-foreground">
                              {formatRelativeTime(agent.updated_at || agent.updatedAt || agent.created_on || agent.createdOn)}
                            </TooltipTrigger>
                            <TooltipContent>
                              {(agent.updated_at || agent.updatedAt || agent.created_on || agent.createdOn)
                                ? new Date(agent.updated_at || agent.updatedAt || agent.created_on || agent.createdOn!).toLocaleString()
                                : "Unknown"}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => {
                              setChatAgent(agent);
                              setChatOpen(true);
                            }}>
                              <MessageSquare className="mr-2 h-4 w-4" />
                              Chat
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleViewDetails(agent)}>
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleViewYaml(agent)}>
                              <FileCode className="mr-2 h-4 w-4" />
                              View YAML
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => navigator.clipboard.writeText(agent.name)}
                            >
                              <Copy className="mr-2 h-4 w-4" />
                              Copy Name
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleExport(agent)}>
                              <Download className="mr-2 h-4 w-4" />
                              Export
                            </DropdownMenuItem>
                            {(!agent.kind || agent.kind === 'native') && (
                              <>
                                <DropdownMenuSeparator />
                                {agent.status === 'live' ? (
                                  <DropdownMenuItem onClick={() => handleUndeploy(agent)}>
                                    <CircleOff className="mr-2 h-4 w-4" />
                                    Undeploy
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem onClick={() => handleDeploy(agent)}>
                                    <Rocket className="mr-2 h-4 w-4" />
                                    Deploy to Live
                                  </DropdownMenuItem>
                                )}
                              </>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                              className="text-red-600"
                              onClick={() => handleDeleteClick(agent)}
                            >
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

      {/* Agent Details Sheet */}
      <AgentDetailSheet
        agent={selectedAgent}
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        toolsMapById={toolsMapById}
        toolsMapByName={toolsMapByName}
        knowledgeBasesMap={knowledgeBasesMap}
        isLoadingKnowledgeBases={isLoadingKBs}
        onDelete={handleDeleteClick}
        onDeploy={handleDeploy}
        onUndeploy={handleUndeploy}
        onExport={handleExport}
        onExportCLI={handleExportCLI}
        onViewYaml={handleViewYaml}
        onCompare={handleCompare}
        isDeploying={isDeploying}
        isExporting={isExporting}
        isLocalEnv={isLocalEnv || false}
      />

      {/* Cross-Environment Compare Dialog */}
      {compareAgent && (
        <CrossEnvCompare
          open={compareOpen}
          onOpenChange={setCompareOpen}
          resourceType="agent"
          resourceName={compareAgent.name}
          resourceDisplayName={compareAgent.displayName || compareAgent.name}
        />
      )}

      {/* Import Agent Dialog */}
      {activeEnv && (
        <ImportAgentDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          onSuccess={() => {
            invalidateAgentsCache();
            refetch();
          }}
          activeEnv={activeEnv}
        />
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Agent</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{agentToDelete?.displayName || agentToDelete?.name}&quot;?
              This action cannot be undone.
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

      {/* Bulk Delete Confirmation Dialog */}
      <AlertDialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Multiple Agents</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {selectedAgentIds.size} agent{selectedAgentIds.size !== 1 ? 's' : ''}?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBulkDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDelete}
              disabled={isBulkDeleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isBulkDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting {selectedAgentIds.size}...
                </>
              ) : (
                `Delete ${selectedAgentIds.size} Agent${selectedAgentIds.size !== 1 ? 's' : ''}`
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* YAML Editor Dialog */}
      <YamlEditor
        open={yamlEditorOpen}
        onOpenChange={setYamlEditorOpen}
        title={`${yamlAgent?.displayName || yamlAgent?.name || 'Agent'} Configuration`}
        description="View agent configuration in YAML format"
        yaml={yamlContent}
        isLoading={isLoadingYaml}
        error={yamlError}
        readOnly={true}
        onRefresh={handleRefreshYaml}
        fileName={`${yamlAgent?.name || 'agent'}.yaml`}
      />

      {/* Chat Sheet */}
      <Sheet open={chatOpen} onOpenChange={setChatOpen}>
        <SheetContent side="right" className="w-[500px] sm:max-w-[500px] p-0">
          {chatAgent && (
            <AgentChat
              key={chatAgent.id} // Force remount when agent changes
              agentId={chatAgent.id}
              agentName={chatAgent.name}
              agentDisplayName={chatAgent.displayName}
              agentModel={chatAgent.llmConfig?.model}
              className="h-full"
            />
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
