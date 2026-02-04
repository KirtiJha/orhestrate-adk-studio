/**
 * Zustand Store for Orchestrate Environment Management
 * 
 * Matches the CLI behavior of `orchestrate env list/add/activate`
 * Environments are global - one active at a time
 * 
 * SECURITY:
 * - API keys are obfuscated before storage in localStorage
 * - Keys are deobfuscated on read
 */
import { create } from "zustand";
import { persist, createJSONStorage, StateStorage } from "zustand/middleware";
import type { OrchestrateEnvironment, EnvironmentConfig } from "@/types/orchestrate";
import { obfuscateApiKey, deobfuscateApiKey } from "@/lib/security";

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
  isConnected: true, // Local environments are auto-connected (no API key needed)
  createdAt: new Date().toISOString(),
});

/**
 * Obfuscate API keys in environments before storage
 */
function obfuscateEnvironments(envs: OrchestrateEnvironment[]): OrchestrateEnvironment[] {
  return envs.map(env => ({
    ...env,
    apiKey: env.apiKey ? obfuscateApiKey(env.apiKey) : undefined,
    // Mark as obfuscated so we know to deobfuscate on load
    _obfuscated: env.apiKey ? true : undefined,
  }));
}

/**
 * Deobfuscate API keys in environments after loading from storage
 */
function deobfuscateEnvironments(envs: OrchestrateEnvironment[]): OrchestrateEnvironment[] {
  return envs.map(env => {
    // Only deobfuscate if marked as obfuscated
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((env as any)._obfuscated && env.apiKey) {
      const deobfuscated = deobfuscateApiKey(env.apiKey);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { _obfuscated, ...rest } = env as any;
      return {
        ...rest,
        apiKey: deobfuscated || env.apiKey, // Fall back to original if deobfuscation fails
      };
    }
    return env;
  });
}

/**
 * Custom storage that obfuscates API keys before writing
 */
const secureStorage: StateStorage = {
  getItem: (name: string): string | null => {
    if (typeof window === 'undefined') return null;
    const item = localStorage.getItem(name);
    if (!item) return null;
    
    try {
      // Parse and deobfuscate environments
      const parsed = JSON.parse(item);
      if (parsed.state?.environments) {
        parsed.state.environments = deobfuscateEnvironments(parsed.state.environments);
      }
      return JSON.stringify(parsed);
    } catch {
      return item;
    }
  },
  setItem: (name: string, value: string): void => {
    if (typeof window === 'undefined') return;
    
    try {
      // Parse and obfuscate environments before storage
      const parsed = JSON.parse(value);
      if (parsed.state?.environments) {
        parsed.state.environments = obfuscateEnvironments(parsed.state.environments);
      }
      localStorage.setItem(name, JSON.stringify(parsed));
    } catch {
      localStorage.setItem(name, value);
    }
  },
  removeItem: (name: string): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(name);
  },
};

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
        set((state) => {
          const targetEnv = state.environments.find(e => e.name === name);
          // Auto-connect local environments when activated
          const isLocalEnv = targetEnv?.type === 'local' || targetEnv?.url?.includes('localhost');
          
          return {
            environments: state.environments.map((e) => ({
              ...e,
              isActive: e.name === name,
              lastActivated: e.name === name ? new Date().toISOString() : e.lastActivated,
              // Auto-connect local environments
              isConnected: e.name === name && isLocalEnv ? true : e.isConnected,
            })),
            activeEnvironmentName: name,
          };
        });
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
      storage: createJSONStorage(() => secureStorage),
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
