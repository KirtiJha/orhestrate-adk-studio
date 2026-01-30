/**
 * Zustand Store for Orchestrate Instance Management
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OrchestrateInstance, InstanceConfig } from "@/types/orchestrate";

interface InstanceState {
  instances: OrchestrateInstance[];
  activeInstanceId: string | null;

  // Actions
  addInstance: (config: InstanceConfig) => OrchestrateInstance;
  removeInstance: (id: string) => void;
  updateInstance: (id: string, updates: Partial<OrchestrateInstance>) => void;
  setActiveInstance: (id: string | null) => void;
  getActiveInstance: () => OrchestrateInstance | null;
}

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
          environment: config.environment,
          deploymentType: config.deploymentType || 'cloud',
          entitlementKey: config.entitlementKey,
          isActive: true,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          instances: [...state.instances, newInstance],
          activeInstanceId: state.activeInstanceId || newInstance.id,
        }));

        return newInstance;
      },

      removeInstance: (id: string) => {
        set((state) => ({
          instances: state.instances.filter((i) => i.id !== id),
          activeInstanceId:
            state.activeInstanceId === id
              ? state.instances[0]?.id || null
              : state.activeInstanceId,
        }));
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
    }),
    {
      name: "orchestrate-instances",
      partialize: (state) => ({
        instances: state.instances.map((i) => ({
          ...i,
          // Don't persist API keys in localStorage for security
          // In production, use secure storage
        })),
        activeInstanceId: state.activeInstanceId,
      }),
    },
  ),
);
