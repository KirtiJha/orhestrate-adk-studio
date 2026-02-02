'use client';

import { useCallback } from 'react';
import { useActivityStore, ActivityType, ComponentType } from '@/lib/store/activity-store';

interface UseActivityLoggerOptions {
  componentType: ComponentType;
}

interface LogOptions {
  componentId?: string;
  environment?: string;
  details?: Record<string, unknown>;
}

/**
 * Custom hook for logging activities in the dashboard
 * Wraps operations and automatically logs their status
 */
export function useActivityLogger(options: UseActivityLoggerOptions) {
  const { addActivity, updateActivity } = useActivityStore();
  const { componentType } = options;

  /**
   * Log an activity and return a function to complete it
   */
  const startActivity = useCallback(
    (type: ActivityType, componentName: string, logOptions?: LogOptions) => {
      const id = addActivity({
        type,
        componentType,
        componentName,
        componentId: logOptions?.componentId,
        environment: logOptions?.environment,
        details: logOptions?.details,
        status: 'pending',
      });

      return {
        id,
        complete: (success: boolean, message?: string, error?: string) => {
          updateActivity(id, {
            status: success ? 'success' : 'error',
            message,
            error,
          });
        },
      };
    },
    [componentType, addActivity, updateActivity]
  );

  /**
   * Wrap an async operation with activity logging
   */
  const withLogging = useCallback(
    async <T>(
      type: ActivityType,
      componentName: string,
      operation: () => Promise<T>,
      logOptions?: LogOptions & {
        successMessage?: string | ((result: T) => string);
        errorMessage?: string | ((error: unknown) => string);
      }
    ): Promise<T> => {
      const activity = startActivity(type, componentName, logOptions);

      try {
        const result = await operation();
        const successMsg =
          typeof logOptions?.successMessage === 'function'
            ? logOptions.successMessage(result)
            : logOptions?.successMessage;
        activity.complete(true, successMsg);
        return result;
      } catch (error) {
        const errorMsg =
          typeof logOptions?.errorMessage === 'function'
            ? logOptions.errorMessage(error)
            : logOptions?.errorMessage ||
              (error instanceof Error ? error.message : 'Operation failed');
        activity.complete(false, undefined, errorMsg);
        throw error;
      }
    },
    [startActivity]
  );

  /**
   * Quick log methods for common operations
   */
  const logCreate = useCallback(
    (name: string, success: boolean, message?: string, error?: string, logOptions?: LogOptions) => {
      const activity = startActivity('create', name, logOptions);
      activity.complete(success, message, error);
    },
    [startActivity]
  );

  const logDelete = useCallback(
    (name: string, success: boolean, message?: string, error?: string, logOptions?: LogOptions) => {
      const activity = startActivity('delete', name, logOptions);
      activity.complete(success, message, error);
    },
    [startActivity]
  );

  const logDeploy = useCallback(
    (name: string, success: boolean, message?: string, error?: string, logOptions?: LogOptions) => {
      const activity = startActivity('deploy', name, logOptions);
      activity.complete(success, message, error);
    },
    [startActivity]
  );

  const logImport = useCallback(
    (name: string, success: boolean, message?: string, error?: string, logOptions?: LogOptions) => {
      const activity = startActivity('import', name, logOptions);
      activity.complete(success, message, error);
    },
    [startActivity]
  );

  const logExport = useCallback(
    (name: string, success: boolean, message?: string, error?: string, logOptions?: LogOptions) => {
      const activity = startActivity('export', name, logOptions);
      activity.complete(success, message, error);
    },
    [startActivity]
  );

  return {
    startActivity,
    withLogging,
    logCreate,
    logDelete,
    logDeploy,
    logImport,
    logExport,
  };
}

export default useActivityLogger;
