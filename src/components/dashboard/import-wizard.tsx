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

  // Activity logging
  const addActivity = useActivityStore((state) => state.addActivity);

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

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setStep("review");
      setValidationResult(null);
      setImportResults([]);
      setCurrentImportIndex(0);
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
  const importComponent = async (component: RepositoryComponent): Promise<ImportResult> => {
    try {
      const response = await fetch("/api/repositories/import", {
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
        }),
      });

      const data = await response.json();
      
      // Log activity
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

      return {
        componentName: component.name,
        componentType: component.type,
        success: data.success,
        message: data.message,
        error: data.error,
      };
    } catch (error) {
      // Log failed activity
      addActivity({
        type: 'import',
        componentType: mapComponentType(component.type),
        componentName: component.name,
        status: 'error',
        error: error instanceof Error ? error.message : "Import failed",
        details: { 
          path: component.path,
          repository: repositoryPath,
        },
      });

      return {
        componentName: component.name,
        componentType: component.type,
        success: false,
        error: error instanceof Error ? error.message : "Import failed",
      };
    }
  };

  // Execute import in order
  const handleImport = useCallback(async () => {
    if (!validationResult) return;

    setStep("import");
    const results: ImportResult[] = [];

    // Get components that can be imported (not blocked)
    const importableItems = validationResult.importOrder.filter(
      (item) => item.status !== "blocked"
    );

    for (let i = 0; i < importableItems.length; i++) {
      setCurrentImportIndex(i);
      const item = importableItems[i];
      const result = await importComponent(item.component);
      results.push(result);
      setImportResults([...results]);

      // Small delay between imports to avoid rate limiting
      if (i < importableItems.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }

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
  }, [validationResult, repositoryPath, activeEnv, onImportComplete]);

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
                      <div className="space-y-1">
                        {items.map((item) => (
                          <div
                            key={item.path}
                            className="flex items-center gap-2 text-sm py-1.5 px-2 rounded hover:bg-muted/50"
                          >
                            <ChevronRight className="h-3 w-3 text-muted-foreground shrink-0" />
                            <span className="flex-1 truncate">{item.displayName || item.name}</span>
                            {item.dependencies && item.dependencies.length > 0 && (
                              <Badge variant="outline" className="text-xs shrink-0">
                                {item.dependencies.length} deps
                              </Badge>
                            )}
                          </div>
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
              <ScrollArea className="h-[200px]">
                <div className="space-y-2 pr-4">
                  {validationResult.importOrder.map((item, i) => {
                    const Icon = typeIcons[item.component.type];
                    return (
                      <div
                        key={item.component.path}
                        className={`flex items-center gap-3 p-2 rounded-lg ${
                          item.status === "blocked"
                            ? "bg-red-500/5 border border-red-500/10"
                            : "bg-muted/50"
                        }`}
                      >
                        <span className="text-xs text-muted-foreground w-5">
                          {i + 1}.
                        </span>
                        <div className={`p-1 rounded ${typeBgColors[item.component.type]}`}>
                          <Icon className={`h-3 w-3 ${typeColors[item.component.type]}`} />
                        </div>
                        <span className="flex-1 text-sm">
                          {item.component.displayName || item.component.name}
                        </span>
                        {item.status === "blocked" ? (
                          <Badge variant="destructive" className="text-xs">
                            Blocked
                          </Badge>
                        ) : item.dependsOn.length > 0 ? (
                          <Badge variant="outline" className="text-xs">
                            After: {item.dependsOn.join(", ")}
                          </Badge>
                        ) : (
                          <Badge
                            variant="secondary"
                            className="text-xs bg-green-500/10 text-green-600"
                          >
                            Ready
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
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
        return (
          <>
            <Button variant="outline" onClick={() => setStep("review")}>
              Back
            </Button>
            <Button
              onClick={handleImport}
              disabled={!validationResult?.canImport && validationResult?.importOrder.every(i => i.status === 'blocked')}
            >
              {validationResult?.canImport ? (
                <>
                  Import All
                  <ArrowRight className="ml-2 h-4 w-4" />
                </>
              ) : (
                <>
                  Import Available ({validationResult?.importOrder.filter(i => i.status !== 'blocked').length || 0})
                  <ArrowRight className="ml-2 h-4 w-4" />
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import Components</DialogTitle>
          <DialogDescription>
            {step === "review" && "Review and validate components before importing"}
            {step === "validate" && "Dependency validation results"}
            {step === "import" && "Importing components to Orchestrate..."}
            {step === "complete" && "Import process completed"}
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">{renderStepContent()}</div>

        <DialogFooter>{renderFooter()}</DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
