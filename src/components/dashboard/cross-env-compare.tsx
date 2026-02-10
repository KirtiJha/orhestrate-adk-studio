'use client';

import React, { useState, useCallback, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import {
  ArrowLeftRight,
  Loader2,
  AlertCircle,
  Check,
  Plus,
  Minus,
  RefreshCw,
  GitCompareArrows,
  Server,
  Cloud,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEnvironmentStore } from '@/lib/store/environment-store';
import type { OrchestrateEnvironment } from '@/types/orchestrate';

// ─── Types ──────────────────────────────────────────────────────────────

type ResourceType = 'agent' | 'tool' | 'toolkit' | 'connection';

interface CompareResult {
  source: {
    found: boolean;
    error: string | null;
    formatted: string;
  };
  target: {
    found: boolean;
    error: string | null;
    formatted: string;
  };
}

interface DiffLine {
  type: 'unchanged' | 'added' | 'removed';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

interface LCSMatch {
  oldIndex: number;
  newIndex: number;
}

interface CrossEnvCompareProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  resourceType: ResourceType;
  resourceName: string;
  resourceDisplayName?: string;
}

// ─── Diff Algorithm ─────────────────────────────────────────────────────

function computeLCS(oldLines: string[], newLines: string[]): LCSMatch[] {
  const m = oldLines.length;
  const n = newLines.length;

  const dp: number[][] = Array(m + 1)
    .fill(null)
    .map(() => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const lcs: LCSMatch[] = [];
  let i = m;
  let j = n;
  while (i > 0 && j > 0) {
    if (oldLines[i - 1] === newLines[j - 1]) {
      lcs.unshift({ oldIndex: i - 1, newIndex: j - 1 });
      i--;
      j--;
    } else if (dp[i - 1][j] > dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }
  return lcs;
}

function computeDiff(oldText: string, newText: string): DiffLine[] {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const result: DiffLine[] = [];
  const lcs = computeLCS(oldLines, newLines);

  let oldIdx = 0, newIdx = 0, oldLineNum = 1, newLineNum = 1;

  for (const match of lcs) {
    while (oldIdx < match.oldIndex) {
      result.push({ type: 'removed', content: oldLines[oldIdx], oldLineNumber: oldLineNum++ });
      oldIdx++;
    }
    while (newIdx < match.newIndex) {
      result.push({ type: 'added', content: newLines[newIdx], newLineNumber: newLineNum++ });
      newIdx++;
    }
    result.push({
      type: 'unchanged', content: oldLines[oldIdx],
      oldLineNumber: oldLineNum++, newLineNumber: newLineNum++,
    });
    oldIdx++;
    newIdx++;
  }

  while (oldIdx < oldLines.length) {
    result.push({ type: 'removed', content: oldLines[oldIdx], oldLineNumber: oldLineNum++ });
    oldIdx++;
  }
  while (newIdx < newLines.length) {
    result.push({ type: 'added', content: newLines[newIdx], newLineNumber: newLineNum++ });
    newIdx++;
  }
  return result;
}

// ─── Environment Icon ───────────────────────────────────────────────────

function EnvIcon({ env }: { env: OrchestrateEnvironment }) {
  if (env.type === 'local') return <Server className="h-3.5 w-3.5" />;
  return <Cloud className="h-3.5 w-3.5" />;
}

// ─── Unified Diff View ─────────────────────────────────────────────────

function UnifiedView({ diff }: { diff: DiffLine[] }) {
  const allUnchanged = diff.every(l => l.type === 'unchanged');
  if (allUnchanged) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-muted-foreground gap-2">
        <Check className="h-8 w-8 text-green-500" />
        <p className="text-sm font-medium">Configurations are identical</p>
        <p className="text-xs">No differences found between the two environments</p>
      </div>
    );
  }

  const stats = diff.reduce(
    (acc, line) => {
      if (line.type === 'added') acc.added++;
      else if (line.type === 'removed') acc.removed++;
      return acc;
    },
    { added: 0, removed: 0 }
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-4 px-2 py-1.5 bg-muted/50 rounded text-xs">
        <span className="text-green-600 flex items-center gap-1">
          <Plus className="h-3 w-3" /> {stats.added} additions
        </span>
        <span className="text-red-600 flex items-center gap-1">
          <Minus className="h-3 w-3" /> {stats.removed} deletions
        </span>
      </div>
      <ScrollArea className="h-[60vh] w-full rounded-md border bg-background">
        <pre className="text-sm font-mono">
          {diff.map((line, idx) => (
            <div
              key={idx}
              className={cn(
                'flex px-2 py-0.5 min-h-[1.5rem]',
                line.type === 'added' && 'bg-green-500/10',
                line.type === 'removed' && 'bg-red-500/10',
              )}
            >
              <span className="w-10 text-muted-foreground text-right pr-2 select-none shrink-0">
                {line.oldLineNumber || ''}
              </span>
              <span className="w-10 text-muted-foreground text-right pr-2 select-none shrink-0">
                {line.newLineNumber || ''}
              </span>
              <span className={cn(
                'w-4 text-center select-none shrink-0',
                line.type === 'added' && 'text-green-600',
                line.type === 'removed' && 'text-red-600',
              )}>
                {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
              </span>
              <span className={cn(
                'flex-1 whitespace-pre-wrap break-all',
                line.type === 'added' && 'text-green-700 dark:text-green-400',
                line.type === 'removed' && 'text-red-700 dark:text-red-400',
              )}>
                {line.content}
              </span>
            </div>
          ))}
        </pre>
      </ScrollArea>
    </div>
  );
}

// ─── Split Diff View ────────────────────────────────────────────────────

function SplitView({
  diff,
  sourceLabel,
  targetLabel,
}: {
  diff: DiffLine[];
  sourceLabel: string;
  targetLabel: string;
}) {
  const allUnchanged = diff.every(l => l.type === 'unchanged');
  if (allUnchanged) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-muted-foreground gap-2">
        <Check className="h-8 w-8 text-green-500" />
        <p className="text-sm font-medium">Configurations are identical</p>
      </div>
    );
  }

  const leftLines: (DiffLine | null)[] = [];
  const rightLines: (DiffLine | null)[] = [];

  for (const line of diff) {
    if (line.type === 'unchanged') {
      leftLines.push(line);
      rightLines.push(line);
    } else if (line.type === 'removed') {
      leftLines.push(line);
      rightLines.push(null);
    } else if (line.type === 'added') {
      leftLines.push(null);
      rightLines.push(line);
    }
  }

  const maxLen = Math.max(leftLines.length, rightLines.length);

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div className="text-xs font-medium text-muted-foreground px-2 py-1 bg-muted/50 rounded truncate">
          {sourceLabel}
        </div>
        <div className="text-xs font-medium text-muted-foreground px-2 py-1 bg-muted/50 rounded truncate">
          {targetLabel}
        </div>
      </div>
      <ScrollArea className="h-[60vh] w-full rounded-md border bg-background">
        <div className="grid grid-cols-2 divide-x">
          <pre className="text-sm font-mono">
            {leftLines.slice(0, maxLen).map((line, idx) => (
              <div key={idx} className={cn(
                'flex px-2 py-0.5 min-h-[1.5rem]',
                line?.type === 'removed' && 'bg-red-500/10',
                !line && 'bg-muted/30',
              )}>
                <span className="w-8 text-muted-foreground text-right pr-2 select-none shrink-0">
                  {line?.oldLineNumber || ''}
                </span>
                <span className={cn(
                  'flex-1 whitespace-pre-wrap break-all',
                  line?.type === 'removed' && 'text-red-700 dark:text-red-400',
                )}>
                  {line?.content || ''}
                </span>
              </div>
            ))}
          </pre>
          <pre className="text-sm font-mono">
            {rightLines.slice(0, maxLen).map((line, idx) => (
              <div key={idx} className={cn(
                'flex px-2 py-0.5 min-h-[1.5rem]',
                line?.type === 'added' && 'bg-green-500/10',
                !line && 'bg-muted/30',
              )}>
                <span className="w-8 text-muted-foreground text-right pr-2 select-none shrink-0">
                  {line?.newLineNumber || ''}
                </span>
                <span className={cn(
                  'flex-1 whitespace-pre-wrap break-all',
                  line?.type === 'added' && 'text-green-700 dark:text-green-400',
                )}>
                  {line?.content || ''}
                </span>
              </div>
            ))}
          </pre>
        </div>
      </ScrollArea>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────

export function CrossEnvCompare({
  open,
  onOpenChange,
  resourceType,
  resourceName,
  resourceDisplayName,
}: CrossEnvCompareProps) {
  const environments = useEnvironmentStore((s) => s.environments);
  const activeEnvironmentName = useEnvironmentStore((s) => s.activeEnvironmentName);

  // The current (active) env is the "source"
  const activeEnv = useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  // User picks the "target" env to compare against
  const [targetEnvName, setTargetEnvName] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<CompareResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'unified' | 'split'>('split');

  // Available target environments (all except active)
  const targetOptions = useMemo(
    () => environments.filter((e) => e.name !== activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  const targetEnv = useMemo(
    () => environments.find((e) => e.name === targetEnvName),
    [environments, targetEnvName]
  );

  const resourceLabel = resourceType.charAt(0).toUpperCase() + resourceType.slice(1);

  // Fetch comparison
  const doCompare = useCallback(async () => {
    if (!activeEnv || !targetEnv) return;

    setIsLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('/api/orchestrate/compare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resourceType,
          resourceName,
          sourceEnv: {
            url: activeEnv.url,
            apiKey: activeEnv.apiKey || '',
            type: activeEnv.type,
            name: activeEnv.name,
          },
          targetEnv: {
            url: targetEnv.url,
            apiKey: targetEnv.apiKey || '',
            type: targetEnv.type,
            name: targetEnv.name,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.error || 'Failed to compare');
        return;
      }

      setResult(data.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compare');
    } finally {
      setIsLoading(false);
    }
  }, [activeEnv, targetEnv, resourceType, resourceName]);

  // Auto-compare when target env changes
  const handleTargetChange = useCallback((name: string) => {
    setTargetEnvName(name);
    setResult(null);
    setError(null);
  }, []);

  // Compute diff from result
  const diff = useMemo(() => {
    if (!result) return null;
    if (!result.source.found && !result.target.found) return null;
    return computeDiff(
      result.source.formatted || '(not found)',
      result.target.formatted || '(not found)'
    );
  }, [result]);

  const hasChanges = diff ? diff.some((l) => l.type !== 'unchanged') : false;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[95vw] w-[1400px] max-h-[85vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <GitCompareArrows className="h-5 w-5 text-muted-foreground" />
            <DialogTitle>
              Compare {resourceLabel}: {resourceDisplayName || resourceName}
            </DialogTitle>
          </div>
          <DialogDescription>
            Compare this {resourceType} configuration between two environments
          </DialogDescription>
        </DialogHeader>

        {/* Environment Selector Bar */}
        <div className="flex items-center gap-2 p-3 bg-muted/30 rounded-lg border">
          {/* Source (active) env */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-background border text-sm font-medium shrink-0">
            {activeEnv && <EnvIcon env={activeEnv} />}
            <span>{activeEnv?.name || 'No active env'}</span>
            <Badge variant="secondary" className="text-[10px] px-1 py-0 ml-1">active</Badge>
          </div>

          <ArrowLeftRight className="h-4 w-4 text-muted-foreground shrink-0" />

          {/* Target env selector */}
          <div className="w-[220px] shrink-0">
            <Select value={targetEnvName} onValueChange={handleTargetChange}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select target env..." />
              </SelectTrigger>
              <SelectContent>
                {targetOptions.map((env) => (
                  <SelectItem key={env.name} value={env.name}>
                    <div className="flex items-center gap-2">
                      <EnvIcon env={env} />
                      <span>{env.name}</span>
                      <span className="text-xs text-muted-foreground">({env.type})</span>
                    </div>
                  </SelectItem>
                ))}
                {targetOptions.length === 0 && (
                  <div className="px-2 py-4 text-sm text-center text-muted-foreground">
                    No other environments configured.
                    <br />
                    Add environments in Settings.
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>

          {/* Compare button */}
          <Button
            onClick={doCompare}
            disabled={!targetEnvName || isLoading}
            size="sm"
            className="shrink-0"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin mr-1" />
            ) : (
              <GitCompareArrows className="h-4 w-4 mr-1" />
            )}
            Compare
          </Button>
        </div>

        <Separator />

        {/* Results area */}
        <div className="flex-1 min-h-0">
          {/* Initial state */}
          {!isLoading && !result && !error && (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground gap-3">
              <GitCompareArrows className="h-12 w-12 opacity-20" />
              <p className="text-sm font-medium">Select an environment and click Compare</p>
              <p className="text-xs max-w-md text-center">
                This will fetch the {resourceType} &quot;{resourceName}&quot; from both environments 
                and show a side-by-side diff of their configurations.
              </p>
            </div>
          )}

          {/* Loading */}
          {isLoading && (
            <div className="flex flex-col items-center justify-center h-64 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Fetching from both environments...
              </p>
            </div>
          )}

          {/* Error */}
          {error && !isLoading && (
            <div className="flex flex-col items-center justify-center h-64 text-destructive gap-2">
              <X className="h-8 w-8" />
              <p className="text-sm font-medium">Comparison Failed</p>
              <p className="text-xs">{error}</p>
            </div>
          )}

          {/* Results */}
          {result && !isLoading && (
            <div className="space-y-3">
              {/* Status badges */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {/* Source status */}
                  <Badge
                    variant={result.source.found ? 'default' : 'destructive'}
                    className={cn(
                      'text-xs',
                      result.source.found && 'bg-green-500/10 text-green-600 border-green-200'
                    )}
                  >
                    {result.source.found ? (
                      <><Check className="h-3 w-3 mr-1" /> Found in {activeEnv?.name}</>
                    ) : (
                      <><AlertCircle className="h-3 w-3 mr-1" /> Not in {activeEnv?.name}</>
                    )}
                  </Badge>

                  {/* Target status */}
                  <Badge
                    variant={result.target.found ? 'default' : 'destructive'}
                    className={cn(
                      'text-xs',
                      result.target.found && 'bg-green-500/10 text-green-600 border-green-200'
                    )}
                  >
                    {result.target.found ? (
                      <><Check className="h-3 w-3 mr-1" /> Found in {targetEnv?.name}</>
                    ) : (
                      <><AlertCircle className="h-3 w-3 mr-1" /> Not in {targetEnv?.name}</>
                    )}
                  </Badge>

                  {/* Diff status */}
                  {result.source.found && result.target.found && diff && (
                    <Badge
                      variant={hasChanges ? 'default' : 'secondary'}
                      className={cn(
                        'text-xs',
                        hasChanges ? 'bg-yellow-500/10 text-yellow-600 border-yellow-200' : ''
                      )}
                    >
                      {hasChanges ? (
                        <><AlertCircle className="h-3 w-3 mr-1" /> Differences Found</>
                      ) : (
                        <><Check className="h-3 w-3 mr-1" /> Identical</>
                      )}
                    </Badge>
                  )}
                </div>

                {/* View mode toggle + refresh */}
                <div className="flex items-center gap-2">
                  {result.source.found && result.target.found && (
                    <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as typeof viewMode)}>
                      <TabsList className="h-7">
                        <TabsTrigger value="unified" className="text-xs px-2 py-0.5">
                          Unified
                        </TabsTrigger>
                        <TabsTrigger value="split" className="text-xs px-2 py-0.5">
                          Side by Side
                        </TabsTrigger>
                      </TabsList>
                    </Tabs>
                  )}
                  <Button variant="ghost" size="sm" onClick={doCompare} disabled={isLoading}>
                    <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
                  </Button>
                </div>
              </div>

              {/* Show errors if one side failed */}
              {(result.source.error || result.target.error) && (
                <div className="space-y-1">
                  {result.source.error && (
                    <div className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded">
                      <strong>{activeEnv?.name}:</strong> {result.source.error}
                    </div>
                  )}
                  {result.target.error && (
                    <div className="text-xs text-destructive bg-destructive/10 px-3 py-2 rounded">
                      <strong>{targetEnv?.name}:</strong> {result.target.error}
                    </div>
                  )}
                </div>
              )}

              {/* Diff display */}
              {diff && result.source.found && result.target.found && (
                viewMode === 'unified' ? (
                  <UnifiedView diff={diff} />
                ) : (
                  <SplitView
                    diff={diff}
                    sourceLabel={activeEnv?.name || 'Source'}
                    targetLabel={targetEnv?.name || 'Target'}
                  />
                )
              )}

              {/* Only one side found — show the content */}
              {result.source.found && !result.target.found && (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    This {resourceType} only exists in <strong>{activeEnv?.name}</strong>. 
                    It can be transferred to <strong>{targetEnv?.name}</strong> using the Transfer feature.
                  </p>
                  <ScrollArea className="h-[300px] w-full rounded-md border bg-background">
                    <pre className="text-sm font-mono p-3 whitespace-pre-wrap">
                      {result.source.formatted}
                    </pre>
                  </ScrollArea>
                </div>
              )}

              {!result.source.found && result.target.found && (
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    This {resourceType} only exists in <strong>{targetEnv?.name}</strong>. 
                    It can be transferred to <strong>{activeEnv?.name}</strong> using the Transfer feature.
                  </p>
                  <ScrollArea className="h-[300px] w-full rounded-md border bg-background">
                    <pre className="text-sm font-mono p-3 whitespace-pre-wrap">
                      {result.target.formatted}
                    </pre>
                  </ScrollArea>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default CrossEnvCompare;
