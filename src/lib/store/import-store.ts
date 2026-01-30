/**
 * Import History Store
 * Tracks all import activities for visibility and auditing
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ImportActivity {
  id: string;
  timestamp: string;
  
  // What was imported
  componentName: string;
  componentType: 'agent' | 'tool' | 'toolkit' | 'connection';
  componentPath: string;
  
  // Where it was imported from
  repositoryName: string;
  repositoryPath: string;
  
  // Where it was imported to
  instanceName: string;
  instanceEndpoint: string;
  environment: 'draft' | 'live';
  
  // Result
  status: 'success' | 'error' | 'pending';
  message?: string;
  error?: string;
  details?: Record<string, unknown>;
  
  // Additional metadata
  duration?: number; // in ms
  retryCount?: number;
}

export interface ImportSession {
  id: string;
  startedAt: string;
  completedAt?: string;
  instanceName: string;
  instanceEndpoint: string;
  totalComponents: number;
  successCount: number;
  errorCount: number;
  activities: string[]; // activity IDs
}

interface ImportHistoryState {
  // All import activities
  activities: ImportActivity[];
  
  // Import sessions (grouped imports)
  sessions: ImportSession[];
  
  // Current session
  currentSessionId: string | null;
  
  // Actions
  startSession: (instanceName: string, instanceEndpoint: string, totalComponents: number) => string;
  endSession: (sessionId: string) => void;
  
  addActivity: (activity: Omit<ImportActivity, 'id' | 'timestamp'>) => ImportActivity;
  updateActivity: (id: string, updates: Partial<ImportActivity>) => void;
  
  // Query helpers
  getActivity: (id: string) => ImportActivity | undefined;
  getSession: (id: string) => ImportSession | undefined;
  getActivitiesBySession: (sessionId: string) => ImportActivity[];
  getRecentActivities: (limit?: number) => ImportActivity[];
  getActivitiesByStatus: (status: ImportActivity['status']) => ImportActivity[];
  getActivitiesByType: (type: ImportActivity['componentType']) => ImportActivity[];
  
  // Cleanup
  clearHistory: () => void;
  removeOldActivities: (olderThanDays: number) => void;
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export const useImportStore = create<ImportHistoryState>()(
  persist(
    (set, get) => ({
      activities: [],
      sessions: [],
      currentSessionId: null,

      startSession: (instanceName, instanceEndpoint, totalComponents) => {
        const sessionId = generateId();
        const session: ImportSession = {
          id: sessionId,
          startedAt: new Date().toISOString(),
          instanceName,
          instanceEndpoint,
          totalComponents,
          successCount: 0,
          errorCount: 0,
          activities: [],
        };
        
        set((state) => ({
          sessions: [session, ...state.sessions],
          currentSessionId: sessionId,
        }));
        
        return sessionId;
      },

      endSession: (sessionId) => {
        set((state) => ({
          sessions: state.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  completedAt: new Date().toISOString(),
                  successCount: state.activities.filter(
                    (a) => s.activities.includes(a.id) && a.status === 'success'
                  ).length,
                  errorCount: state.activities.filter(
                    (a) => s.activities.includes(a.id) && a.status === 'error'
                  ).length,
                }
              : s
          ),
          currentSessionId: state.currentSessionId === sessionId ? null : state.currentSessionId,
        }));
      },

      addActivity: (activityData) => {
        const activity: ImportActivity = {
          ...activityData,
          id: generateId(),
          timestamp: new Date().toISOString(),
        };
        
        set((state) => {
          const newActivities = [activity, ...state.activities];
          
          // Add to current session if exists
          const newSessions = state.currentSessionId
            ? state.sessions.map((s) =>
                s.id === state.currentSessionId
                  ? { ...s, activities: [...s.activities, activity.id] }
                  : s
              )
            : state.sessions;
          
          return {
            activities: newActivities,
            sessions: newSessions,
          };
        });
        
        return activity;
      },

      updateActivity: (id, updates) => {
        set((state) => ({
          activities: state.activities.map((a) =>
            a.id === id ? { ...a, ...updates } : a
          ),
        }));
      },

      getActivity: (id) => get().activities.find((a) => a.id === id),

      getSession: (id) => get().sessions.find((s) => s.id === id),

      getActivitiesBySession: (sessionId) => {
        const session = get().sessions.find((s) => s.id === sessionId);
        if (!session) return [];
        return get().activities.filter((a) => session.activities.includes(a.id));
      },

      getRecentActivities: (limit = 50) => {
        return get().activities.slice(0, limit);
      },

      getActivitiesByStatus: (status) => {
        return get().activities.filter((a) => a.status === status);
      },

      getActivitiesByType: (type) => {
        return get().activities.filter((a) => a.componentType === type);
      },

      clearHistory: () => {
        set(() => ({
          activities: [],
          sessions: [],
          currentSessionId: null,
        }));
      },

      removeOldActivities: (olderThanDays) => {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
        
        set((state) => {
          const filteredActivities = state.activities.filter(
            (a) => new Date(a.timestamp) > cutoffDate
          );
          const activityIds = new Set(filteredActivities.map((a) => a.id));
          
          return {
            activities: filteredActivities,
            sessions: state.sessions.filter((s) =>
              s.activities.some((id) => activityIds.has(id))
            ),
          };
        });
      },
    }),
    {
      name: 'orchestrate-import-history',
      partialize: (state) => ({
        activities: state.activities.slice(0, 500), // Keep last 500 activities
        sessions: state.sessions.slice(0, 100), // Keep last 100 sessions
      }),
    }
  )
);
