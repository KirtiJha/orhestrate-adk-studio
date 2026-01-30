/**
 * Zustand Store for Orchestrate Environment Management
 * 
 * Matches the CLI behavior of `orchestrate env list/add/activate`
 * Environments are global - one active at a time
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OrchestrateEnvironment, EnvironmentConfig } from "@/types/orchestrate";

interface EnvironmentState {
  environments: OrchestrateEnvironment[];
  activeEnvironmentName: string | null;

  // Environment Actions
  addEnvironment: (config: EnvironmentConfig) => OrchestrateEnvironment;
  removeEnvironment: (name: string) => void;
  updateEnvironment: (name: string, updates: Partial<OrchestrateEnvironment>) => void;
  setActiveEnvironment: (name: string) => void;
  getActiveEnvironment: () => OrchestrateEnvironment | null;
  
  // Connection status
  setConnected: (name: string, connected: boolean) => void;
  
  // Migration helper - import from old instance store
  importFromInstances: (instances: Array<{
    name: string;
    apiEndpoint: string;
    apiKey?: string;
    deploymentType?: string;
  }>) => void;
}

// Default local environment
const createDefaultLocalEnvironment = (): OrchestrateEnvironment => ({
  name: 'local',
  url: 'http://localhost:4321',
  type: 'local',
  isActive: true,
  isConnected: false,
  createdAt: new Date().toISOString(),
});

export const useEnvironmentStore = create<EnvironmentState>()(
  persist(
    (set, get) => ({
      environments: [createDefaultLocalEnvironment()],
      activeEnvironmentName: 'local',

      addEnvironment: (config: EnvironmentConfig) => {
        const newEnv: OrchestrateEnvironment = {
          name: config.name,
          url: config.url,
          type: config.type,
          apiKey: config.apiKey,
          isActive: false,
          isConnected: false,
          createdAt: new Date().toISOString(),
        };

        set((state) => {
          // Check if environment with same name exists
          const exists = state.environments.some(e => e.name === config.name);
          if (exists) {
            console.warn(`Environment "${config.name}" already exists`);
            return state;
          }
          
          return {
            environments: [...state.environments, newEnv],
          };
        });

        return newEnv;
      },

      removeEnvironment: (name: string) => {
        // Don't allow removing 'local' environment
        if (name === 'local') {
          console.warn("Cannot remove the 'local' environment");
          return;
        }
        
        set((state) => {
          const remaining = state.environments.filter((e) => e.name !== name);
          const wasActive = state.activeEnvironmentName === name;
          
          return {
            environments: remaining,
            // If we removed the active env, switch to local
            activeEnvironmentName: wasActive ? 'local' : state.activeEnvironmentName,
          };
        });
      },

      updateEnvironment: (name: string, updates: Partial<OrchestrateEnvironment>) => {
        set((state) => ({
          environments: state.environments.map((e) =>
            e.name === name ? { ...e, ...updates } : e,
          ),
        }));
      },

      setActiveEnvironment: (name: string) => {
        set((state) => ({
          environments: state.environments.map((e) => ({
            ...e,
            isActive: e.name === name,
            lastActivated: e.name === name ? new Date().toISOString() : e.lastActivated,
          })),
          activeEnvironmentName: name,
        }));
      },

      getActiveEnvironment: () => {
        const state = get();
        return state.environments.find((e) => e.name === state.activeEnvironmentName) || null;
      },

      setConnected: (name: string, connected: boolean) => {
        set((state) => ({
          environments: state.environments.map((e) =>
            e.name === name ? { ...e, isConnected: connected } : e,
          ),
        }));
      },

      importFromInstances: (instances) => {
        set((state) => {
          const newEnvs: OrchestrateEnvironment[] = [];
          
          for (const inst of instances) {
            // Skip if already exists
            if (state.environments.some(e => e.name === inst.name)) {
              continue;
            }
            
            // Map deployment type to environment type
            let envType: OrchestrateEnvironment['type'] = 'local';
            if (inst.deploymentType === 'ibm_cloud' || inst.deploymentType === 'cloud') {
              envType = 'mcsp';
            } else if (inst.deploymentType === 'cpd') {
              envType = 'cpd';
            }
            
            newEnvs.push({
              name: inst.name,
              url: inst.apiEndpoint,
              type: envType,
              apiKey: inst.apiKey,
              isActive: false,
              isConnected: false,
              createdAt: new Date().toISOString(),
            });
          }
          
          return {
            environments: [...state.environments, ...newEnvs],
          };
        });
      },
    }),
    {
      name: "orchestrate-environments",
      // Ensure local environment always exists on load
      merge: (persistedState, currentState) => {
        const persisted = persistedState as Partial<EnvironmentState>;
        let envs = persisted.environments || [];
        
        // Ensure 'local' environment exists
        const hasLocal = envs.some(e => e.name === 'local');
        if (!hasLocal) {
          envs = [createDefaultLocalEnvironment(), ...envs];
        }
        
        // Ensure there's an active environment
        const activeEnvName = persisted.activeEnvironmentName || 'local';
        const activeExists = envs.some(e => e.name === activeEnvName);
        
        return {
          ...currentState,
          environments: envs,
          activeEnvironmentName: activeExists ? activeEnvName : 'local',
        };
      },
    },
  ),
);
