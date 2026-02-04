/**
 * Zustand Store for Dashboard State with Per-Environment Caching
 */
import { create } from "zustand";
import type { DashboardStats, Agent, Tool, Toolkit, Connection, KnowledgeBase, ModelListEntry } from "@/types/orchestrate";

// Cache metadata interface
interface CacheState {
  lastFetched: number | null;
  isFetching: boolean;
  error: string | null;
  environmentName: string | null; // Track which environment this cache belongs to
}

// Cache TTL in milliseconds (5 minutes)
const CACHE_TTL = 5 * 60 * 1000;

interface DashboardState {
  // Data
  agents: Agent[];
  tools: Tool[];
  toolkits: Toolkit[];
  connections: Connection[];
  knowledgeBases: KnowledgeBase[];
  models: ModelListEntry[];
  stats: DashboardStats;

  // Cache metadata for each data type
  agentsCache: CacheState;
  toolsCache: CacheState;
  toolkitsCache: CacheState;
  connectionsCache: CacheState;
  knowledgeBasesCache: CacheState;
  modelsCache: CacheState;

  // UI State
  isLoading: boolean;
  isInitializing: boolean;
  isInitialized: boolean;
  error: string | null;
  sidebarOpen: boolean;

  // Actions - Data setters
  setAgents: (agents: Agent[]) => void;
  setTools: (tools: Tool[]) => void;
  setToolkits: (toolkits: Toolkit[]) => void;
  setConnections: (connections: Connection[]) => void;
  setKnowledgeBases: (knowledgeBases: KnowledgeBase[]) => void;
  setModels: (models: ModelListEntry[]) => void;
  setStats: (stats: DashboardStats) => void;
  
  // Actions - Cache state setters
  setAgentsCacheState: (state: Partial<CacheState>) => void;
  setToolsCacheState: (state: Partial<CacheState>) => void;
  setToolkitsCacheState: (state: Partial<CacheState>) => void;
  setConnectionsCacheState: (state: Partial<CacheState>) => void;
  setKnowledgeBasesCacheState: (state: Partial<CacheState>) => void;
  setModelsCacheState: (state: Partial<CacheState>) => void;
  
  // Actions - UI state
  setLoading: (loading: boolean) => void;
  setInitializing: (initializing: boolean) => void;
  setInitialized: (initialized: boolean) => void;
  setError: (error: string | null) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  
  // Cache validators - now check environment
  isAgentsCacheValid: (envName?: string) => boolean;
  isToolsCacheValid: (envName?: string) => boolean;
  isToolkitsCacheValid: (envName?: string) => boolean;
  isConnectionsCacheValid: (envName?: string) => boolean;
  isKnowledgeBasesCacheValid: (envName?: string) => boolean;
  isModelsCacheValid: (envName?: string) => boolean;
  
  // Invalidate all caches (call on instance change)
  invalidateAllCaches: () => void;

  // Computed
  refreshStats: () => void;
}

const initialCacheState: CacheState = {
  lastFetched: null,
  isFetching: false,
  error: null,
  environmentName: null,
};

export const useDashboardStore = create<DashboardState>((set, get) => ({
  // Initial state
  agents: [],
  tools: [],
  toolkits: [],
  connections: [],
  knowledgeBases: [],
  models: [],
  stats: {
    totalAgents: 0,
    totalTools: 0,
    totalToolkits: 0,
    totalConnections: 0,
    totalKnowledgeBases: 0,
    totalModels: 0,
  },
  
  // Initial cache states
  agentsCache: { ...initialCacheState },
  toolsCache: { ...initialCacheState },
  toolkitsCache: { ...initialCacheState },
  connectionsCache: { ...initialCacheState },
  knowledgeBasesCache: { ...initialCacheState },
  modelsCache: { ...initialCacheState },
  
  isLoading: false,
  isInitializing: false,
  isInitialized: false,
  error: null,
  sidebarOpen: true,

  // Data setters (also update cache state)
  setAgents: (agents) => {
    set({ 
      agents,
      agentsCache: {
        ...get().agentsCache,
        lastFetched: Date.now(),
        isFetching: false,
        error: null,
      }
    });
    get().refreshStats();
  },

  setTools: (tools) => {
    set({ 
      tools,
      toolsCache: {
        ...get().toolsCache,
        lastFetched: Date.now(),
        isFetching: false,
        error: null,
      }
    });
    get().refreshStats();
  },

  setToolkits: (toolkits) => {
    set({ 
      toolkits,
      toolkitsCache: {
        ...get().toolkitsCache,
        lastFetched: Date.now(),
        isFetching: false,
        error: null,
      }
    });
    get().refreshStats();
  },

  setConnections: (connections) => {
    set({ 
      connections,
      connectionsCache: {
        ...get().connectionsCache,
        lastFetched: Date.now(),
        isFetching: false,
        error: null,
      }
    });
    get().refreshStats();
  },

  setKnowledgeBases: (knowledgeBases) => {
    set({ 
      knowledgeBases,
      knowledgeBasesCache: {
        ...get().knowledgeBasesCache,
        lastFetched: Date.now(),
        isFetching: false,
        error: null,
      }
    });
    get().refreshStats();
  },

  setModels: (models) => {
    set({ 
      models,
      modelsCache: {
        ...get().modelsCache,
        lastFetched: Date.now(),
        isFetching: false,
        error: null,
      }
    });
    get().refreshStats();
  },

  // Cache state setters
  setAgentsCacheState: (state) => {
    set((prev) => ({
      agentsCache: { ...prev.agentsCache, ...state },
    }));
  },

  setToolsCacheState: (state) => {
    set((prev) => ({
      toolsCache: { ...prev.toolsCache, ...state },
    }));
  },

  setToolkitsCacheState: (state) => {
    set((prev) => ({
      toolkitsCache: { ...prev.toolkitsCache, ...state },
    }));
  },

  setConnectionsCacheState: (state) => {
    set((prev) => ({
      connectionsCache: { ...prev.connectionsCache, ...state },
    }));
  },

  setKnowledgeBasesCacheState: (state) => {
    set((prev) => ({
      knowledgeBasesCache: { ...prev.knowledgeBasesCache, ...state },
    }));
  },

  setModelsCacheState: (state) => {
    set((prev) => ({
      modelsCache: { ...prev.modelsCache, ...state },
    }));
  },

  // Cache validators - check both TTL and environment match
  isAgentsCacheValid: (envName?: string) => {
    const { agentsCache } = get();
    if (!agentsCache.lastFetched) return false;
    // If environment name provided, check it matches the cached environment
    if (envName && agentsCache.environmentName !== envName) return false;
    return Date.now() - agentsCache.lastFetched < CACHE_TTL;
  },

  isToolsCacheValid: (envName?: string) => {
    const { toolsCache } = get();
    if (!toolsCache.lastFetched) return false;
    if (envName && toolsCache.environmentName !== envName) return false;
    return Date.now() - toolsCache.lastFetched < CACHE_TTL;
  },

  isToolkitsCacheValid: (envName?: string) => {
    const { toolkitsCache } = get();
    if (!toolkitsCache.lastFetched) return false;
    if (envName && toolkitsCache.environmentName !== envName) return false;
    return Date.now() - toolkitsCache.lastFetched < CACHE_TTL;
  },

  isConnectionsCacheValid: (envName?: string) => {
    const { connectionsCache } = get();
    if (!connectionsCache.lastFetched) return false;
    if (envName && connectionsCache.environmentName !== envName) return false;
    return Date.now() - connectionsCache.lastFetched < CACHE_TTL;
  },

  isKnowledgeBasesCacheValid: (envName?: string) => {
    const { knowledgeBasesCache } = get();
    if (!knowledgeBasesCache.lastFetched) return false;
    if (envName && knowledgeBasesCache.environmentName !== envName) return false;
    return Date.now() - knowledgeBasesCache.lastFetched < CACHE_TTL;
  },

  isModelsCacheValid: (envName?: string) => {
    const { modelsCache } = get();
    if (!modelsCache.lastFetched) return false;
    if (envName && modelsCache.environmentName !== envName) return false;
    return Date.now() - modelsCache.lastFetched < CACHE_TTL;
  },

  // Invalidate all caches (useful when switching instances)
  invalidateAllCaches: () => {
    set({
      agents: [],
      tools: [],
      toolkits: [],
      connections: [],
      knowledgeBases: [],
      models: [],
      agentsCache: { ...initialCacheState },
      toolsCache: { ...initialCacheState },
      toolkitsCache: { ...initialCacheState },
      connectionsCache: { ...initialCacheState },
      knowledgeBasesCache: { ...initialCacheState },
      modelsCache: { ...initialCacheState },
      isInitialized: false,
    });
    get().refreshStats();
  },

  setStats: (stats) => set({ stats }),
  setLoading: (isLoading) => set({ isLoading }),
  setInitializing: (isInitializing) => set({ isInitializing }),
  setInitialized: (isInitialized) => set({ isInitialized }),
  setError: (error) => set({ error }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),

  refreshStats: () => {
    const state = get();
    set({
      stats: {
        totalAgents: state.agents.length,
        totalTools: state.tools.length,
        totalToolkits: state.toolkits.length,
        totalConnections: state.connections.length,
        totalKnowledgeBases: state.knowledgeBases.length,
        totalModels: state.models.length,
      },
    });
  },
}));
