/**
 * Export Settings Store
 * Manages export configuration for CLI-based exports
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import * as os from 'os';
import * as path from 'path';

interface ExportSettings {
  // Default export directory
  exportDirectory: string;
  // Whether to use timestamps in filenames
  includeTimestamp: boolean;
  // Default export type for agents
  agentExportType: 'yaml-only' | 'with-dependencies';
  // Whether to auto-add to repositories after export
  autoAddToRepository: boolean;
  // Custom repository path for exports
  repositoryPath: string | null;
}

interface ExportResult {
  success: boolean;
  exportPath?: string;
  fileName?: string;
  fileSize?: number;
  exportType?: string;
  error?: string;
  timestamp: string;
}

interface ExportHistoryEntry extends ExportResult {
  resourceType: 'agent' | 'tool' | 'toolkit';
  resourceName: string;
}

interface ExportSettingsState {
  settings: ExportSettings;
  exportHistory: ExportHistoryEntry[];
  
  // Actions
  updateSettings: (settings: Partial<ExportSettings>) => void;
  addExportToHistory: (entry: ExportHistoryEntry) => void;
  clearExportHistory: () => void;
  getDefaultExportDirectory: () => string;
}

const getDefaultExportDir = () => {
  // In browser context, we'll use a default path
  if (typeof window !== 'undefined') {
    return '~/orchestrate-exports';
  }
  return path.join(os.homedir(), 'orchestrate-exports');
};

export const useExportSettingsStore = create<ExportSettingsState>()(
  persist(
    (set, get) => ({
      settings: {
        exportDirectory: getDefaultExportDir(),
        includeTimestamp: true,
        agentExportType: 'with-dependencies',
        autoAddToRepository: true,
        repositoryPath: null,
      },
      exportHistory: [],

      updateSettings: (newSettings) => set((state) => ({
        settings: { ...state.settings, ...newSettings }
      })),

      addExportToHistory: (entry) => set((state) => ({
        exportHistory: [entry, ...state.exportHistory].slice(0, 50) // Keep last 50 exports
      })),

      clearExportHistory: () => set({ exportHistory: [] }),

      getDefaultExportDirectory: () => {
        return get().settings.exportDirectory;
      },
    }),
    {
      name: 'orchestrate-export-settings',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        settings: state.settings,
        exportHistory: state.exportHistory,
      }),
    }
  )
);
