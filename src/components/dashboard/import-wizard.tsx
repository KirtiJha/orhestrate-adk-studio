/**
 * Import Wizard Component
 * 
 * A multi-step wizard for importing ADK components with dependency validation
 * and proper import ordering.
 * 
 * Steps:
 * 1. Review selected components
 * 2. Validate dependencies
 * 3. Review import order
 * 4. Import with progress
 */

"use client";

import { useState, useCallback, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  AlertCircle,
  ArrowRight,
  Bot,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  Link2,
  Loader2,
  Package,
  TriangleAlert,
  Wrench,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useActivityStore, ComponentType as ActivityComponentType } from "@/lib/store/activity-store";
import { useImportStore } from "@/lib/store";
import type {
  RepositoryComponent,
  ImportValidationResult,
} from "@/types/orchestrate";

interface ImportWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  components: RepositoryComponent[];
  repositoryPath: string;
  activeEnv: {
    url: string;
    apiKey: string;
    type?: string;
  };
  onImportComplete?: (results: ImportResult[]) => void;
}

interface ImportResult {
  componentName: string;
  componentType: string;
  success: boolean;
  message?: string;
  error?: string;
}

type WizardStep = "review" | "validate" | "order" | "import" | "complete";

const typeIcons = {
  connection: Link2,
  tool: Wrench,
  toolkit: Package,
  agent: Bot,
};

const typeColors = {
  connection: "text-orange-500",
  tool: "text-blue-500",
  toolkit: "text-green-500",
  agent: "text-purple-500",
};

const typeBgColors = {
  connection: "bg-orange-500/10",
  tool: "bg-blue-500/10",
  toolkit: "bg-green-500/10",
  agent: "bg-purple-500/10",
};

// Reusable collapsible section component
function CollapsibleSection({
  title,
  count,
  icon,
  defaultOpen = false,
  children,
}: {
  title: string;
  count: number;
  icon: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <button className="flex items-center gap-2 w-full p-2 rounded-lg hover:bg-muted/50 transition-colors">
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${isOpen ? '' : '-rotate-90'}`} />
          {icon}
          <span className="font-medium flex-1 text-left">{title}</span>
          <Badge variant="secondary">{count}</Badge>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pl-6 pt-1">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

// Expandable item component for showing component details
function ExpandableItem({ item }: { item: RepositoryComponent }) {
  const [isOpen, setIsOpen] = useState(false);
  
  const hasDetails = item.description || 
    (item.dependencies && item.dependencies.length > 0) ||
    item.toolKind || item.agentStyle || item.toolkitKind || item.connectionKind ||
    item.llm || item.agentTools?.length || item.agentToolkits?.length;

  if (!hasDetails) {
    // If no details, render as plain item
    return (
      <div className="flex items-center gap-2 text-sm py-1.5 px-2 rounded hover:bg-muted/50">
        <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0 opacity-30" />
        <span className="flex-1 truncate">{item.displayName || item.name}</span>
        {item.dependencies && item.dependencies.length > 0 && (
          <Badge variant="outline" className="text-xs shrink-0">
            {item.dependencies.length} deps
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <button className="flex items-center gap-2 w-full text-sm py-1.5 px-2 rounded hover:bg-muted/50 transition-colors">
          <ChevronRight className={`h-3 w-3 text-muted-foreground shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
          <span className="flex-1 truncate text-left">{item.displayName || item.name}</span>
          {item.dependencies && item.dependencies.length > 0 && (
            <Badge variant="outline" className="text-xs shrink-0">
              {item.dependencies.length} deps
            </Badge>
          )}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="pl-5 pr-2 pb-2 pt-1">
        <div className="space-y-2 text-xs text-muted-foreground border-l-2 border-muted pl-3">
          {/* Description */}
          {item.description && (
            <p className="leading-relaxed">{item.description}</p>
          )}
          
          {/* Type-specific details */}
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {/* Tool details */}
            {item.toolKind && (
              <span>Kind: <span className="text-foreground">{item.toolKind}</span></span>
            )}
            {item.toolConnection && (
              <span>Connection: <span className="text-foreground">{item.toolConnection}</span></span>
            )}
            
            {/* Agent details */}
            {item.agentStyle && (
              <span>Style: <span className="text-foreground">{item.agentStyle}</span></span>
            )}
            {item.llm && (
              <span>LLM: <span className="text-foreground">{item.llm}</span></span>
            )}
            
            {/* Toolkit details */}
            {item.toolkitKind && (
              <span>Kind: <span className="text-foreground">{item.toolkitKind}</span></span>
            )}
            {item.toolkitToolsCount !== undefined && (
              <span>Tools: <span className="text-foreground">{item.toolkitToolsCount}</span></span>
            )}
            
            {/* Connection details */}
            {item.connectionKind && (
              <span>Kind: <span className="text-foreground">{item.connectionKind}</span></span>
            )}
            {item.connectionType && (
              <span>Type: <span className="text-foreground">{item.connectionType}</span></span>
            )}
          </div>
          
          {/* Agent tools and toolkits */}
          {item.agentTools && item.agentTools.length > 0 && (
            <div>
              <span>Tools: </span>
              <span className="text-foreground">{item.agentTools.join(', ')}</span>
            </div>
          )}
          {item.agentToolkits && item.agentToolkits.length > 0 && (
            <div>
              <span>Toolkits: </span>
              <span className="text-foreground">{item.agentToolkits.join(', ')}</span>
            </div>
          )}
          
          {/* Dependencies */}
          {item.dependencies && item.dependencies.length > 0 && (
            <div>
              <span className="font-medium">Dependencies:</span>
              <ul className="mt-1 space-y-0.5">
                {item.dependencies.map((dep, i) => (
                  <li key={i} className="flex items-center gap-1">
                    <span className="text-foreground">{dep.name}</span>
                    <span className="text-muted-foreground/70">({dep.type})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function ImportWizard({
  open,
  onOpenChange,
  components,
  repositoryPath,
  activeEnv,
  onImportComplete,
}: ImportWizardProps) {
  const [step, setStep] = useState<WizardStep>("review");
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<ImportValidationResult | null>(null);
  const [importResults, setImportResults] = useState<ImportResult[]>([]);
  const [currentImportIndex, setCurrentImportIndex] = useState(0);
  // Track conflict actions: componentName -> 'replace' | 'skip'
  const [conflictActions, setConflictActions] = useState<Record<string, 'replace' | 'skip'>>({});
  // Track current import session ID
  const [sessionId, setSessionId] = useState<string | null>(null);

  // Activity logging (general activity log)
  const addActivity = useActivityStore((state) => state.addActivity);
  
  // Import history logging (dedicated import history page)
  const startImportSession = useImportStore((state) => state.startSession);
  const endImportSession = useImportStore((state) => state.endSession);
  const addImportActivity = useImportStore((state) => state.addActivity);

  // Helper to map component type to activity component type
  const mapComponentType = (type: string): ActivityComponentType => {
    const typeMap: Record<string, ActivityComponentType> = {
      connection: 'connection',
      tool: 'tool',
      toolkit: 'toolkit',
      agent: 'agent',
    };
    return typeMap[type] || 'tool';
  };
  
  // Helper to map to import activity component type
  const mapImportComponentType = (type: string): 'agent' | 'tool' | 'toolkit' | 'connection' => {
    const typeMap: Record<string, 'agent' | 'tool' | 'toolkit' | 'connection'> = {
      connection: 'connection',
      tool: 'tool',
      toolkit: 'toolkit',
      agent: 'agent',
    };
    return typeMap[type] || 'tool';
  };

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setStep("review");
      setValidationResult(null);
      setImportResults([]);
      setCurrentImportIndex(0);
      setConflictActions({});
      setSessionId(null);
    }
  }, [open]);

  // Group components by type for display
  const groupedComponents = {
    connection: components.filter((c) => c.type === "connection"),
    tool: components.filter((c) => c.type === "tool"),
    toolkit: components.filter((c) => c.type === "toolkit"),
    agent: components.filter((c) => c.type === "agent"),
  };

  // Validate dependencies
  const handleValidate = useCallback(async () => {
    setIsValidating(true);
    try {
      const response = await fetch("/api/repositories/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
          "x-orchestrate-deployment": activeEnv.type || "local",
        },
        body: JSON.stringify({
          components,
          repositoryPath,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setValidationResult(data.data);
        setStep("validate");
      } else {
        toast.error("Validation failed", {
          description: data.error || "Could not validate components",
        });
      }
    } catch (error) {
      toast.error("Validation error", {
        description: error instanceof Error ? error.message : "Unknown error",
      });
    } finally {
      setIsValidating(false);
    }
  }, [components, repositoryPath, activeEnv]);

  // Import a single component
  // For local environments, use CLI-based import
  const importComponent = async (component: RepositoryComponent, conflictAction?: 'replace' | 'skip'): Promise<ImportResult> => {
    const isLocalEnv = activeEnv.type === 'local' || activeEnv.url?.includes('localhost');
    const endpoint = isLocalEnv ? "/api/repositories/import-cli" : "/api/repositories/import";
    const startTime = Date.now();
    
    // Get repository name from path
    const repoName = repositoryPath.split('/').pop() || 'Unknown Repository';
    
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-orchestrate-endpoint": activeEnv.url,
          "x-orchestrate-apikey": activeEnv.apiKey,
          "x-orchestrate-deployment": activeEnv.type || "local",
        },
        body: JSON.stringify({
          component,
          repositoryPath,
          conflictAction,
        }),
      });

      const data = await response.json();
      const duration = Date.now() - startTime;
      
      // Log to general activity log
      addActivity({
        type: 'import',
        componentType: mapComponentType(component.type),
        componentName: component.name,
        status: data.success ? 'success' : 'error',
        message: data.message,
        error: data.error,
        details: { 
          path: component.path,
          repository: repositoryPath,
        },
      });
      
      // Log to import history
      addImportActivity({
        componentName: component.name,
        componentType: mapImportComponentType(component.type),
        componentPath: component.path,
        repositoryName: repoName,
        repositoryPath: repositoryPath,
        instanceName: activeEnv.type || 'local',
        instanceEndpoint: activeEnv.url,
        environment: 'draft',
        status: data.success ? 'success' : 'error',
        message: data.message,
        error: data.error,
        details: data.details,
        duration,
      });

      return {
        componentName: component.name,
        componentType: component.type,
        success: data.success,
        message: data.message,
        error: data.error,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMsg = error instanceof Error ? error.message : "Import failed";
      
      // Log to general activity log
      addActivity({
        type: 'import',
        componentType: mapComponentType(component.type),
        componentName: component.name,
        status: 'error',
        error: errorMsg,
        details: { 
          path: component.path,
          repository: repositoryPath,
        },
      });
      
      // Log to import history
      addImportActivity({
        componentName: component.name,
        componentType: mapImportComponentType(component.type),
        componentPath: component.path,
        repositoryName: repoName,
        repositoryPath: repositoryPath,
        instanceName: activeEnv.type || 'local',
        instanceEndpoint: activeEnv.url,
        environment: 'draft',
        status: 'error',
        error: errorMsg,
        duration,
      });

      return {
        componentName: component.name,
        componentType: component.type,
        success: false,
        error: errorMsg,
      };
    }
  };

  // Execute import in order
  const handleImport = useCallback(async () => {
    if (!validationResult) return;

    setStep("import");
    const results: ImportResult[] = [];

    // Get components that can be imported (not blocked and not skipped)
    const importableItems = validationResult.importOrder.filter(
      (item) => item.status !== "blocked" && conflictActions[item.component.name] !== 'skip'
    );
    
    // Start an import session for history tracking
    const instanceName = activeEnv.type || 'local';
    const newSessionId = startImportSession(instanceName, activeEnv.url, importableItems.length);
    setSessionId(newSessionId);

    for (let i = 0; i < importableItems.length; i++) {
      setCurrentImportIndex(i);
      const item = importableItems[i];
      // Get the conflict action for this component
      const conflictAction = item.existsInEnvironment ? conflictActions[item.component.name] : undefined;
      const result = await importComponent(item.component, conflictAction);
      results.push(result);
      setImportResults([...results]);

      // Small delay between imports to avoid rate limiting
      if (i < importableItems.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

    // Add skipped components to results
    const skippedItems = validationResult.importOrder.filter(
      (item) => conflictActions[item.component.name] === 'skip'
    );
    for (const item of skippedItems) {
      results.push({
        componentName: item.component.name,
        componentType: item.component.type,
        success: true,
        message: `Skipped - already exists in environment`,
      });
    }
    
    // End the import session
    endImportSession(newSessionId);

    setStep("complete");

    const successCount = results.filter((r) => r.success).length;
    const failCount = results.filter((r) => !r.success).length;

    if (failCount === 0) {
      toast.success("Import complete", {
        description: `Successfully imported ${successCount} components`,
      });
    } else {
      toast.warning("Import completed with errors", {
        description: `${successCount} succeeded, ${failCount} failed`,
      });
    }

    onImportComplete?.(results);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validationResult, repositoryPath, activeEnv, onImportComplete, conflictActions, startImportSession, endImportSession]);

  // Render step content
  const renderStepContent = () => {
    switch (step) {
      case "review":
        return (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Review the components you&apos;ve selected for import. They will be
              imported in the correct order based on their dependencies.
            </p>

            <div className="space-y-2">
              {(Object.keys(groupedComponents) as Array<keyof typeof groupedComponents>).map(
                (type) => {
                  const items = groupedComponents[type];
                  if (items.length === 0) return null;
                  const Icon = typeIcons[type];

                  return (
                    <CollapsibleSection
                      key={type}
                      title={`${type.charAt(0).toUpperCase() + type.slice(1)}s`}
                      count={items.length}
                      icon={<Icon className={`h-4 w-4 ${typeColors[type]}`} />}
                      defaultOpen={true}
                    >
                      <div className="space-y-0.5">
                        {items.map((item) => (
                          <ExpandableItem key={item.path} item={item} />
                        ))}
                      </div>
                    </CollapsibleSection>
                  );
                }
              )}
            </div>

            <div className="flex items-start gap-2 p-3 rounded-lg bg-blue-500/5 border border-blue-500/10">
              <AlertCircle className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
              <div className="text-xs">
                <p className="font-medium text-blue-700 dark:text-blue-400">
                  Import Order
                </p>
                <p className="text-muted-foreground">
                  Components will be imported in this order: Connections → Tools
                  → Toolkits → Agents
                </p>
              </div>
            </div>
          </div>
        );

      case "validate":
        if (!validationResult) return null;

        return (
          <div className="space-y-4">
              {validationResult.canImport ? (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-green-500/5 border border-green-500/10">
                  <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                  <div className="text-xs">
                    <p className="font-medium text-green-700 dark:text-green-400">
                      Ready to Import
                    </p>
                    <p className="text-muted-foreground">
                      All dependencies are satisfied. You can proceed with the import.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/5 border border-red-500/10">
                  <XCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
                <div className="text-xs">
                  <p className="font-medium text-red-700 dark:text-red-400">
                    Missing Dependencies
                  </p>
                  <p className="text-muted-foreground">
                    Some components have missing dependencies and cannot be
                    imported.
                  </p>
                </div>
              </div>
            )}

            {/* Missing Dependencies */}
            {validationResult.missingDependencies.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium text-sm">Missing Dependencies</h4>
                <div className="space-y-2">
                  {validationResult.missingDependencies.map((dep, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 p-2 rounded-lg bg-muted/50 text-sm"
                    >
                      <TriangleAlert className="h-4 w-4 text-yellow-500 mt-0.5 shrink-0" />
                      <div>
                        <p>
                          <span className="font-medium">{dep.componentName}</span>{" "}
                          <span className="text-muted-foreground">
                            ({dep.componentType})
                          </span>{" "}
                          requires{" "}
                          <span className="font-medium">{dep.dependencyName}</span>{" "}
                          <span className="text-muted-foreground">
                            ({dep.dependencyType})
                          </span>
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {dep.suggestion}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Conflicts - Components that already exist */}
            {validationResult.conflicts && validationResult.conflicts.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <h4 className="font-medium text-sm">Existing Components</h4>
                  <Badge variant="outline" className="text-xs">
                    {validationResult.conflicts.length} conflicts
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  These components already exist in your environment. Choose what to do with each:
                </p>
                <div className="space-y-2">
                  {validationResult.conflicts.map((conflict, index) => {
                    const Icon = typeIcons[conflict.componentType as keyof typeof typeIcons];
                    const action = conflictActions[conflict.componentName];
                    return (
                      <div
                        key={`${conflict.componentType}-${conflict.componentName}-${index}`}
                        className="flex items-center gap-3 p-2 rounded-lg bg-amber-500/5 border border-amber-500/10"
                      >
                        <div className={`p-1 rounded ${typeBgColors[conflict.componentType as keyof typeof typeBgColors]}`}>
                          <Icon className={`h-3 w-3 ${typeColors[conflict.componentType as keyof typeof typeColors]}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="text-sm font-medium">{conflict.componentName}</span>
                          <span className="text-xs text-muted-foreground ml-2">
                            ({conflict.componentType})
                          </span>
                        </div>
                        <div className="flex gap-1.5 shrink-0">
                          <Button
                            size="sm"
                            variant={action === 'replace' ? 'default' : 'outline'}
                            className="h-7 text-xs px-2"
                            onClick={() => setConflictActions(prev => ({
                              ...prev,
                              [conflict.componentName]: 'replace'
                            }))}
                          >
                            Replace
                          </Button>
                          <Button
                            size="sm"
                            variant={action === 'skip' ? 'secondary' : 'outline'}
                            className="h-7 text-xs px-2"
                            onClick={() => setConflictActions(prev => ({
                              ...prev,
                              [conflict.componentName]: 'skip'
                            }))}
                          >
                            Skip
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-7"
                    onClick={() => {
                      const actions: Record<string, 'replace' | 'skip'> = {};
                      validationResult.conflicts.forEach(c => {
                        actions[c.componentName] = 'replace';
                      });
                      setConflictActions(prev => ({ ...prev, ...actions }));
                    }}
                  >
                    Replace All
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-7"
                    onClick={() => {
                      const actions: Record<string, 'replace' | 'skip'> = {};
                      validationResult.conflicts.forEach(c => {
                        actions[c.componentName] = 'skip';
                      });
                      setConflictActions(prev => ({ ...prev, ...actions }));
                    }}
                  >
                    Skip All
                  </Button>
                </div>
              </div>
            )}

            {/* Warnings */}
            {validationResult.warnings.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium text-sm">Warnings</h4>
                <div className="space-y-1">
                  {validationResult.warnings.map((warning, i) => (
                    <p key={i} className="text-xs text-muted-foreground">
                      • {warning}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {/* Import Order Preview */}
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Import Order</h4>
              <div className="space-y-2">
                {validationResult.importOrder.map((item, i) => {
                  const Icon = typeIcons[item.component.type];
                  const conflictAction = conflictActions[item.component.name];
                  const isSkipped = conflictAction === 'skip';
                  const isReplacing = item.existsInEnvironment && conflictAction === 'replace';
                  
                  return (
                    <div
                      key={item.component.path}
                      className={`flex items-start gap-3 p-2 rounded-lg ${
                        item.status === "blocked"
                          ? "bg-red-500/5 border border-red-500/10"
                          : isSkipped
                          ? "bg-muted/30 opacity-60"
                          : item.existsInEnvironment
                          ? "bg-amber-500/5 border border-amber-500/10"
                          : "bg-muted/50"
                      }`}
                    >
                      <span className="text-xs text-muted-foreground w-5 pt-0.5 shrink-0">
                        {i + 1}.
                      </span>
                      <div className={`p-1 rounded shrink-0 ${typeBgColors[item.component.type]}`}>
                        <Icon className={`h-3 w-3 ${typeColors[item.component.type]}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className={`text-sm block truncate ${isSkipped ? 'line-through' : ''}`}>
                          {item.component.displayName || item.component.name}
                        </span>
                        {item.status === "blocked" ? (
                          <Badge variant="destructive" className="text-xs mt-1">
                            Blocked
                          </Badge>
                        ) : isSkipped ? (
                          <Badge variant="secondary" className="text-xs mt-1">
                            Skipped
                          </Badge>
                        ) : isReplacing ? (
                          <Badge variant="outline" className="text-xs mt-1 border-amber-500/50 text-amber-600">
                            Will Replace
                          </Badge>
                        ) : item.existsInEnvironment && !conflictAction ? (
                          <Badge variant="outline" className="text-xs mt-1 border-amber-500/50 text-amber-600">
                            ⚠️ Exists - Choose Action
                          </Badge>
                        ) : item.dependsOn.length > 0 ? (
                          <span className="text-xs text-muted-foreground mt-1 block">
                            After: {item.dependsOn.join(", ")}
                          </span>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="text-xs mt-1 bg-green-500/10 text-green-600"
                          >
                            Ready
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );

      case "import":
        if (!validationResult) return null;

        const importableItems = validationResult.importOrder.filter(
          (item) => item.status !== "blocked"
        );
        const progress = (currentImportIndex / importableItems.length) * 100;

        return (
          <div className="space-y-4">
            <div className="text-center py-4">
              <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
              <p className="mt-4 font-medium">Importing Components...</p>
              <p className="text-sm text-muted-foreground mt-1">
                {currentImportIndex + 1} of {importableItems.length}
              </p>
            </div>

            <Progress value={progress} className="h-2" />

            <ScrollArea className="h-[200px]">
              <div className="space-y-2 pr-4">
                {importableItems.map((item, i) => {
                  const result = importResults.find(
                    (r) => r.componentName === item.component.name
                  );
                  const isProcessing = i === currentImportIndex && !result;
                  const Icon = typeIcons[item.component.type];

                  return (
                    <div
                      key={item.component.path}
                      className="flex items-center gap-3 p-2 rounded-lg bg-muted/50"
                    >
                      <div className={`p-1 rounded ${typeBgColors[item.component.type]}`}>
                        <Icon className={`h-3 w-3 ${typeColors[item.component.type]}`} />
                      </div>
                      <span className="flex-1 text-sm">
                        {item.component.displayName || item.component.name}
                      </span>
                      {isProcessing ? (
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      ) : result ? (
                        result.success ? (
                          <CheckCircle className="h-4 w-4 text-green-500" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-500" />
                        )
                      ) : (
                        <div className="h-4 w-4" />
                      )}
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          </div>
        );

      case "complete":
        const successCount = importResults.filter((r) => r.success).length;
        const failCount = importResults.filter((r) => !r.success).length;

        return (
          <div className="space-y-4">
            <div className="text-center py-4">
              {failCount === 0 ? (
                <>
                  <CheckCircle className="h-12 w-12 text-green-500 mx-auto" />
                  <p className="mt-4 font-medium text-lg">Import Complete!</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Successfully imported {successCount} components
                  </p>
                </>
              ) : (
                <>
                  <TriangleAlert className="h-12 w-12 text-yellow-500 mx-auto" />
                  <p className="mt-4 font-medium text-lg">Import Completed with Errors</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {successCount} succeeded, {failCount} failed
                  </p>
                </>
              )}
            </div>

            <Separator />

            <ScrollArea className="h-[200px]">
              <div className="space-y-2 pr-4">
                {importResults.map((result) => {
                  const Icon = typeIcons[result.componentType as keyof typeof typeIcons];

                  return (
                    <div
                      key={result.componentName}
                      className={`flex items-start gap-3 p-2 rounded-lg ${
                        result.success ? "bg-green-500/5" : "bg-red-500/5"
                      }`}
                    >
                      <div
                        className={`p-1 rounded ${
                          typeBgColors[result.componentType as keyof typeof typeBgColors]
                        }`}
                      >
                        <Icon
                          className={`h-3 w-3 ${
                            typeColors[result.componentType as keyof typeof typeColors]
                          }`}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{result.componentName}</p>
                        {result.error && (
                          <p className="text-xs text-red-500 mt-0.5">{result.error}</p>
                        )}
                      </div>
                      {result.success ? (
                        <CheckCircle className="h-4 w-4 text-green-500 shrink-0" />
                      ) : (
                        <XCircle className="h-4 w-4 text-red-500 shrink-0" />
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

  // Render footer buttons based on step
  const renderFooter = () => {
    switch (step) {
      case "review":
        return (
          <>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleValidate} disabled={isValidating}>
              {isValidating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Validating...
                </>
              ) : (
                <>
                  Validate Dependencies
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </>
        );

      case "validate":
        // Check if all conflicts have been resolved
        const hasUnresolvedConflicts = validationResult?.conflicts?.some(
          c => !conflictActions[c.componentName]
        ) || false;
        const allBlocked = validationResult?.importOrder.every(i => i.status === 'blocked');
        const importableCount = validationResult?.importOrder.filter(
          i => i.status !== 'blocked' && conflictActions[i.component.name] !== 'skip'
        ).length || 0;
        
        return (
          <>
            <Button variant="outline" onClick={() => setStep("review")}>
              Back
            </Button>
            <Button
              onClick={handleImport}
              disabled={hasUnresolvedConflicts || (allBlocked && importableCount === 0)}
            >
              {hasUnresolvedConflicts ? (
                <>
                  Resolve Conflicts First
                </>
              ) : validationResult?.canImport && importableCount > 0 ? (
                <>
                  Import All ({importableCount})
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              ) : importableCount > 0 ? (
                <>
                  Import Available ({importableCount})
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              ) : (
                <>
                  Nothing to Import
                </>
              )}
            </Button>
          </>
        );

      case "import":
        return null; // No buttons during import

      case "complete":
        return (
          <Button onClick={() => onOpenChange(false)}>
            <Check className="mr-2 h-4 w-4" />
            Done
          </Button>
        );

      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader className="shrink-0">
          <DialogTitle>Import Components</DialogTitle>
          <DialogDescription>
            {step === "review" && "Review and validate components before importing"}
            {step === "validate" && "Dependency validation results"}
            {step === "import" && "Importing components to Orchestrate..."}
            {step === "complete" && "Import process completed"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto py-4 min-h-0">{renderStepContent()}</div>

        <DialogFooter className="shrink-0">{renderFooter()}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
