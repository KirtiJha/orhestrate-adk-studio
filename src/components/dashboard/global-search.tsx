'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  Search,
  Bot,
  Wrench,
  Package,
  Link2,
  BookOpen,
  Brain,
  Radio,
  ArrowRight,
  Loader2,
  Clock,
} from 'lucide-react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useCachedAgents, useCachedTools, useCachedToolkits, useCachedConnections } from '@/lib/hooks/use-dashboard-data';

interface SearchResult {
  id: string;
  name: string;
  displayName?: string;
  description?: string;
  type: 'agent' | 'tool' | 'toolkit' | 'connection' | 'knowledge-base' | 'model' | 'channel';
  status?: string;
  href: string;
}

const typeConfig: Record<string, { icon: React.ElementType; color: string; bgColor: string; label: string }> = {
  agent: {
    icon: Bot,
    color: 'text-purple-500',
    bgColor: 'bg-purple-500/10',
    label: 'Agent',
  },
  tool: {
    icon: Wrench,
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
    label: 'Tool',
  },
  toolkit: {
    icon: Package,
    color: 'text-green-500',
    bgColor: 'bg-green-500/10',
    label: 'Toolkit',
  },
  connection: {
    icon: Link2,
    color: 'text-orange-500',
    bgColor: 'bg-orange-500/10',
    label: 'Connection',
  },
  'knowledge-base': {
    icon: BookOpen,
    color: 'text-cyan-500',
    bgColor: 'bg-cyan-500/10',
    label: 'Knowledge Base',
  },
  model: {
    icon: Brain,
    color: 'text-pink-500',
    bgColor: 'bg-pink-500/10',
    label: 'Model',
  },
  channel: {
    icon: Radio,
    color: 'text-yellow-500',
    bgColor: 'bg-yellow-500/10',
    label: 'Channel',
  },
};

const navigationItems = [
  { name: 'Dashboard', href: '/dashboard', keywords: ['home', 'overview', 'stats'] },
  { name: 'Agents', href: '/dashboard/agents', keywords: ['bots', 'ai'] },
  { name: 'Tools', href: '/dashboard/tools', keywords: ['functions', 'python'] },
  { name: 'Toolkits', href: '/dashboard/toolkits', keywords: ['mcp', 'openapi', 'packages'] },
  { name: 'Connections', href: '/dashboard/connections', keywords: ['integrations', 'services'] },
  { name: 'Knowledge Bases', href: '/dashboard/knowledge-bases', keywords: ['kb', 'documents', 'files'] },
  { name: 'Models', href: '/dashboard/models', keywords: ['llm', 'watsonx', 'ai'] },
  { name: 'Channels', href: '/dashboard/channels', keywords: ['chat', 'voice', 'deploy'] },
  { name: 'Repositories', href: '/dashboard/repositories', keywords: ['git', 'import', 'local'] },
  { name: 'Import', href: '/dashboard/import', keywords: ['upload', 'yaml'] },
];

// Load recent searches from localStorage (client-side only)
function loadRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem('orchestrate-recent-searches');
    if (saved) {
      return JSON.parse(saved).slice(0, 5);
    }
  } catch {
    // Ignore parse errors
  }
  return [];
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Initialize with empty array, will be populated on mount
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
  const router = useRouter();

  // Fetch all data for searching (only agents, tools, toolkits, connections available)
  const { data: agents, isLoading: agentsLoading } = useCachedAgents();
  const { data: tools, isLoading: toolsLoading } = useCachedTools();
  const { data: toolkits, isLoading: toolkitsLoading } = useCachedToolkits();
  const { data: connections, isLoading: connectionsLoading } = useCachedConnections();

  const isLoading = agentsLoading || toolsLoading || toolkitsLoading || connectionsLoading;

  // Keyboard shortcut to open search
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  // Build searchable results
  const allResults: SearchResult[] = useMemo(() => {
    const results: SearchResult[] = [];

    // Add agents
    if (agents) {
      agents.forEach((agent: { id: string; name: string; displayName?: string; description?: string; status?: string }) => {
        results.push({
          id: agent.id,
          name: agent.name,
          displayName: agent.displayName,
          description: agent.description,
          type: 'agent',
          status: agent.status,
          href: `/dashboard/agents?id=${agent.id}`,
        });
      });
    }

    // Add tools
    if (tools) {
      tools.forEach((tool: { id: string; name: string; displayName?: string; description?: string }) => {
        results.push({
          id: tool.id,
          name: tool.name,
          displayName: tool.displayName,
          description: tool.description,
          type: 'tool',
          href: `/dashboard/tools?id=${tool.id}`,
        });
      });
    }

    // Add toolkits
    if (toolkits) {
      toolkits.forEach((toolkit: { id: string; name: string; displayName?: string; description?: string }) => {
        results.push({
          id: toolkit.id,
          name: toolkit.name,
          displayName: toolkit.displayName,
          description: toolkit.description,
          type: 'toolkit',
          href: `/dashboard/toolkits?id=${toolkit.id}`,
        });
      });
    }

    // Add connections
    if (connections) {
      connections.forEach((conn: { id: string; name: string; displayName?: string; description?: string }) => {
        results.push({
          id: conn.id,
          name: conn.name,
          displayName: conn.displayName,
          description: conn.description,
          type: 'connection',
          href: `/dashboard/connections?id=${conn.id}`,
        });
      });
    }

    return results;
  }, [agents, tools, toolkits, connections]);

  // Filter results based on query
  const filteredResults = useMemo(() => {
    if (!query.trim()) return [];

    const searchTerm = query.toLowerCase();
    return allResults.filter((result) => {
      const searchable = [
        result.name,
        result.displayName,
        result.description,
        result.type,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchable.includes(searchTerm);
    }).slice(0, 15); // Limit to 15 results
  }, [allResults, query]);

  // Filter navigation based on query
  const filteredNavigation = useMemo(() => {
    if (!query.trim()) return [];

    const searchTerm = query.toLowerCase();
    return navigationItems.filter((item) => {
      const searchable = [item.name, ...item.keywords].join(' ').toLowerCase();
      return searchable.includes(searchTerm);
    });
  }, [query]);

  // Group results by type
  const groupedResults = useMemo(() => {
    const groups: Record<string, SearchResult[]> = {};
    filteredResults.forEach((result) => {
      if (!groups[result.type]) {
        groups[result.type] = [];
      }
      groups[result.type].push(result);
    });
    return groups;
  }, [filteredResults]);

  // Handle result selection
  const handleSelect = useCallback((href: string, name: string) => {
    // Save to recent searches
    const newRecent = [name, ...recentSearches.filter((s) => s !== name)].slice(0, 5);
    setRecentSearches(newRecent);
    localStorage.setItem('orchestrate-recent-searches', JSON.stringify(newRecent));

    setOpen(false);
    setQuery('');
    router.push(href);
  }, [router, recentSearches]);

  return (
    <>
      {/* Search trigger button */}
      <Button
        variant="outline"
        className="relative h-9 w-9 md:w-64 md:justify-start md:px-3 md:py-2"
        onClick={() => setOpen(true)}
      >
        <Search className="h-4 w-4 md:mr-2" />
        <span className="hidden md:inline-flex text-muted-foreground">Search...</span>
        <kbd className="pointer-events-none absolute right-1.5 top-1.5 hidden h-6 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 md:flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>

      {/* Command dialog */}
      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search components, pages..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {isLoading && (
            <div className="py-6 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
              <p className="text-sm text-muted-foreground mt-2">Loading components...</p>
            </div>
          )}

          {!isLoading && !query && (
            <>
              {/* Recent searches */}
              {recentSearches.length > 0 && (
                <CommandGroup heading="Recent">
                  {recentSearches.map((search) => (
                    <CommandItem
                      key={search}
                      onSelect={() => setQuery(search)}
                      className="cursor-pointer"
                    >
                      <Clock className="mr-2 h-4 w-4 text-muted-foreground" />
                      <span>{search}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}

              {/* Quick navigation */}
              <CommandGroup heading="Quick Navigation">
                {navigationItems.slice(0, 5).map((item) => (
                  <CommandItem
                    key={item.href}
                    onSelect={() => handleSelect(item.href, item.name)}
                    className="cursor-pointer"
                  >
                    <ArrowRight className="mr-2 h-4 w-4 text-muted-foreground" />
                    <span>Go to {item.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </>
          )}

          {!isLoading && query && filteredResults.length === 0 && filteredNavigation.length === 0 && (
            <CommandEmpty>
              <div className="py-6 text-center">
                <Search className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
                <p className="text-sm text-muted-foreground">No results found for &quot;{query}&quot;</p>
                <p className="text-xs text-muted-foreground mt-1">Try a different search term</p>
              </div>
            </CommandEmpty>
          )}

          {/* Navigation results */}
          {filteredNavigation.length > 0 && (
            <CommandGroup heading="Pages">
              {filteredNavigation.map((item) => (
                <CommandItem
                  key={item.href}
                  onSelect={() => handleSelect(item.href, item.name)}
                  className="cursor-pointer"
                >
                  <ArrowRight className="mr-2 h-4 w-4 text-muted-foreground" />
                  <span>Go to {item.name}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {/* Component results by type */}
          {Object.entries(groupedResults).map(([type, results]) => {
            const config = typeConfig[type];
            if (!config) return null;
            const Icon = config.icon;

            return (
              <CommandGroup key={type} heading={`${config.label}s`}>
                {results.map((result) => (
                  <CommandItem
                    key={result.id}
                    onSelect={() => handleSelect(result.href, result.displayName || result.name)}
                    className="cursor-pointer"
                  >
                    <div className={cn('mr-2 p-1 rounded', config.bgColor)}>
                      <Icon className={cn('h-4 w-4', config.color)} />
                    </div>
                    <div className="flex flex-col flex-1 min-w-0">
                      <span className="font-medium truncate">
                        {result.displayName || result.name}
                      </span>
                      {result.description && (
                        <span className="text-xs text-muted-foreground truncate">
                          {result.description}
                        </span>
                      )}
                    </div>
                    {result.status && (
                      <Badge variant="outline" className="ml-2 text-xs">
                        {result.status}
                      </Badge>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            );
          })}
        </CommandList>
      </CommandDialog>
    </>
  );
}

export default GlobalSearch;
