/**
 * Zustand Store for Orchestrate Instance Management
 * 
 * Each instance can have multiple environments (local, production, staging, etc.)
 * The "local" environment refers to the watsonx Orchestrate Developer Edition server.
 * Remote environments can be added using orchestrate env add command.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OrchestrateInstance, InstanceConfig, OrchestrateEnvironment } from "@/types/orchestrate";

interface InstanceState {
  instances: OrchestrateInstance[];
  activeInstanceId: string | null;

  // Instance Actions
  addInstance: (config: InstanceConfig) => OrchestrateInstance;
  removeInstance: (id: string) => void;
  updateInstance: (id: string, updates: Partial<OrchestrateInstance>) => void;
  setActiveInstance: (id: string | null) => void;
  getActiveInstance: () => OrchestrateInstance | null;
  
  // Environment Actions
  addEnvironment: (instanceId: string, env: OrchestrateEnvironment) => void;
  removeEnvironment: (instanceId: string, envName: string) => void;
  setActiveEnvironment: (instanceId: string, envName: string) => void;
  getActiveEnvironment: () => OrchestrateEnvironment | null;
  updateEnvironment: (instanceId: string, envName: string, updates: Partial<OrchestrateEnvironment>) => void;
  
  // Connection status
  setInstanceConnected: (instanceId: string, connected: boolean) => void;
  setEnvironmentConnected: (instanceId: string, envName: string, connected: boolean) => void;
}

// Default local environment - for legacy instance store
const createDefaultLocalEnvironment = (): OrchestrateEnvironment => ({
  name: 'local',
  url: 'http://localhost:4321',
  type: 'local',
  isActive: true,
  isConnected: false,
});

export const useInstanceStore = create<InstanceState>()(
  persist(
    (set, get) => ({
      instances: [],
      activeInstanceId: null,

      addInstance: (config: InstanceConfig) => {
        const newInstance: OrchestrateInstance = {
          id: crypto.randomUUID(),
          name: config.name,
          apiEndpoint: config.apiEndpoint,
          apiKey: config.apiKey,
          authorizationUrl: config.authorizationUrl,
          entitlementKey: config.entitlementKey,
          deploymentType: config.deploymentType || 'local',
          authenticationType: config.authenticationType || 'local',
          // Initialize with default local environment
          environments: [createDefaultLocalEnvironment()],
          activeEnvironment: 'local',
          isConnected: false,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          instances: [...state.instances, newInstance],
          activeInstanceId: state.activeInstanceId || newInstance.id,
        }));

        return newInstance;
      },

      removeInstance: (id: string) => {
        set((state) => {
          const remainingInstances = state.instances.filter((i) => i.id !== id);
          return {
            instances: remainingInstances,
            activeInstanceId:
              state.activeInstanceId === id
                ? remainingInstances[0]?.id || null
                : state.activeInstanceId,
          };
        });
      },

      updateInstance: (id: string, updates: Partial<OrchestrateInstance>) => {
        set((state) => ({
          instances: state.instances.map((i) =>
            i.id === id ? { ...i, ...updates } : i,
          ),
        }));
      },

      setActiveInstance: (id: string | null) => {
        set({ activeInstanceId: id });
      },

      getActiveInstance: () => {
        const state = get();
        return (
          state.instances.find((i) => i.id === state.activeInstanceId) || null
        );
      },

      // Environment Actions
      addEnvironment: (instanceId: string, env: OrchestrateEnvironment) => {
        set((state) => ({
          instances: state.instances.map((i) => {
            if (i.id !== instanceId) return i;
            
            const envs = i.environments || [];
            // Check if environment already exists
            const exists = envs.some((e) => e.name === env.name);
            if (exists) return i;
            
            return {
              ...i,
              environments: [...envs, { ...env, isActive: false }],
            };
          }),
        }));
      },

      removeEnvironment: (instanceId: string, envName: string) => {
        // Cannot remove 'local' environment
        if (envName === 'local') return;
        
        set((state) => ({
          instances: state.instances.map((i) => {
            if (i.id !== instanceId) return i;
            
            const envs = i.environments || [];
            const filteredEnvs = envs.filter((e) => e.name !== envName);
            const needsNewActive = i.activeEnvironment === envName;
            
            return {
              ...i,
              environments: filteredEnvs,
              activeEnvironment: needsNewActive ? 'local' : i.activeEnvironment,
            };
          }),
        }));
      },

      setActiveEnvironment: (instanceId: string, envName: string) => {
        set((state) => ({
          instances: state.instances.map((i) => {
            if (i.id !== instanceId) return i;
            
            // Update isActive flag on all environments
            const updatedEnvs = (i.environments || []).map((e) => ({
              ...e,
              isActive: e.name === envName,
              lastActivated: e.name === envName ? new Date().toISOString() : e.lastActivated,
            }));
            
            return {
              ...i,
              environments: updatedEnvs,
              activeEnvironment: envName,
            };
          }),
        }));
      },

      getActiveEnvironment: () => {
        const state = get();
        const activeInstance = state.instances.find((i) => i.id === state.activeInstanceId);
        if (!activeInstance || !activeInstance.environments) return null;
        
        return activeInstance.environments.find((e) => e.name === activeInstance.activeEnvironment) || null;
      },

      updateEnvironment: (instanceId: string, envName: string, updates: Partial<OrchestrateEnvironment>) => {
        set((state) => ({
          instances: state.instances.map((i) => {
            if (i.id !== instanceId) return i;
            
            const envs = i.environments || [];
            return {
              ...i,
              environments: envs.map((e) =>
                e.name === envName ? { ...e, ...updates } : e,
              ),
            };
          }),
        }));
      },

      setInstanceConnected: (instanceId: string, connected: boolean) => {
        set((state) => ({
          instances: state.instances.map((i) =>
            i.id === instanceId 
              ? { ...i, isConnected: connected, lastConnected: connected ? new Date().toISOString() : i.lastConnected } 
              : i,
          ),
        }));
      },

      setEnvironmentConnected: (instanceId: string, envName: string, connected: boolean) => {
        set((state) => ({
          instances: state.instances.map((i) => {
            if (i.id !== instanceId) return i;
            
            const envs = i.environments || [];
            return {
              ...i,
              environments: envs.map((e) =>
                e.name === envName ? { ...e, isConnected: connected } : e,
              ),
            };
          }),
        }));
      },
    }),
    {
      name: "orchestrate-instances",
      partialize: (state) => ({
        instances: state.instances.map((i) => ({
          ...i,
          // Note: In production, implement secure storage for API keys
        })),
        activeInstanceId: state.activeInstanceId,
      }),
      // Migration: Ensure existing instances have environments array
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<InstanceState>;
        const migratedInstances = (persisted.instances || []).map((instance) => {
          // If instance doesn't have environments, add default local environment
          if (!instance.environments || instance.environments.length === 0) {
            return {
              ...instance,
              environments: [createDefaultLocalEnvironment()],
              activeEnvironment: instance.activeEnvironment || 'local',
            };
          }
          return instance;
        });
        
        return {
          ...currentState,
          ...persisted,
          instances: migratedInstances,
        };
      },
    },
  ),
);
