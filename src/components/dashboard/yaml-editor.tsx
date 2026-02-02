'use client';

import React, { useState, useCallback, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Copy,
  Check,
  Download,
  FileCode,
  Eye,
  Edit3,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface YamlEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  yaml: string;
  isLoading?: boolean;
  error?: string;
  readOnly?: boolean;
  onSave?: (yaml: string) => Promise<void>;
  onRefresh?: () => void;
  fileName?: string;
}

// Simple YAML syntax highlighting
function highlightYaml(yaml: string): React.ReactNode {
  const lines = yaml.split('\n');
  
  return lines.map((line, i) => {
    // Key: value pattern
    const keyValueMatch = line.match(/^(\s*)([a-zA-Z_][a-zA-Z0-9_-]*)(:\s*)(.*)$/);
    
    if (keyValueMatch) {
      const [, indent, key, colon, value] = keyValueMatch;
      let valueElement: React.ReactNode = value;
      
      // Style different value types
      if (value.startsWith('"') || value.startsWith("'")) {
        valueElement = <span className="text-green-500">{value}</span>;
      } else if (value === 'true' || value === 'false') {
        valueElement = <span className="text-orange-500">{value}</span>;
      } else if (value.match(/^\d+(\.\d+)?$/)) {
        valueElement = <span className="text-blue-500">{value}</span>;
      } else if (value === 'null' || value === '~') {
        valueElement = <span className="text-gray-400">{value}</span>;
      }
      
      return (
        <div key={i} className="leading-6">
          {indent}
          <span className="text-purple-500">{key}</span>
          <span className="text-muted-foreground">{colon}</span>
          {valueElement}
        </div>
      );
    }
    
    // Comments
    if (line.trim().startsWith('#')) {
      return (
        <div key={i} className="leading-6 text-muted-foreground italic">
          {line}
        </div>
      );
    }
    
    // List items
    if (line.match(/^\s*-\s/)) {
      return (
        <div key={i} className="leading-6">
          <span className="text-cyan-500">{line}</span>
        </div>
      );
    }
    
    return <div key={i} className="leading-6">{line}</div>;
  });
}

export function YamlEditor({
  open,
  onOpenChange,
  title,
  description,
  yaml,
  isLoading,
  error,
  readOnly = true,
  onSave,
  onRefresh,
  fileName = 'agent.yaml',
}: YamlEditorProps) {
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [editedYaml, setEditedYaml] = useState(yaml);
  const [isSaving, setIsSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  // Update edited content when yaml changes
  useEffect(() => {
    setEditedYaml(yaml);
  }, [yaml]);

  // Copy to clipboard
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(mode === 'edit' ? editedYaml : yaml);
      setCopied(true);
      toast.success('Copied to clipboard');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  }, [yaml, editedYaml, mode]);

  // Download as file
  const handleDownload = useCallback(() => {
    const content = mode === 'edit' ? editedYaml : yaml;
    const blob = new Blob([content], { type: 'text/yaml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${fileName}`);
  }, [yaml, editedYaml, mode, fileName]);

  // Save changes
  const handleSave = useCallback(async () => {
    if (!onSave) return;
    
    setIsSaving(true);
    try {
      await onSave(editedYaml);
      toast.success('Changes saved');
      setMode('view');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setIsSaving(false);
    }
  }, [editedYaml, onSave]);

  // Reset changes
  const handleReset = useCallback(() => {
    setEditedYaml(yaml);
    setMode('view');
  }, [yaml]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <FileCode className="h-5 w-5 text-muted-foreground" />
            <DialogTitle>{title}</DialogTitle>
            <Badge variant="outline" className="font-mono text-xs">
              YAML
            </Badge>
          </div>
          {description && (
            <DialogDescription>{description}</DialogDescription>
          )}
        </DialogHeader>

        {/* Toolbar */}
        <div className="flex items-center justify-between border-b pb-2">
          <div className="flex items-center gap-2">
            {!readOnly && (
              <Tabs value={mode} onValueChange={(v) => setMode(v as 'view' | 'edit')}>
                <TabsList className="h-8">
                  <TabsTrigger value="view" className="text-xs gap-1">
                    <Eye className="h-3 w-3" />
                    View
                  </TabsTrigger>
                  <TabsTrigger value="edit" className="text-xs gap-1">
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            )}
          </div>

          <div className="flex items-center gap-1">
            {onRefresh && (
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={onRefresh}
                disabled={isLoading}
              >
                <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={handleCopy}
            >
              {copied ? (
                <Check className="h-4 w-4 text-green-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={handleDownload}
            >
              <Download className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-64 text-destructive">
              <AlertCircle className="h-8 w-8 mb-2" />
              <p className="text-sm">{error}</p>
            </div>
          ) : mode === 'view' ? (
            <ScrollArea className="h-[400px] w-full rounded-md border bg-muted/30">
              <pre className="p-4 font-mono text-sm">
                {highlightYaml(yaml)}
              </pre>
            </ScrollArea>
          ) : (
            <Textarea
              value={editedYaml}
              onChange={(e) => setEditedYaml(e.target.value)}
              className="h-[400px] font-mono text-sm resize-none"
              placeholder="Enter YAML configuration..."
            />
          )}
        </div>

        {/* Footer */}
        {!readOnly && mode === 'edit' && (
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={handleReset} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default YamlEditor;
