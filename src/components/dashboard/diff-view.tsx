'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  ArrowLeftRight,
  Loader2,
  AlertCircle,
  Check,
  X,
  Plus,
  Minus,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface DiffViewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  localContent: string;
  remoteContent: string;
  localLabel?: string;
  remoteLabel?: string;
  isLoading?: boolean;
  error?: string;
  onRefresh?: () => void;
}

interface DiffLine {
  type: 'unchanged' | 'added' | 'removed' | 'header';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

/**
 * Simple diff algorithm that computes line-by-line differences
 */
function computeDiff(oldText: string, newText: string): DiffLine[] {
  const oldLines = oldText.split('\n');
  const newLines = newText.split('\n');
  const result: DiffLine[] = [];

  // Simple LCS-based diff
  const lcs = computeLCS(oldLines, newLines);
  
  let oldIdx = 0;
  let newIdx = 0;
  let oldLineNum = 1;
  let newLineNum = 1;

  for (const match of lcs) {
    // Add removed lines (in old but not in LCS path)
    while (oldIdx < match.oldIndex) {
      result.push({
        type: 'removed',
        content: oldLines[oldIdx],
        oldLineNumber: oldLineNum++,
      });
      oldIdx++;
    }

    // Add added lines (in new but not in LCS path)
    while (newIdx < match.newIndex) {
      result.push({
        type: 'added',
        content: newLines[newIdx],
        newLineNumber: newLineNum++,
      });
      newIdx++;
    }

    // Add unchanged line
    result.push({
      type: 'unchanged',
      content: oldLines[oldIdx],
      oldLineNumber: oldLineNum++,
      newLineNumber: newLineNum++,
    });
    oldIdx++;
    newIdx++;
  }

  // Add remaining removed lines
  while (oldIdx < oldLines.length) {
    result.push({
      type: 'removed',
      content: oldLines[oldIdx],
      oldLineNumber: oldLineNum++,
    });
    oldIdx++;
  }

  // Add remaining added lines
  while (newIdx < newLines.length) {
    result.push({
      type: 'added',
      content: newLines[newIdx],
      newLineNumber: newLineNum++,
    });
    newIdx++;
  }

  return result;
}

interface LCSMatch {
  oldIndex: number;
  newIndex: number;
}

/**
 * Compute Longest Common Subsequence for diff
 */
function computeLCS(oldLines: string[], newLines: string[]): LCSMatch[] {
  const m = oldLines.length;
  const n = newLines.length;

  // Build DP table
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

  // Backtrack to find the LCS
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

/**
 * Unified diff view showing changes side by side
 */
function UnifiedDiffView({ diff }: { diff: DiffLine[] }) {
  if (diff.length === 0) {
    return (
      <div className="flex items-center justify-center h-32 text-muted-foreground">
        No differences found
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
      {/* Stats bar */}
      <div className="flex items-center gap-4 px-2 py-1.5 bg-muted/50 rounded text-xs">
        <span className="text-green-600 flex items-center gap-1">
          <Plus className="h-3 w-3" />
          {stats.added} additions
        </span>
        <span className="text-red-600 flex items-center gap-1">
          <Minus className="h-3 w-3" />
          {stats.removed} deletions
        </span>
      </div>

      {/* Diff content */}
      <ScrollArea className="h-[400px] w-full rounded-md border bg-background">
        <pre className="text-sm font-mono">
          {diff.map((line, idx) => (
            <div
              key={idx}
              className={cn(
                'flex px-2 py-0.5 min-h-[1.5rem]',
                line.type === 'added' && 'bg-green-500/10',
                line.type === 'removed' && 'bg-red-500/10',
                line.type === 'header' && 'bg-blue-500/10'
              )}
            >
              {/* Line numbers */}
              <span className="w-10 text-muted-foreground text-right pr-2 select-none shrink-0">
                {line.oldLineNumber || ''}
              </span>
              <span className="w-10 text-muted-foreground text-right pr-2 select-none shrink-0">
                {line.newLineNumber || ''}
              </span>

              {/* Change indicator */}
              <span
                className={cn(
                  'w-4 text-center select-none shrink-0',
                  line.type === 'added' && 'text-green-600',
                  line.type === 'removed' && 'text-red-600'
                )}
              >
                {line.type === 'added' && '+'}
                {line.type === 'removed' && '-'}
                {line.type === 'unchanged' && ' '}
              </span>

              {/* Content */}
              <span
                className={cn(
                  'flex-1 whitespace-pre',
                  line.type === 'added' && 'text-green-700 dark:text-green-400',
                  line.type === 'removed' && 'text-red-700 dark:text-red-400'
                )}
              >
                {line.content}
              </span>
            </div>
          ))}
        </pre>
      </ScrollArea>
    </div>
  );
}

/**
 * Side-by-side diff view
 */
function SideBySideDiffView({
  diff,
  localLabel,
  remoteLabel,
}: {
  diff: DiffLine[];
  localLabel: string;
  remoteLabel: string;
}) {
  // Separate into two columns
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

  // Pair up adjacent removals/additions for inline view
  const maxLen = Math.max(leftLines.length, rightLines.length);

  return (
    <div className="space-y-2">
      {/* Headers */}
      <div className="grid grid-cols-2 gap-2">
        <div className="text-xs font-medium text-muted-foreground px-2 py-1 bg-muted/50 rounded">
          {localLabel} (Local)
        </div>
        <div className="text-xs font-medium text-muted-foreground px-2 py-1 bg-muted/50 rounded">
          {remoteLabel} (Remote)
        </div>
      </div>

      {/* Content */}
      <ScrollArea className="h-[380px] w-full rounded-md border bg-background">
        <div className="grid grid-cols-2 divide-x">
          {/* Left side (local/old) */}
          <pre className="text-sm font-mono">
            {leftLines.slice(0, maxLen).map((line, idx) => (
              <div
                key={idx}
                className={cn(
                  'flex px-2 py-0.5 min-h-[1.5rem]',
                  line?.type === 'removed' && 'bg-red-500/10',
                  !line && 'bg-muted/30'
                )}
              >
                <span className="w-8 text-muted-foreground text-right pr-2 select-none shrink-0">
                  {line?.oldLineNumber || ''}
                </span>
                <span
                  className={cn(
                    'flex-1 whitespace-pre overflow-hidden',
                    line?.type === 'removed' && 'text-red-700 dark:text-red-400'
                  )}
                >
                  {line?.content || ''}
                </span>
              </div>
            ))}
          </pre>

          {/* Right side (remote/new) */}
          <pre className="text-sm font-mono">
            {rightLines.slice(0, maxLen).map((line, idx) => (
              <div
                key={idx}
                className={cn(
                  'flex px-2 py-0.5 min-h-[1.5rem]',
                  line?.type === 'added' && 'bg-green-500/10',
                  !line && 'bg-muted/30'
                )}
              >
                <span className="w-8 text-muted-foreground text-right pr-2 select-none shrink-0">
                  {line?.newLineNumber || ''}
                </span>
                <span
                  className={cn(
                    'flex-1 whitespace-pre overflow-hidden',
                    line?.type === 'added' && 'text-green-700 dark:text-green-400'
                  )}
                >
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

export function DiffView({
  open,
  onOpenChange,
  title,
  description,
  localContent,
  remoteContent,
  localLabel = 'Local',
  remoteLabel = 'Remote',
  isLoading,
  error,
  onRefresh,
}: DiffViewProps) {
  const [viewMode, setViewMode] = useState<'unified' | 'split'>('unified');

  const diff = React.useMemo(
    () => computeDiff(localContent, remoteContent),
    [localContent, remoteContent]
  );

  const hasChanges = diff.some((line) => line.type !== 'unchanged');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-muted-foreground" />
            <DialogTitle>{title}</DialogTitle>
            {!isLoading && !error && (
              <Badge
                variant={hasChanges ? 'default' : 'secondary'}
                className={cn(
                  'ml-2',
                  hasChanges ? 'bg-yellow-500/10 text-yellow-600 border-yellow-200' : ''
                )}
              >
                {hasChanges ? (
                  <>
                    <AlertCircle className="h-3 w-3 mr-1" />
                    Differences Found
                  </>
                ) : (
                  <>
                    <Check className="h-3 w-3 mr-1" />
                    Identical
                  </>
                )}
              </Badge>
            )}
          </div>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        {/* View mode toggle */}
        <div className="flex items-center justify-between border-b pb-2">
          <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as typeof viewMode)}>
            <TabsList className="h-8">
              <TabsTrigger value="unified" className="text-xs">
                Unified
              </TabsTrigger>
              <TabsTrigger value="split" className="text-xs">
                Split
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {onRefresh && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onRefresh}
              disabled={isLoading}
            >
              <RefreshCw className={cn('h-4 w-4 mr-1', isLoading && 'animate-spin')} />
              Refresh
            </Button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-64 text-destructive">
              <X className="h-8 w-8 mb-2" />
              <p className="text-sm">{error}</p>
            </div>
          ) : viewMode === 'unified' ? (
            <UnifiedDiffView diff={diff} />
          ) : (
            <SideBySideDiffView
              diff={diff}
              localLabel={localLabel}
              remoteLabel={remoteLabel}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default DiffView;
