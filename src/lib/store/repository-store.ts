/**
 * Repository Store
 * Manages local ADK repositories and import workflows
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Repository, RepositoryComponent, ImportProgress, ImportResult } from '@/types/orchestrate';

interface RepositoryState {
  // Repositories
  repositories: Repository[];
  
  // Import state
  importProgress: ImportProgress | null;
  importResults: ImportResult[];
  isImporting: boolean;
  
  // Selected items for import
  selectedComponents: Set<string>; // component paths
  
  // Actions
  addRepository: (repo: Repository) => void;
  removeRepository: (id: string) => void;
  updateRepository: (id: string, updates: Partial<Repository>) => void;
  updateComponentStatus: (repoId: string, componentPath: string, status: RepositoryComponent['status'], error?: string) => void;
  
  // Selection actions
  selectComponent: (path: string) => void;
  deselectComponent: (path: string) => void;
  selectAllComponents: (paths: string[]) => void;
  clearSelection: () => void;
  
  // Import actions
  setImportProgress: (progress: ImportProgress | null) => void;
  addImportResult: (result: ImportResult) => void;
  clearImportResults: () => void;
  setIsImporting: (isImporting: boolean) => void;
  
  // Helpers
  getRepository: (id: string) => Repository | undefined;
  getComponentsByType: (repoId: string, type: RepositoryComponent['type']) => RepositoryComponent[];
}

export const useRepositoryStore = create<RepositoryState>()(
  persist(
    (set, get) => ({
      repositories: [],
      importProgress: null,
      importResults: [],
      isImporting: false,
      selectedComponents: new Set(),

      addRepository: (repo) =>
        set((state) => ({
          repositories: [...state.repositories.filter(r => r.id !== repo.id), repo],
        })),

      removeRepository: (id) =>
        set((state) => ({
          repositories: state.repositories.filter((r) => r.id !== id),
        })),

      updateRepository: (id, updates) =>
        set((state) => ({
          repositories: state.repositories.map((r) =>
            r.id === id ? { ...r, ...updates } : r
          ),
        })),

      updateComponentStatus: (repoId, componentPath, status, error) =>
        set((state) => ({
          repositories: state.repositories.map((r) =>
            r.id === repoId
              ? {
                  ...r,
                  components: r.components.map((c) =>
                    c.path === componentPath
                      ? { ...c, status, importError: error }
                      : c
                  ),
                }
              : r
          ),
        })),

      selectComponent: (path) =>
        set((state) => {
          const newSet = new Set(state.selectedComponents);
          newSet.add(path);
          return { selectedComponents: newSet };
        }),

      deselectComponent: (path) =>
        set((state) => {
          const newSet = new Set(state.selectedComponents);
          newSet.delete(path);
          return { selectedComponents: newSet };
        }),

      selectAllComponents: (paths) =>
        set(() => ({
          selectedComponents: new Set(paths),
        })),

      clearSelection: () =>
        set(() => ({
          selectedComponents: new Set(),
        })),

      setImportProgress: (progress) =>
        set(() => ({
          importProgress: progress,
        })),

      addImportResult: (result) =>
        set((state) => ({
          importResults: [...state.importResults, result],
        })),

      clearImportResults: () =>
        set(() => ({
          importResults: [],
        })),

      setIsImporting: (isImporting) =>
        set(() => ({
          isImporting,
        })),

      getRepository: (id) => get().repositories.find((r) => r.id === id),

      getComponentsByType: (repoId, type) => {
        const repo = get().repositories.find((r) => r.id === repoId);
        return repo?.components.filter((c) => c.type === type) || [];
      },
    }),
    {
      name: 'orchestrate-repositories',
      partialize: (state) => ({
        repositories: state.repositories,
      }),
      // Custom serializer to handle Set
      storage: {
        getItem: (name) => {
          const str = localStorage.getItem(name);
          if (!str) return null;
          const parsed = JSON.parse(str);
          return parsed;
        },
        setItem: (name, value) => {
          localStorage.setItem(name, JSON.stringify(value));
        },
        removeItem: (name) => localStorage.removeItem(name),
      },
    }
  )
);

/**
 * Get import order for components
 * Returns components sorted by import priority: connections → tools → agents
 */
export function getImportOrder(components: RepositoryComponent[]): RepositoryComponent[] {
  const order: RepositoryComponent['type'][] = ['connection', 'tool', 'agent', 'toolkit'];
  
  return [...components].sort((a, b) => {
    return order.indexOf(a.type) - order.indexOf(b.type);
  });
}

/**
 * Check if all dependencies are imported
 */
export function checkDependencies(
  component: RepositoryComponent,
  allComponents: RepositoryComponent[]
): { canImport: boolean; missingDependencies: string[] } {
  const missingDependencies: string[] = [];
  
  // Agents depend on tools being imported
  if (component.type === 'agent') {
    // Note: We'd need to parse the agent config to get tool names
    // For now, we just warn that tools should be imported first
    const unimportedTools = allComponents
      .filter(c => c.type === 'tool' && c.status !== 'imported');
    
    if (unimportedTools.length > 0) {
      // Don't block, but could add a warning
    }
  }
  
  // Tools with connections need those connections first
  if (component.type === 'tool') {
    const config = component.config as Record<string, unknown> | undefined;
    const appId = config?.app_id as string | undefined;
    
    if (appId) {
      const connectionImported = allComponents.some(
        c => c.type === 'connection' && c.name === appId && c.status === 'imported'
      );
      
      if (!connectionImported) {
        missingDependencies.push(`Connection: ${appId}`);
      }
    }
  }
  
  return {
    canImport: missingDependencies.length === 0,
    missingDependencies,
  };
}
