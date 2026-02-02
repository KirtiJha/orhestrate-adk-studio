"use client";

import { useState, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronUp,
  Home,
  Loader2,
  CheckCircle,
  FolderGit2,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DirectoryEntry {
  name: string;
  path: string;
  isDirectory: boolean;
}

interface BrowseResponse {
  success: boolean;
  data?: {
    currentPath: string;
    parentPath: string;
    directories: DirectoryEntry[];
    isAdkProject: boolean;
    homePath: string;
  };
  error?: string;
}

interface FolderBrowserProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (path: string) => void;
  title?: string;
  description?: string;
}

export function FolderBrowser({
  open,
  onOpenChange,
  onSelect,
  title = "Select Folder",
  description = "Browse and select an ADK project folder",
}: FolderBrowserProps) {
  const [currentPath, setCurrentPath] = useState<string>("");
  const [directories, setDirectories] = useState<DirectoryEntry[]>([]);
  const [isAdkProject, setIsAdkProject] = useState(false);
  const [parentPath, setParentPath] = useState<string>("");
  const [homePath, setHomePath] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualPath, setManualPath] = useState<string>("");

  const browsePath = useCallback(async (path?: string) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch("/api/filesystem/browse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path }),
      });

      const data: BrowseResponse = await response.json();

      if (!data.success || !data.data) {
        throw new Error(data.error || "Failed to browse directory");
      }

      setCurrentPath(data.data.currentPath);
      setParentPath(data.data.parentPath);
      setDirectories(data.data.directories);
      setIsAdkProject(data.data.isAdkProject);
      setHomePath(data.data.homePath);
      setManualPath(data.data.currentPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to browse");
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load initial directory when dialog opens
  useEffect(() => {
    if (open && !currentPath) {
      browsePath();
    }
  }, [open, currentPath, browsePath]);

  const handleSelect = () => {
    if (currentPath) {
      onSelect(currentPath);
      onOpenChange(false);
    }
  };

  const handleNavigate = (path: string) => {
    browsePath(path);
  };

  const handleGoUp = () => {
    if (parentPath && parentPath !== currentPath) {
      browsePath(parentPath);
    }
  };

  const handleGoHome = () => {
    browsePath(homePath || undefined);
  };

  const handleManualPathSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualPath.trim()) {
      browsePath(manualPath.trim());
    }
  };

  const pathParts = currentPath.split("/").filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl w-full flex flex-col gap-4">
        <DialogHeader className="w-full text-left">
          <DialogTitle className="flex items-center gap-2 w-full">
            <FolderGit2 className="h-5 w-5 shrink-0" />
            {title}
          </DialogTitle>
          <DialogDescription className="text-left">{description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 w-full flex-1">
          {/* Path Input */}
          <form onSubmit={handleManualPathSubmit} className="flex gap-2">
            <Input
              value={manualPath}
              onChange={(e) => setManualPath(e.target.value)}
              placeholder="Enter path or paste folder path..."
              className="flex-1 font-mono text-sm"
            />
            <Button type="submit" variant="secondary" size="sm">
              Go
            </Button>
          </form>

          {/* Navigation Toolbar */}
          <div className="flex items-center gap-2 border rounded-lg px-2 py-1.5 bg-muted/30">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleGoUp}
              disabled={!parentPath || parentPath === currentPath || isLoading}
              className="h-8 w-8"
            >
              <ChevronUp className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleGoHome}
              disabled={isLoading}
              className="h-8 w-8"
            >
              <Home className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => browsePath(currentPath)}
              disabled={isLoading}
              className="h-8 w-8"
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
            </Button>
            <div className="h-4 w-px bg-border mx-1" />
            
            {/* Breadcrumb */}
            <div className="flex-1 flex items-center gap-1 overflow-x-auto text-sm min-w-0">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => browsePath("/")}
                className="h-7 px-2 text-muted-foreground hover:text-foreground shrink-0"
              >
                /
              </Button>
              {pathParts.map((part, index) => {
                const partPath = "/" + pathParts.slice(0, index + 1).join("/");
                return (
                  <div key={partPath} className="flex items-center shrink-0">
                    <ChevronRight className="h-3 w-3 text-muted-foreground" />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => browsePath(partPath)}
                      className={cn(
                        "h-7 px-2",
                        index === pathParts.length - 1
                          ? "font-medium"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {part}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ADK Project Indicator */}
          {isAdkProject && (
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-green-500/10 border border-green-500/20">
              <CheckCircle className="h-5 w-5 text-green-500 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-green-700 dark:text-green-400">
                  ADK Project Detected
                </p>
                <p className="text-xs text-muted-foreground">
                  This folder contains ADK components (agents, tools, toolkits)
                </p>
              </div>
              <Badge variant="outline" className="text-green-600 border-green-500/30 shrink-0">
                Ready to Import
              </Badge>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 text-sm">
              {error}
            </div>
          )}

          {/* Directory List */}
          <ScrollArea className="h-[300px] rounded-lg border">
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : directories.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <Folder className="h-12 w-12 mb-2 opacity-50" />
                <p className="text-sm">No subfolders found</p>
              </div>
            ) : (
              <div className="p-1">
                {directories.map((dir) => (
                  <button
                    key={dir.path}
                    onClick={() => handleNavigate(dir.path)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left",
                      "hover:bg-accent transition-colors",
                      "focus:outline-none focus:ring-2 focus:ring-ring"
                    )}
                  >
                    <FolderOpen className="h-5 w-5 text-primary shrink-0" />
                    <span className="flex-1 truncate font-medium">{dir.name}</span>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>

          {/* Current Selection */}
          <div className="px-3 py-2.5 rounded-lg bg-muted/50 border">
            <p className="text-xs text-muted-foreground mb-1">Selected folder:</p>
            <p className="font-mono text-sm break-all">{currentPath || "None"}</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSelect} disabled={!currentPath}>
            <CheckCircle className="mr-2 h-4 w-4" />
            Select This Folder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
