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
  Package,
  Bot,
  Wrench,
  Link2,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Info,
  Settings,
  Layers,
  Copy,
  Check,
  ArrowLeftRight,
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
import { Separator } from "@/components/ui/separator";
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
import { useActivityStore } from "@/lib/store/activity-store";
import { useDashboardData } from "@/lib/hooks/use-dashboard-data";
import { FolderBrowser, ImportWizard, DiffView } from "@/components/dashboard";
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
        <div className="flex items-center gap-4 flex-wrap">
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
          {component.toolRequirementsFile && (
            <div>
              <p className="text-xs text-muted-foreground font-medium mb-1">Requirements</p>
              <Badge variant="outline" className="text-xs font-mono">
                📦 {component.toolRequirementsFile.split('/').pop()}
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
  onCompare,
  isImporting,
  isRescanning,
}: {
  repo: Repository;
  selectedComponents: Set<string>;
  onToggleComponent: (id: string) => void;
  onSelectAllOfType: (type: string) => void;
  onDeselectAllOfType: (type: string) => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onImport: () => void;
  onRemove: () => void;
  onRescan: () => void;
  onCompare: (component: RepositoryComponent) => void;
  isImporting: boolean;
  isRescanning?: boolean;
}) {
  const [expandedComponents, setExpandedComponents] = useState<Set<string>>(new Set());
  const [isExpanded, setIsExpanded] = useState(true);
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set()
  );

  const toggleComponentExpand = useCallback((componentId: string) => {
    setExpandedComponents(prev => {
      const newSet = new Set(prev);
      if (newSet.has(componentId)) {
        newSet.delete(componentId);
      } else {
        newSet.add(componentId);
      }
      return newSet;
    });
  }, []);

  const toggleSectionExpand = useCallback((type: string) => {
    setExpandedSections(prev => {
      const newSet = new Set(prev);
      if (newSet.has(type)) {
        newSet.delete(type);
      } else {
        newSet.add(type);
      }
      return newSet;
    });
  }, []);

  // Group components by type
  const groupedComponents = useMemo(() => ({
    connection: repo.components.filter(c => c.type === 'connection'),
    tool: repo.components.filter(c => c.type === 'tool'),
    agent: repo.components.filter(c => c.type === 'agent'),
    toolkit: repo.components.filter(c => c.type === 'toolkit'),
  }), [repo.components]);

  const selectedCount = repo.components.filter(c => selectedComponents.has(c.id)).length;
  const availableCount = repo.components.filter(c => c.status !== 'imported').length;
  const allSelected = availableCount > 0 && selectedCount === availableCount;
  const someSelected = selectedCount > 0;

  return (
    <Card className="overflow-hidden">
      {/* Card Header */}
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
              <div className="flex items-center gap-3 mt-2 flex-wrap">
                {/* Git branch with status */}
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <GitBranch className="h-3.5 w-3.5" />
                        <span>{repo.branch || "main"}</span>
                        {repo.hasChanges && (
                          <span className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
                        )}
                        {repo.aheadBehind && (repo.aheadBehind.ahead > 0 || repo.aheadBehind.behind > 0) && (
                          <span className="text-xs font-mono">
                            {repo.aheadBehind.ahead > 0 && `↑${repo.aheadBehind.ahead}`}
                            {repo.aheadBehind.behind > 0 && `↓${repo.aheadBehind.behind}`}
                          </span>
                        )}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="text-xs space-y-1">
                        <p>Branch: {repo.branch || "main"}</p>
                        {repo.hasChanges && <p className="text-yellow-500">• Uncommitted changes</p>}
                        {repo.aheadBehind?.ahead ? <p className="text-green-500">• {repo.aheadBehind.ahead} commit(s) ahead</p> : null}
                        {repo.aheadBehind?.behind ? <p className="text-orange-500">• {repo.aheadBehind.behind} commit(s) behind</p> : null}
                        {repo.remoteUrl && <p className="text-muted-foreground truncate max-w-[200px]">{repo.remoteUrl}</p>}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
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
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? '' : '-rotate-90'}`} />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" disabled={isRescanning}>
                  {isRescanning ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MoreHorizontal className="h-4 w-4" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={onRescan} disabled={isRescanning}>
                  <RefreshCw className={`mr-2 h-4 w-4 ${isRescanning ? 'animate-spin' : ''}`} />
                  {isRescanning ? 'Rescanning...' : 'Rescan Repository'}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-red-600" onClick={onRemove} disabled={isRescanning}>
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
                className={`${config.bgColor} ${config.borderColor} text-xs cursor-pointer hover:opacity-80`}
                onClick={() => toggleSectionExpand(type)}
              >
                <config.icon className={`h-3 w-3 mr-1 ${config.color}`} />
                {count} {config.label}
              </Badge>
            );
          })}
        </div>
      </CardHeader>

      {/* Card Content - Components */}
      {isExpanded && (
        <CardContent className="pt-0">
          {/* Action Bar */}
          <div className="flex items-center justify-between gap-4 py-3 mb-4 border-y">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`select-all-${repo.id}`}
                  checked={allSelected}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      onSelectAll();
                    } else {
                      onDeselectAll();
                    }
                  }}
                />
                <label htmlFor={`select-all-${repo.id}`} className="text-sm cursor-pointer select-none">
                  {allSelected ? 'Deselect All' : someSelected ? `${selectedCount} selected` : 'Select All'}
                </label>
                {someSelected && !allSelected && (
                  <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={onDeselectAll}>
                    Clear
                  </Button>
                )}
              </div>
              
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-help">
                      <Info className="h-3.5 w-3.5 text-blue-500" />
                      <span className="hidden sm:inline">Import order: Connections → Tools → Toolkits → Agents</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-xs">
                    <p className="text-xs">Components are imported in dependency order.</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            <Button
              onClick={onImport}
              disabled={selectedCount === 0 || isImporting}
              size="sm"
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

          {/* Components by category - No ScrollArea, show all */}
          <div className="space-y-4">
            {(Object.keys(componentTypeConfig) as Array<keyof typeof componentTypeConfig>).map((type) => {
              const components = groupedComponents[type];
              if (components.length === 0) return null;
              
              const config = componentTypeConfig[type];
              const Icon = config.icon;
              const availableInType = components.filter(c => c.status !== 'imported');
              const selectedInType = components.filter(c => selectedComponents.has(c.id));
              const allTypeSelected = availableInType.length > 0 && 
                availableInType.every(c => selectedComponents.has(c.id));
              const isSectionOpen = expandedSections.has(type);

              return (
                <div key={type} className={`rounded-lg border ${config.borderColor} overflow-hidden`}>
                  {/* Section Header */}
                  <div 
                    role="button"
                    tabIndex={0}
                    className={`w-full flex items-center justify-between p-3 ${config.bgColor} hover:opacity-90 transition-opacity cursor-pointer`}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSectionExpand(type);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSectionExpand(type);
                      }
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <ChevronRight className={`h-4 w-4 transition-transform ${isSectionOpen ? 'rotate-90' : ''}`} />
                      <Icon className={`h-4 w-4 ${config.color}`} />
                      <span className="font-medium">{config.label}</span>
                      <Badge variant="secondary" className="ml-1">{components.length}</Badge>
                    </div>
                    
                    {availableInType.length > 0 && (
                      <div 
                        className="flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-xs text-muted-foreground">
                          {selectedInType.length}/{availableInType.length}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            allTypeSelected ? onDeselectAllOfType(type) : onSelectAllOfType(type);
                          }}
                        >
                          {allTypeSelected ? 'Deselect' : 'Select All'}
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Section Content - Component List */}
                  {isSectionOpen && (
                    <div className="divide-y">
                      {components.map((component) => {
                        const isComponentExpanded = expandedComponents.has(component.id);
                        const compTypeConfig = componentTypeConfig[component.type];
                        const CompIcon = compTypeConfig.icon;
                        
                        return (
                          <div key={component.id} className="bg-background">
                            {/* Component Row */}
                            <div className="flex items-center gap-3 p-3">
                              <div onClick={(e) => e.stopPropagation()}>
                                <Checkbox
                                  id={`checkbox-${component.id}`}
                                  checked={selectedComponents.has(component.id)}
                                  onCheckedChange={() => {
                                    onToggleComponent(component.id);
                                  }}
                                  disabled={component.status === "imported"}
                                />
                              </div>
                              
                              <button 
                                type="button"
                                className="flex-1 flex items-center gap-3 text-left min-w-0"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleComponentExpand(component.id);
                                }}
                              >
                                <div className={`p-1.5 rounded-md ${compTypeConfig.bgColor}`}>
                                  <CompIcon className={`h-4 w-4 ${compTypeConfig.color}`} />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium truncate">
                                    {component.displayName || component.name}
                                  </p>
                                  {component.description && (
                                    <p className="text-xs text-muted-foreground truncate">
                                      {component.description}
                                    </p>
                                  )}
                                </div>
                                <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${isComponentExpanded ? 'rotate-90' : ''}`} />
                              </button>
                              
                              {/* Compare button for imported */}
                              {component.status === "imported" && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-7 w-7"
                                        onClick={() => onCompare(component)}
                                      >
                                        <ArrowLeftRight className="h-4 w-4" />
                                      </Button>
                                    </TooltipTrigger>
                                    <TooltipContent>Compare with deployed</TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                              
                              {/* Status Badge */}
                              <Badge 
                                variant={component.status === "imported" ? "default" : "secondary"}
                                className={component.status === "imported" ? "bg-green-500/10 text-green-500 border-green-500/20" : ""}
                              >
                                {component.status === "imported" && <CheckCircle className="h-3 w-3 mr-1" />}
                                {component.status === "imported" ? "Imported" : "Available"}
                              </Badge>
                            </div>
                            
                            {/* Component Details (Expanded) */}
                            {isComponentExpanded && (
                              <ComponentDetails component={component} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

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
      )}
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
    updateRepository,
    selectedComponents,
    selectComponent,
    deselectComponent,
    clearSelection,
    isImporting,
    setIsImporting,
  } = useRepositoryStore();

  // Get fetch functions to refresh data after import
  const {
    fetchAgents,
    fetchTools,
    fetchToolkits,
    fetchConnections,
  } = useDashboardData();

  // Activity logging
  const addActivity = useActivityStore((state) => state.addActivity);

  const [searchQuery, setSearchQuery] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [rescanningRepoId, setRescanningRepoId] = useState<string | null>(null);
  const [folderPath, setFolderPath] = useState("");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showFolderBrowser, setShowFolderBrowser] = useState(false);
  const [showImportWizard, setShowImportWizard] = useState(false);
  const [importingRepo, setImportingRepo] = useState<Repository | null>(null);

  // Diff view state
  const [showDiffView, setShowDiffView] = useState(false);
  const [diffComponent, setDiffComponent] = useState<RepositoryComponent | null>(null);
  const [localContent, setLocalContent] = useState("");
  const [remoteContent, setRemoteContent] = useState("");
  const [isLoadingDiff, setIsLoadingDiff] = useState(false);
  const [diffError, setDiffError] = useState<string | undefined>();

  // Check if connected - local environments don't need API key
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  const hasAuth = isLocalEnv || activeEnv?.apiKey;

  // Handle compare component
  const handleCompare = useCallback(async (component: RepositoryComponent) => {
    if (!activeEnv || !hasAuth) {
      toast.error("Please connect to an environment first");
      return;
    }

    setDiffComponent(component);
    setShowDiffView(true);
    setIsLoadingDiff(true);
    setDiffError(undefined);
    setLocalContent("");
    setRemoteContent("");

    try {
      // Fetch local file content
      const localResponse = await fetch("/api/repositories/file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filePath: component.configFile }),
      });

      if (!localResponse.ok) {
        throw new Error("Failed to read local file");
      }

      const localData = await localResponse.json();
      setLocalContent(localData.content || "");

      // Fetch remote content based on component type
      const exportEndpoints: Record<string, string> = {
        agent: `/api/orchestrate/agents/${component.name}/export`,
        tool: `/api/orchestrate/tools/${component.name}/export`,
        toolkit: `/api/orchestrate/toolkits/${component.name}/export`,
        connection: `/api/orchestrate/connections/${component.name}/export`,
      };

      const endpoint = exportEndpoints[component.type];
      if (endpoint) {
        const headers: Record<string, string> = {
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-deployment": activeEnv.type || "local",
        };
        
        if (activeEnv.apiKey) {
          headers["x-orchestrate-apikey"] = activeEnv.apiKey;
        }

        const remoteResponse = await fetch(endpoint, {
          headers: headers as HeadersInit,
        });

        if (remoteResponse.ok) {
          const remoteData = await remoteResponse.text();
          setRemoteContent(remoteData);
        } else {
          // Remote component might not exist or has different name
          setRemoteContent("# Component not found in remote environment");
        }
      }
    } catch (error) {
      setDiffError(error instanceof Error ? error.message : "Failed to load content for comparison");
    } finally {
      setIsLoadingDiff(false);
    }
  }, [activeEnv, hasAuth]);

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
      
      // Log scan activity
      addActivity({
        type: 'scan',
        componentType: 'repository',
        componentName: repo.name,
        status: 'success',
        message: `Found ${repo.components.length} components`,
        details: {
          path: repo.path,
          connections: repo.components.filter(c => c.type === 'connection').length,
          tools: repo.components.filter(c => c.type === 'tool').length,
          toolkits: repo.components.filter(c => c.type === 'toolkit').length,
          agents: repo.components.filter(c => c.type === 'agent').length,
        },
      });

      toast.success(`Found ${repo.components.length} components`, {
        description: `Repository "${repo.name}" added successfully`,
      });
    } catch (error) {
      // Log failed scan
      addActivity({
        type: 'scan',
        componentType: 'repository',
        componentName: folderPath.trim().split('/').pop() || 'Unknown',
        status: 'error',
        error: error instanceof Error ? error.message : "Unknown error",
        details: { path: folderPath.trim() },
      });

      toast.error("Scan failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsScanning(false);
    }
  }, [folderPath, addRepository, addActivity]);

  // Rescan an existing repository
  const handleRescan = useCallback(async (repo: Repository) => {
    setRescanningRepoId(repo.id);

    try {
      const response = await fetch("/api/repositories/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ folderPath: repo.path }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to rescan folder");
      }

      // Update repository with new scan results
      updateRepository(repo.id, {
        components: data.data.components,
        lastScanned: new Date().toISOString(),
      });

      // Log rescan activity
      addActivity({
        type: 'scan',
        componentType: 'repository',
        componentName: repo.name,
        status: 'success',
        message: `Found ${data.data.components.length} components`,
        details: {
          path: repo.path,
          connections: data.data.components.filter((c: RepositoryComponent) => c.type === 'connection').length,
          tools: data.data.components.filter((c: RepositoryComponent) => c.type === 'tool').length,
          toolkits: data.data.components.filter((c: RepositoryComponent) => c.type === 'toolkit').length,
          agents: data.data.components.filter((c: RepositoryComponent) => c.type === 'agent').length,
        },
      });

      toast.success(`Rescanned "${repo.name}"`, {
        description: `Found ${data.data.components.length} components`,
      });
    } catch (error) {
      // Log failed rescan
      addActivity({
        type: 'scan',
        componentType: 'repository',
        componentName: repo.name,
        status: 'error',
        error: error instanceof Error ? error.message : "Unknown error",
        details: { path: repo.path },
      });

      toast.error("Rescan failed", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setRescanningRepoId(null);
    }
  }, [updateRepository, addActivity]);

  // Open import wizard for a repository
  const handleOpenImportWizard = useCallback(
    (repo: Repository) => {
      if (!hasAuth || selectedComponents.size === 0) return;
      setImportingRepo(repo);
      setShowImportWizard(true);
    },
    [hasAuth, selectedComponents.size]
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
      
      // Refresh data so the imported components show up immediately
      const successfulTypes = new Set(
        results.filter(r => r.success).map(r => r.componentType)
      );
      
      if (successfulTypes.has('agent')) {
        fetchAgents({ force: true });
      }
      if (successfulTypes.has('tool')) {
        fetchTools({ force: true });
      }
      if (successfulTypes.has('toolkit')) {
        fetchToolkits({ force: true });
      }
      if (successfulTypes.has('connection')) {
        fetchConnections({ force: true });
      }
      
      clearSelection();
      setShowImportWizard(false);
      setImportingRepo(null);
    },
    [importingRepo, clearSelection, fetchAgents, fetchTools, fetchToolkits, fetchConnections]
  );

  // Toggle component selection
  const toggleComponent = (componentId: string) => {
    if (selectedComponents.has(componentId)) {
      deselectComponent(componentId);
    } else {
      selectComponent(componentId);
    }
  };

  // Select all components of a type in a repo
  const selectAllOfType = (repo: Repository, type: string) => {
    repo.components
      .filter((c) => c.type === type && c.status !== "imported")
      .forEach((c) => selectComponent(c.id));
  };

  // Deselect all components of a type in a repo
  const deselectAllOfType = (repo: Repository, type: string) => {
    repo.components
      .filter((c) => c.type === type)
      .forEach((c) => deselectComponent(c.id));
  };

  // Select all components in a repo
  const selectAllInRepo = (repo: Repository) => {
    repo.components
      .filter((c) => c.status !== "imported")
      .forEach((c) => selectComponent(c.id));
  };

  // Deselect all components in a repo
  const deselectAllInRepo = (repo: Repository) => {
    repo.components.forEach((c) => deselectComponent(c.id));
  };

  // Get all selected components with their repository info
  const getSelectedComponentsWithRepos = useMemo(() => {
    const components: Array<{ component: RepositoryComponent; repo: Repository }> = [];
    repositories.forEach((repo) => {
      repo.components.forEach((component) => {
        if (selectedComponents.has(component.id)) {
          components.push({ component, repo });
        }
      });
    });
    return components;
  }, [repositories, selectedComponents]);

  // Batch import all selected components
  const handleBatchImport = useCallback(() => {
    // Find the first repository with selected components to use for import wizard
    const firstRepoWithSelected = repositories.find((repo) =>
      repo.components.some((c) => selectedComponents.has(c.id))
    );
    
    if (firstRepoWithSelected && hasAuth) {
      setImportingRepo(firstRepoWithSelected);
      setShowImportWizard(true);
    }
  }, [repositories, selectedComponents, hasAuth]);

  // Count total selected across all repos
  const totalSelected = selectedComponents.size;
  const totalAvailable = repositories.reduce(
    (acc, repo) => acc + repo.components.filter((c) => c.status !== 'imported').length,
    0
  );

  if (!activeEnv || !hasAuth) {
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
            <h3 className="text-lg font-semibold mb-2">No Environment Connected</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Please connect to an environment to import from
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

      {/* Search and Actions */}
      <div className="flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search repositories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Batch import action bar */}
        {totalSelected > 0 && (
          <div className="flex items-center gap-3 px-4 py-2 bg-primary/5 border border-primary/20 rounded-lg">
            <Badge variant="secondary" className="font-mono">
              {totalSelected} selected
            </Badge>
            <Button
              size="sm"
              onClick={handleBatchImport}
              disabled={isImporting}
            >
              {isImporting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Download className="mr-2 h-4 w-4" />
                  Import Selected
                </>
              )}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearSelection}
            >
              Clear
            </Button>
          </div>
        )}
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
              onRescan={() => handleRescan(repo)}
              onCompare={handleCompare}
              isImporting={isImporting}
              isRescanning={rescanningRepoId === repo.id}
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
            (c) => selectedComponents.has(c.id) && c.status !== "imported"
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

      {/* Diff View Dialog */}
      <DiffView
        open={showDiffView}
        onOpenChange={setShowDiffView}
        title={`Compare: ${diffComponent?.displayName || diffComponent?.name || 'Component'}`}
        description="Compare local file with deployed version in Orchestrate"
        localContent={localContent}
        remoteContent={remoteContent}
        localLabel={diffComponent?.name || 'Local'}
        remoteLabel="Orchestrate"
        isLoading={isLoadingDiff}
        error={diffError}
        onRefresh={() => diffComponent && handleCompare(diffComponent)}
      />
    </div>
  );
}
