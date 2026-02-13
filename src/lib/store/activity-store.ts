/**
 * Activity Log Store
 * Tracks all operations performed in the dashboard for audit and visibility
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ActivityType = 
  | 'create' 
  | 'delete' 
  | 'deploy' 
  | 'undeploy' 
  | 'import' 
  | 'export' 
  | 'update' 
  | 'scan'
  | 'connect'
  | 'disconnect'
  | 'transfer';

export type ComponentType = 
  | 'agent' 
  | 'tool' 
  | 'flow'
  | 'toolkit' 
  | 'connection' 
  | 'knowledge-base' 
  | 'model'
  | 'repository'
  | 'environment';

export type ActivityStatus = 'success' | 'error' | 'pending';

export interface Activity {
  id: string;
  type: ActivityType;
  componentType: ComponentType;
  componentName: string;
  componentId?: string;
  status: ActivityStatus;
  message?: string;
  error?: string;
  timestamp: string;
  environment?: string;
  duration?: number; // ms
  details?: Record<string, unknown>;
  isRead?: boolean; // Track if user has seen this activity
}

interface ActivityState {
  activities: Activity[];
  maxActivities: number;
  
  // Actions
  addActivity: (activity: Omit<Activity, 'id' | 'timestamp'>) => string;
  updateActivity: (id: string, updates: Partial<Activity>) => void;
  clearActivities: () => void;
  removeActivity: (id: string) => void;
  markAllAsRead: () => void;
  
  // Queries
  getRecentActivities: (count?: number) => Activity[];
  getActivitiesByType: (type: ActivityType) => Activity[];
  getActivitiesByComponent: (componentType: ComponentType) => Activity[];
  getActivitiesByStatus: (status: ActivityStatus) => Activity[];
  getUnreadCount: () => number;
}

export const useActivityStore = create<ActivityState>()(
  persist(
    (set, get) => ({
      activities: [],
      maxActivities: 100, // Keep last 100 activities

      addActivity: (activity) => {
        const id = `activity-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const newActivity: Activity = {
          ...activity,
          id,
          timestamp: new Date().toISOString(),
          isRead: false,
        };

        set((state) => {
          const activities = [newActivity, ...state.activities].slice(0, state.maxActivities);
          return { activities };
        });

        return id;
      },

      updateActivity: (id, updates) => {
        set((state) => ({
          activities: state.activities.map((a) =>
            a.id === id ? { ...a, ...updates } : a
          ),
        }));
      },

      clearActivities: () => {
        set({ activities: [] });
      },

      removeActivity: (id) => {
        set((state) => ({
          activities: state.activities.filter((a) => a.id !== id),
        }));
      },

      markAllAsRead: () => {
        set((state) => ({
          activities: state.activities.map((a) => ({ ...a, isRead: true })),
        }));
      },

      getRecentActivities: (count = 20) => {
        return get().activities.slice(0, count);
      },

      getActivitiesByType: (type) => {
        return get().activities.filter((a) => a.type === type);
      },

      getActivitiesByComponent: (componentType) => {
        return get().activities.filter((a) => a.componentType === componentType);
      },

      getActivitiesByStatus: (status) => {
        return get().activities.filter((a) => a.status === status);
      },

      getUnreadCount: () => {
        return get().activities.filter((a) => !a.isRead).length;
      },
    }),
    {
      name: 'orchestrate-activity-log',
      partialize: (state) => ({
        activities: state.activities,
      }),
    }
  )
);

// Helper function to log an activity and return the ID for later updates
export function logActivity(
  type: ActivityType,
  componentType: ComponentType,
  componentName: string,
  options?: {
    componentId?: string;
    environment?: string;
    details?: Record<string, unknown>;
  }
): string {
  return useActivityStore.getState().addActivity({
    type,
    componentType,
    componentName,
    componentId: options?.componentId,
    environment: options?.environment,
    details: options?.details,
    status: 'pending',
  });
}

// Helper to complete an activity
export function completeActivity(
  id: string,
  success: boolean,
  message?: string,
  error?: string
): void {
  useActivityStore.getState().updateActivity(id, {
    status: success ? 'success' : 'error',
    message,
    error,
  });
}
