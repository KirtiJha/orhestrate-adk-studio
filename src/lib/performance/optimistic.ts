/**
 * Optimistic Updates Utilities
 * 
 * Enables instant UI feedback while async operations complete.
 * Automatically rolls back on failure.
 */

import { useCallback, useRef, useState } from 'react';

type UpdateFn<T> = (current: T) => T;
type AsyncFn<T, R> = (data: T) => Promise<R>;

interface OptimisticState<T> {
  /** Current data (may be optimistically updated) */
  data: T;
  /** Whether an optimistic update is pending */
  isPending: boolean;
  /** Error from failed operation */
  error: Error | null;
  /** Whether the data has been rolled back */
  isRolledBack: boolean;
}

interface UseOptimisticOptions<T> {
  /** Initial data */
  initialData: T;
  /** Called when operation succeeds */
  onSuccess?: (result: unknown, data: T) => void;
  /** Called when operation fails */
  onError?: (error: Error, rollbackData: T) => void;
  /** Called after rollback */
  onRollback?: (data: T) => void;
}

/**
 * Hook for managing optimistic updates with automatic rollback
 */
export function useOptimistic<T>(
  options: UseOptimisticOptions<T>
): {
  state: OptimisticState<T>;
  update: (updateFn: UpdateFn<T>, asyncFn: AsyncFn<T, unknown>) => Promise<void>;
  setData: (data: T) => void;
  reset: () => void;
} {
  const { initialData, onSuccess, onError, onRollback } = options;
  
  const [state, setState] = useState<OptimisticState<T>>({
    data: initialData,
    isPending: false,
    error: null,
    isRolledBack: false,
  });
  
  const rollbackDataRef = useRef<T | null>(null);

  const update = useCallback(async (
    updateFn: UpdateFn<T>,
    asyncFn: AsyncFn<T, unknown>
  ) => {
    // Store current data for potential rollback
    rollbackDataRef.current = state.data;
    
    // Apply optimistic update
    const optimisticData = updateFn(state.data);
    setState(prev => ({
      ...prev,
      data: optimisticData,
      isPending: true,
      error: null,
      isRolledBack: false,
    }));

    try {
      // Execute async operation
      const result = await asyncFn(optimisticData);
      
      // Success - confirm the update
      setState(prev => ({
        ...prev,
        isPending: false,
      }));
      
      onSuccess?.(result, optimisticData);
    } catch (error) {
      // Failure - rollback to previous data
      const rollbackData = rollbackDataRef.current as T;
      
      setState({
        data: rollbackData,
        isPending: false,
        error: error instanceof Error ? error : new Error(String(error)),
        isRolledBack: true,
      });
      
      onError?.(error instanceof Error ? error : new Error(String(error)), rollbackData);
      onRollback?.(rollbackData);
    }
  }, [state.data, onSuccess, onError, onRollback]);

  const setData = useCallback((data: T) => {
    setState(prev => ({
      ...prev,
      data,
      error: null,
      isRolledBack: false,
    }));
  }, []);

  const reset = useCallback(() => {
    setState({
      data: initialData,
      isPending: false,
      error: null,
      isRolledBack: false,
    });
  }, [initialData]);

  return { state, update, setData, reset };
}

/**
 * Hook for optimistic list operations (add, remove, update)
 */
export function useOptimisticList<T extends { id: string | number }>(
  initialItems: T[],
  options?: {
    onAdd?: (item: T) => Promise<T>;
    onRemove?: (id: T['id']) => Promise<void>;
    onUpdate?: (item: T) => Promise<T>;
    onError?: (error: Error, action: string) => void;
  }
) {
  const [items, setItems] = useState<T[]>(initialItems);
  const [pendingIds, setPendingIds] = useState<Set<T['id']>>(new Set());
  const [errors, setErrors] = useState<Map<T['id'], Error>>(new Map());
  const rollbackRef = useRef<T[]>([]);

  // Optimistically add item
  const addItem = useCallback(async (item: T) => {
    rollbackRef.current = items;
    
    // Add optimistically
    setItems(prev => [...prev, item]);
    setPendingIds(prev => new Set(prev).add(item.id));

    try {
      if (options?.onAdd) {
        const result = await options.onAdd(item);
        // Update with server response (may have different id)
        setItems(prev => prev.map(i => i.id === item.id ? result : i));
      }
    } catch (error) {
      // Rollback
      setItems(rollbackRef.current);
      const err = error instanceof Error ? error : new Error(String(error));
      setErrors(prev => new Map(prev).set(item.id, err));
      options?.onError?.(err, 'add');
    } finally {
      setPendingIds(prev => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }, [items, options]);

  // Optimistically remove item
  const removeItem = useCallback(async (id: T['id']) => {
    rollbackRef.current = items;
    
    // Remove optimistically
    setItems(prev => prev.filter(i => i.id !== id));
    setPendingIds(prev => new Set(prev).add(id));

    try {
      if (options?.onRemove) {
        await options.onRemove(id);
      }
    } catch (error) {
      // Rollback
      setItems(rollbackRef.current);
      const err = error instanceof Error ? error : new Error(String(error));
      setErrors(prev => new Map(prev).set(id, err));
      options?.onError?.(err, 'remove');
    } finally {
      setPendingIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }, [items, options]);

  // Optimistically update item
  const updateItem = useCallback(async (item: T) => {
    rollbackRef.current = items;
    
    // Update optimistically
    setItems(prev => prev.map(i => i.id === item.id ? item : i));
    setPendingIds(prev => new Set(prev).add(item.id));

    try {
      if (options?.onUpdate) {
        const result = await options.onUpdate(item);
        setItems(prev => prev.map(i => i.id === item.id ? result : i));
      }
    } catch (error) {
      // Rollback
      setItems(rollbackRef.current);
      const err = error instanceof Error ? error : new Error(String(error));
      setErrors(prev => new Map(prev).set(item.id, err));
      options?.onError?.(err, 'update');
    } finally {
      setPendingIds(prev => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  }, [items, options]);

  // Check if item is pending
  const isPending = useCallback((id: T['id']) => pendingIds.has(id), [pendingIds]);

  // Get error for item
  const getError = useCallback((id: T['id']) => errors.get(id), [errors]);

  // Clear error
  const clearError = useCallback((id: T['id']) => {
    setErrors(prev => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  }, []);

  // Reset to initial
  const reset = useCallback(() => {
    setItems(initialItems);
    setPendingIds(new Set());
    setErrors(new Map());
  }, [initialItems]);

  return {
    items,
    setItems,
    addItem,
    removeItem,
    updateItem,
    isPending,
    getError,
    clearError,
    reset,
    hasPending: pendingIds.size > 0,
    hasErrors: errors.size > 0,
  };
}

/**
 * Simple optimistic toggle
 */
export function useOptimisticToggle(
  initialValue: boolean,
  asyncFn: (value: boolean) => Promise<void>,
  options?: {
    onSuccess?: (value: boolean) => void;
    onError?: (error: Error) => void;
  }
) {
  const [value, setValue] = useState(initialValue);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const toggle = useCallback(async () => {
    const previousValue = value;
    const newValue = !value;
    
    // Optimistic update
    setValue(newValue);
    setIsPending(true);
    setError(null);

    try {
      await asyncFn(newValue);
      options?.onSuccess?.(newValue);
    } catch (err) {
      // Rollback
      setValue(previousValue);
      const error = err instanceof Error ? err : new Error(String(err));
      setError(error);
      options?.onError?.(error);
    } finally {
      setIsPending(false);
    }
  }, [value, asyncFn, options]);

  return { value, toggle, isPending, error, setValue };
}
