"use client";

import { useState, useCallback, useMemo } from "react";
import {
  GitBranch,
  FolderGit2,
  FolderOpen,
  Plus,
  Search,
  MoreHorizontal,
  Trash2,
  RefreshCw,
  Download,
  CheckCircle,
  Clock,
  Package,
  Bot,
  Wrench,
  Link2,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Info,
  FileCode,
  Settings,
  Layers,
  Copy,
  Check,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { toast } from "sonner";
import { useEnvironmentStore, useRepositoryStore } from "@/lib/store";
import { FolderBrowser, ImportWizard } from "@/components/dashboard";
import type { Repository, RepositoryComponent } from "@/types/orchestrate";

// Component type configuration
const componentTypeConfig = {
  connection: {
    icon: Link2,
    label: "Connections",
    color: "text-orange-500",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/20",
    description: "External service connections",
  },
  tool: {
    icon: Wrench,
    label: "Tools",
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
    borderColor: "border-blue-500/20",
    description: "Python and API tools",
  },
  agent: {
    icon: Bot,
    label: "Agents",
    color: "text-purple-500",
    bgColor: "bg-purple-500/10",
    borderColor: "border-purple-500/20",
    description: "AI agent configurations",
  },
  toolkit: {
    icon: Package,
    label: "Toolkits",
    color: "text-green-500",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/20",
    description: "MCP and OpenAPI toolkits",
  },
};

// Copy button component
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCopy}>
      {copied ? (
        <Check className="h-3 w-3 text-green-500" />
      ) : (
        <Copy className="h-3 w-3 text-muted-foreground" />
      )}
    </Button>
  );
}

// Component details panel
function ComponentDetails({ component }: { component: RepositoryComponent }) {
  const config = component.config as Record<string, unknown> | undefined;
  
  return (
    <div className="p-4 bg-muted/30 rounded-lg border mt-2 space-y-3">
      {/* Description */}
      {component.description && (
        <div>
          <p className="text-xs text-muted-foreground font-medium mb-1">Description</p>
          <p className="text-sm">{component.description}</p>
        </div>
      )}

      {/* Path */}
      <div>
        <p className="text-xs text-muted-foreground font-medium mb-1">File Path</p>
        <div className="flex items-center gap-2">
          <code className="text-xs bg-muted px-2 py-1 rounded flex-1 truncate">
            {component.configFile || component.path}
          </code>
          <CopyButton text={component.configFile || component.path} />
        </div>
      </div>

      {/* Type-specific details */}
      {component.type === "agent" && (
        <>
          {component.agentStyle && (
            <div className="flex items-center gap-4">
              <div>
                <p className="text-xs text-muted-foreground font-medium mb-1">Style</p>
                <Badge variant="outline" className="capitalize">{component.agentStyle}</Badge>
              </div>
              {component.llm && (
                <div>
                  <p className="text-xs text-muted-foreground font-medium mb-1">LLM</p>
                  <Badge variant="secondary" className="font-mono text-xs">{component.llm}</Badge>
                </div>
              )}
            </div>
          )}
          {component.toolsCount !== undefined && component.toolsCount > 0 && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Tools</p>
              <Badge variant="outline">{component.toolsCount} tools configured</Badge>
            </div>
          )}
          {config?.tools && Array.isArray(config.tools) && config.tools.length > 0 && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Configured Tools</p>
              <div className="flex flex-wrap gap-1">
                {(config.tools as string[]).slice(0, 5).map((tool, i) => (
                  <Badge key={i} variant="secondary" className="text-xs">{tool}</Badge>
                ))}
                {(config.tools as string[]).length > 5 && (
                  <Badge variant="outline" className="text-xs">
                    +{(config.tools as string[]).length - 5} more
                  </Badge>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {component.type === "tool" && (
        <div className="flex items-center gap-4">
          {component.toolKind && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Kind</p>
              <Badge variant="outline" className="capitalize">{component.toolKind}</Badge>
            </div>
          )}
          {component.toolConnection && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Uses Connection</p>
              <Badge variant="secondary" className="text-xs">
                <Link2 className="h-3 w-3 mr-1" />
                {component.toolConnection}
              </Badge>
            </div>
          )}
        </div>
      )}

      {component.type === "toolkit" && (
        <div className="flex items-center gap-4">
          {component.toolkitKind && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Kind</p>
              <Badge variant="outline" className="capitalize">{component.toolkitKind}</Badge>
            </div>
          )}
          {component.toolkitToolsCount !== undefined && component.toolkitToolsCount > 0 && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Tools</p>
              <Badge variant="outline">{component.toolkitToolsCount} tools</Badge>
            </div>
          )}
          {component.toolkitConnection && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Uses Connection</p>
              <Badge variant="secondary" className="text-xs">
                <Link2 className="h-3 w-3 mr-1" />
                {component.toolkitConnection}
              </Badge>
            </div>
          )}
        </div>
      )}

      {component.type === "connection" && (
        <div className="flex items-center gap-4">
          {component.connectionKind && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Kind</p>
              <Badge variant="outline" className="capitalize">{component.connectionKind}</Badge>
            </div>
          )}
          {component.connectionType && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Type</p>
              <Badge variant="outline" className="capitalize">{component.connectionType}</Badge>
            </div>
          )}
        </div>
      )}

      {/* Dependencies */}
      {component.dependencies && component.dependencies.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground font-medium mb-1">Dependencies</p>
          <div className="flex flex-wrap gap-1">
            {component.dependencies.map((dep, i) => {
              const depTypeConfig = componentTypeConfig[dep.type];
              const DepIcon = depTypeConfig.icon;
              return (
                <Badge
                  key={i}
                  variant={dep.existsInRepo ? "secondary" : "outline"}
                  className={`text-xs ${!dep.existsInRepo ? "border-yellow-500/50 text-yellow-600" : ""}`}
                >
                  <DepIcon className={`h-3 w-3 mr-1 ${depTypeConfig.color}`} />
                  {dep.name}
                  {!dep.existsInRepo && (
                    <AlertCircle className="h-3 w-3 ml-1 text-yellow-500" />
                  )}
                </Badge>
              );
            })}
          </div>
          {component.dependencies.some(d => !d.existsInRepo) && (
            <p className="text-xs text-yellow-600 mt-1">
              ⚠ Some dependencies not found in this repository
            </p>
          )}
        </div>
      )}

      {/* Version & Modified */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        {component.version && (
          <span>Version: {component.version}</span>
        )}
        {component.lastModified && (
          <span>Modified: {new Date(component.lastModified).toLocaleDateString()}</span>
        )}
      </div>
    </div>
  );
}

// Component row with collapsible details
function ComponentRow({
  component,
  isSelected,
  onToggle,
  isExpanded,
  onExpandToggle,
}: {
  component: RepositoryComponent;
  isSelected: boolean;
  onToggle: () => void;
  isExpanded: boolean;
  onExpandToggle: () => void;
}) {
  const typeConfig = componentTypeConfig[component.type];
  const Icon = typeConfig.icon;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "imported":
        return (
          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
            <CheckCircle className="h-3 w-3 mr-1" />
            Imported
          </Badge>
        );
      case "available":
        return <Badge variant="secondary">Available</Badge>;
      case "modified":
        return (
          <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
            <Clock className="h-3 w-3 mr-1" />
            Modified
          </Badge>
        );
      case "error":
        return (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge className="bg-red-500/10 text-red-500 border-red-500/20">
                  <AlertCircle className="h-3 w-3 mr-1" />
                  Error
                </Badge>
              </TooltipTrigger>
              {component.importError && (
                <TooltipContent>
                  <p className="max-w-xs">{component.importError}</p>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <Collapsible open={isExpanded} onOpenChange={onExpandToggle}>
      <div className="border rounded-lg hover:bg-muted/30 transition-colors overflow-hidden">
        <div className="flex items-center p-3 gap-3 min-w-0">
          <Checkbox
            id={component.path}
            checked={isSelected}
            onCheckedChange={onToggle}
            disabled={component.status === "imported"}
            className="shrink-0"
          />
          
          <CollapsibleTrigger asChild>
            <button className="flex-1 flex items-center gap-3 text-left min-w-0 overflow-hidden">
              <div className={`p-1.5 rounded-md shrink-0 ${typeConfig.bgColor}`}>
                <Icon className={`h-4 w-4 ${typeConfig.color}`} />
              </div>
              <div className="flex-1 min-w-0 overflow-hidden">
                <p className="font-medium truncate">
                  {component.displayName || component.name}
                </p>
                {component.description && (
                  <p className="text-xs text-muted-foreground line-clamp-1">
                    {component.description}
                  </p>
                )}
              </div>
              <ChevronRight className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
            </button>
          </CollapsibleTrigger>
          
          <div className="shrink-0">
            {getStatusBadge(component.status)}
          </div>
        </div>
        
        <CollapsibleContent>
          <ComponentDetails component={component} />
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

// Repository card with components
function RepositoryCard({
  repo,
  selectedComponents,
  onToggleComponent,
  onSelectAllOfType,
  onDeselectAllOfType,
  onSelectAll,
  onDeselectAll,
  onImport,
  onRemove,
  onRescan,
  isImporting,
}: {
  repo: Repository;
  selectedComponents: Set<string>;
  onToggleComponent: (path: string) => void;
  onSelectAllOfType: (type: string) => void;
  onDeselectAllOfType: (type: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onImport: () => void;
  onRemove: () => void;
  onRescan: () => void;
  isImporting: boolean;
}) {
  const [expandedComponents, setExpandedComponents] = useState<Set<string>>(new Set());
  const [isExpanded, setIsExpanded] = useState(true);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['connection', 'tool', 'agent', 'toolkit'])
  );

  const toggleExpand = (path: string) => {
    const newExpanded = new Set(expandedComponents);
    if (newExpanded.has(path)) {
      newExpanded.delete(path);
    } else {
      newExpanded.add(path);
    }
    setExpandedComponents(newExpanded);
  };

  const toggleSection = (type: string) => {
    const newSections = new Set(expandedSections);
    if (newSections.has(type)) {
      newSections.delete(type);
    } else {
      newSections.add(type);
    }
    setExpandedSections(newSections);
  };

  // Group components by type
  const groupedComponents = {
    connection: repo.components.filter(c => c.type === 'connection'),
    tool: repo.components.filter(c => c.type === 'tool'),
    agent: repo.components.filter(c => c.type === 'agent'),
    toolkit: repo.components.filter(c => c.type === 'toolkit'),
  };

  const selectedCount = repo.components.filter(c => selectedComponents.has(c.path)).length;
  const availableCount = repo.components.filter(c => c.status !== 'imported').length;
  const allSelected = availableCount > 0 && selectedCount === availableCount;
  const someSelected = selectedCount > 0;

  return (
    <Card className="overflow-hidden">
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-primary/10 mt-0.5">
                <FolderGit2 className="h-5 w-5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <CardTitle className="text-lg">{repo.name}</CardTitle>
                <CardDescription className="truncate mt-1">
                  {repo.path}
                </CardDescription>
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <GitBranch className="h-3.5 w-3.5" />
                    <span>{repo.branch || "main"}</span>
                  </div>
                  <Badge variant="outline" className="capitalize text-xs">
                    {repo.type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {repo.components.length} components
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="icon">
                  <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? '' : '-rotate-90'}`} />
                </Button>
              </CollapsibleTrigger>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={onRescan}>
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Rescan Repository
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-red-600" onClick={onRemove}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Remove
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {/* Component type summary badges */}
          <div className="flex flex-wrap gap-2 mt-3">
            {(Object.keys(groupedComponents) as Array<keyof typeof groupedComponents>).map((type) => {
              const count = groupedComponents[type].length;
              if (count === 0) return null;
              const config = componentTypeConfig[type];
              return (
                <Badge
                  key={type}
                  variant="outline"
                  className={`${config.bgColor} ${config.borderColor} text-xs`}
                >
                  <config.icon className={`h-3 w-3 mr-1 ${config.color}`} />
                  {count} {config.label}
                </Badge>
              );
            })}
          </div>
        </CardHeader>

        <CollapsibleContent>
          <CardContent className="pt-0 max-w-full overflow-hidden">
            {/* Action Bar with Import Order - Compact header */}
            <div className="flex items-center justify-between gap-4 py-3 mb-4 border-b">
              {/* Left side: Selection + Import Order hint */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="select-all"
                    checked={allSelected}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        onSelectAll();
                      } else {
                        onDeselectAll();
                      }
                    }}
                  />
                  <label htmlFor="select-all" className="text-sm cursor-pointer select-none">
                    {allSelected ? 'Deselect All' : someSelected ? `${selectedCount} selected` : 'Select All'}
                  </label>
                  {someSelected && !allSelected && (
                    <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={onDeselectAll}>
                      Clear
                    </Button>
                  )}
                </div>
                
                {/* Compact import order hint */}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-help">
                        <Info className="h-3.5 w-3.5 text-blue-500" />
                        <span className="hidden sm:inline">Import order: Connections → Tools → Toolkits → Agents</span>
                        <span className="sm:hidden">Order info</span>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="bottom" className="max-w-xs">
                      <p className="text-xs">Components are imported in dependency order: Connections first, then Tools, Toolkits, and finally Agents.</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </div>

              {/* Right side: Import button */}
              <Button
                onClick={onImport}
                disabled={selectedCount === 0 || isImporting}
                size="sm"
                className="shrink-0"
              >
                {isImporting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <Download className="mr-2 h-4 w-4" />
                    Import ({selectedCount})
                  </>
                )}
              </Button>
            </div>

            {/* Components by category with collapsibles */}
            <ScrollArea className="h-[420px]">
              <div className="space-y-3 pr-4">
                {(Object.keys(componentTypeConfig) as Array<keyof typeof componentTypeConfig>).map((type) => {
                  const components = groupedComponents[type];
                  if (components.length === 0) return null;
                  
                  const config = componentTypeConfig[type];
                  const Icon = config.icon;
                  const availableInType = components.filter(c => c.status !== 'imported');
                  const selectedInType = components.filter(c => selectedComponents.has(c.path));
                  const allTypeSelected = availableInType.length > 0 && 
                    availableInType.every(c => selectedComponents.has(c.path));
                  const isOpen = expandedSections.has(type);

                  return (
                    <Collapsible key={type} open={isOpen} onOpenChange={() => toggleSection(type)}>
                      <div className={`rounded-lg border ${config.borderColor} overflow-hidden`}>
                        {/* Section Header */}
                        <div className={`flex items-center justify-between p-2.5 ${config.bgColor}`}>
                          <CollapsibleTrigger asChild>
                            <button className="flex items-center gap-2 min-w-0 flex-1 text-left">
                              <ChevronRight className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                              <Icon className={`h-4 w-4 shrink-0 ${config.color}`} />
                              <span className="font-medium truncate">{config.label}</span>
                              <Badge variant="secondary" className="ml-1 shrink-0">{components.length}</Badge>
                            </button>
                          </CollapsibleTrigger>
                          
                          {availableInType.length > 0 && (
                            <div className="flex items-center gap-2 shrink-0 ml-2" onClick={e => e.stopPropagation()}>
                              <span className="text-xs text-muted-foreground whitespace-nowrap">
                                {selectedInType.length}/{availableInType.length}
                              </span>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-xs"
                                onClick={() => allTypeSelected ? onDeselectAllOfType(type) : onSelectAllOfType(type)}
                              >
                                {allTypeSelected ? 'Deselect' : 'Select All'}
                              </Button>
                            </div>
                          )}
                        </div>

                        {/* Section Content */}
                        <CollapsibleContent>
                          <div className="divide-y">
                            {components.map((component) => (
                              <ComponentRow
                                key={component.path}
                                component={component}
                                isSelected={selectedComponents.has(component.path)}
                                onToggle={() => onToggleComponent(component.path)}
                                isExpanded={expandedComponents.has(component.path)}
                                onExpandToggle={() => toggleExpand(component.path)}
                              />
                            ))}
                          </div>
                        </CollapsibleContent>
                      </div>
                    </Collapsible>
                  );
                })}
              </div>
            </ScrollArea>

            {/* Footer */}
            <div className="flex items-center justify-between mt-4 pt-3 border-t">
              <p className="text-xs text-muted-foreground">
                Last scanned: {repo.lastScanned ? new Date(repo.lastScanned).toLocaleString() : "Never"}
              </p>
              <p className="text-sm text-muted-foreground">
                {selectedCount} of {availableCount} available components selected
              </p>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

export default function RepositoriesPage() {
  // Use reactive selectors instead of getActiveEnvironment() snapshot
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );
  const {
    repositories,
    addRepository,
    removeRepository,
    selectedComponents,
    selectComponent,
    deselectComponent,
    clearSelection,
    isImporting,
    setIsImporting,
  } = useRepositoryStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [folderPath, setFolderPath] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showFolderBrowser, setShowFolderBrowser] = useState(false);
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [importingRepo, setImportingRepo] = useState<Repository | null>(null);

  // Handle folder selection from browser
  const handleFolderSelect = (path: string) => {
    setFolderPath(path);
  };

  // Filter repositories based on search
  const filteredRepositories = repositories.filter(
    (repo) =>
      repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      repo.path.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Scan a folder for ADK components
  const handleScanFolder = useCallback(async () => {
    if (!folderPath.trim()) {
      toast.error("Please enter a folder path");
      return;
    }

    setIsScanning(true);

    try {
      const response = await fetch("/api/repositories/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderPath: folderPath.trim() }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to scan folder");
      }

      // Add repository to store
      const repo: Repository = {
        id: crypto.randomUUID(),
        name: data.data.name,
        path: data.data.path,
        type: "local",
        branch: "main",
        lastScanned: new Date().toISOString(),
        components: data.data.components,
      };

      addRepository(repo);
      setShowAddDialog(false);
      setFolderPath("");
      toast.success(`Found ${repo.components.length} components`, {
        description: `Repository "${repo.name}" added successfully`,
      });
    } catch (error) {
      toast.error("Scan failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsScanning(false);
    }
  }, [folderPath, addRepository]);

  // Open import wizard for a repository
  const handleOpenImportWizard = useCallback(
    (repo: Repository) => {
      if (!activeEnv?.apiKey || selectedComponents.size === 0) return;
      setImportingRepo(repo);
      setShowImportWizard(true);
    },
    [activeEnv, selectedComponents.size]
  );

  // Handle import completion
  const handleImportComplete = useCallback(
    (results: Array<{ componentName: string; componentType: string; success: boolean }>) => {
      // Update component statuses in the repository
      if (importingRepo) {
        const updatedComponents = importingRepo.components.map((c) => {
          const result = results.find((r) => r.componentName === c.name);
          if (result) {
            return {
              ...c,
              status: result.success ? ("imported" as const) : ("error" as const),
            };
          }
          return c;
        });
        
        // Update the repository in the store (if update method exists)
        // For now, just clear selection
      }
      clearSelection();
      setShowImportWizard(false);
      setImportingRepo(null);
    },
    [importingRepo, clearSelection]
  );

  // Toggle component selection
  const toggleComponent = (componentPath: string) => {
    if (selectedComponents.has(componentPath)) {
      deselectComponent(componentPath);
    } else {
      selectComponent(componentPath);
    }
  };

  // Select all components of a type in a repo
  const selectAllOfType = (repo: Repository, type: string) => {
    repo.components
      .filter((c) => c.type === type && c.status !== "imported")
      .forEach((c) => selectComponent(c.path));
  };

  // Deselect all components of a type in a repo
  const deselectAllOfType = (repo: Repository, type: string) => {
    repo.components
      .filter((c) => c.type === type)
      .forEach((c) => deselectComponent(c.path));
  };

  // Select all components in a repo
  const selectAllInRepo = (repo: Repository) => {
    repo.components
      .filter((c) => c.status !== "imported")
      .forEach((c) => selectComponent(c.path));
  };

  // Deselect all components in a repo
  const deselectAllInRepo = (repo: Repository) => {
    repo.components.forEach((c) => deselectComponent(c.path));
  };

  if (!activeEnv?.apiKey) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Repositories</h1>
          <p className="text-muted-foreground mt-2">
            Connect and import from your local ADK repositories
          </p>
        </div>
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FolderGit2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No API Key Set</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please set an API key for your environment to import from
              repositories.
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
          <h1 className="text-3xl font-bold tracking-tight">Repositories</h1>
          <p className="text-muted-foreground mt-2">
            Import agents, tools, and toolkits from local ADK projects
          </p>
        </div>
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Repository
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FolderGit2 className="h-5 w-5" />
                Add Local Repository
              </DialogTitle>
              <DialogDescription>
                Browse or enter the path to your local ADK project folder
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <label htmlFor="folderPath" className="text-sm font-medium">
                  Folder Path
                </label>
                <div className="flex gap-2">
                  <Input
                    id="folderPath"
                    placeholder="/path/to/your/adk-project"
                    value={folderPath}
                    onChange={(e) => setFolderPath(e.target.value)}
                    className="flex-1 font-mono text-sm"
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setShowFolderBrowser(true)}
                    title="Browse folders"
                  >
                    <FolderOpen className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Click the folder icon to browse, or paste a path directly
                </p>
              </div>

              {/* Quick info */}
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <p className="text-xs font-medium">Supported structures:</p>
                <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Link2 className="h-3 w-3 text-orange-500" />
                    <span>connections/</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Wrench className="h-3 w-3 text-blue-500" />
                    <span>tools/</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Bot className="h-3 w-3 text-purple-500" />
                    <span>agents/</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Package className="h-3 w-3 text-green-500" />
                    <span>toolkits/ or toolkit.yaml</span>
                  </div>
                </div>
              </div>

              <Button
                onClick={handleScanFolder}
                disabled={isScanning || !folderPath.trim()}
                className="w-full"
              >
                {isScanning ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Scanning...
                  </>
                ) : (
                  <>
                    <Search className="mr-2 h-4 w-4" />
                    Scan for Components
                  </>
                )}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search */}
      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search repositories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* Repositories */}
      {filteredRepositories.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <FolderGit2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Repositories</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Add a local ADK project folder to discover and import agents,
              tools, and toolkits.
            </p>
            <Button onClick={() => setShowAddDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Repository
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredRepositories.map((repo) => (
            <RepositoryCard
              key={repo.id}
              repo={repo}
              selectedComponents={selectedComponents}
              onToggleComponent={toggleComponent}
              onSelectAllOfType={(type) => selectAllOfType(repo, type)}
              onDeselectAllOfType={(type) => deselectAllOfType(repo, type)}
              onSelectAll={() => selectAllInRepo(repo)}
              onDeselectAll={() => deselectAllInRepo(repo)}
              onImport={() => handleOpenImportWizard(repo)}
              onRemove={() => removeRepository(repo.id)}
              onRescan={() => {
                // TODO: Implement rescan
                toast.info("Rescan coming soon");
              }}
              isImporting={isImporting}
            />
          ))}
        </div>
      )}

      {/* Folder Browser Dialog */}
      <FolderBrowser
        open={showFolderBrowser}
        onOpenChange={setShowFolderBrowser}
        onSelect={handleFolderSelect}
        title="Select ADK Project Folder"
        description="Browse your local file system to find an ADK project folder containing agents, tools, or toolkits."
      />

      {/* Import Wizard Dialog */}
      {importingRepo && activeEnv && (
        <ImportWizard
          open={showImportWizard}
          onOpenChange={setShowImportWizard}
          components={importingRepo.components.filter(
            (c) => selectedComponents.has(c.path) && c.status !== "imported"
          )}
          repositoryPath={importingRepo.path}
          activeEnv={{
            url: activeEnv.url,
            apiKey: activeEnv.apiKey || "",
            type: activeEnv.type,
          }}
          onImportComplete={handleImportComplete}
        />
      )}
    </div>
  );
}
