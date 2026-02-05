/**
 * App Settings Store
 * Manages global application settings with persistence
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface AppSettings {
  // Appearance
  compactMode: boolean;
  
  // Data & Sync
  autoRefreshEnabled: boolean;
  autoRefreshInterval: number; // in seconds
  
  // Behavior
  confirmDestructiveActions: boolean;
  showWelcomeOnStartup: boolean;
  
  // Transfer defaults
  defaultTransferValidation: boolean;
  keepTransferHistory: boolean;
  maxTransferHistoryItems: number;
  
  // Activity log
  activityLogEnabled: boolean;
  maxActivityLogItems: number;
}

interface AppSettingsState {
  settings: AppSettings;
  
  // Actions
  updateSettings: (settings: Partial<AppSettings>) => void;
  resetSettings: () => void;
  
  // Getters for common settings
  isAutoRefreshEnabled: () => boolean;
  getAutoRefreshInterval: () => number;
}

const defaultSettings: AppSettings = {
  // Appearance
  compactMode: false,
  
  // Data & Sync
  autoRefreshEnabled: false,
  autoRefreshInterval: 60, // 1 minute default
  
  // Behavior
  confirmDestructiveActions: true,
  showWelcomeOnStartup: true,
  
  // Transfer defaults
  defaultTransferValidation: true,
  keepTransferHistory: true,
  maxTransferHistoryItems: 50,
  
  // Activity log
  activityLogEnabled: true,
  maxActivityLogItems: 100,
};

export const useAppSettingsStore = create<AppSettingsState>()(
  persist(
    (set, get) => ({
      settings: defaultSettings,
      
      updateSettings: (newSettings) =>
        set((state) => ({
          settings: { ...state.settings, ...newSettings },
        })),
      
      resetSettings: () =>
        set({ settings: defaultSettings }),
      
      isAutoRefreshEnabled: () => get().settings.autoRefreshEnabled,
      
      getAutoRefreshInterval: () => get().settings.autoRefreshInterval,
    }),
    {
      name: 'orchestrate-app-settings',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
