/**
 * Debounce and Throttle Utilities
 * 
 * Performance utilities for rate-limiting function calls.
 * Useful for search inputs and scroll handlers.
 */

import { useState, useEffect, useRef } from 'react';

/**
 * Debounce a value - delays updating until value stops changing
 */
export function useDebouncedValue<T>(value: T, delay: number = 300): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]);

  return debouncedValue;
}

/**
 * Debounce a callback function
 * Returns a stable debounced function that won't change between renders
 */
export function useDebouncedCallback<Args extends unknown[], R>(
  callback: (...args: Args) => R,
  delay: number = 300
): (...args: Args) => void {
  const callbackRef = useRef(callback);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep callback ref updated
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Return stable function reference
  const debouncedFn = useRef((...args: Args) => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      callbackRef.current(...args);
      timerRef.current = null;
    }, delay);
  }).current;

  return debouncedFn;
}

/**
 * Throttle a callback function - limits calls to at most once per delay period
 */
export function useThrottledCallback<Args extends unknown[], R>(
  callback: (...args: Args) => R,
  delay: number = 300
): (...args: Args) => void {
  const callbackRef = useRef(callback);
  const lastCallTimeRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const throttledFn = useRef((...args: Args) => {
    const now = Date.now();
    const timeSinceLastCall = now - lastCallTimeRef.current;

    if (timeSinceLastCall >= delay) {
      callbackRef.current(...args);
      lastCallTimeRef.current = now;
    } else if (!timerRef.current) {
      timerRef.current = setTimeout(() => {
        callbackRef.current(...args);
        lastCallTimeRef.current = Date.now();
        timerRef.current = null;
      }, delay - timeSinceLastCall);
    }
  }).current;

  return throttledFn;
}

/**
 * Simple debounce function (non-hook version for use outside components)
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): T & { cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const debounced = ((...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      fn(...args);
      timer = null;
    }, delay);
  }) as T & { cancel: () => void };

  debounced.cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  return debounced;
}

/**
 * Simple throttle function (non-hook version)
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  delay: number
): T {
  let lastCallTime = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  return ((...args: Parameters<T>) => {
    const now = Date.now();
    const timeSinceLastCall = now - lastCallTime;

    if (timeSinceLastCall >= delay) {
      fn(...args);
      lastCallTime = now;
    } else if (!timer) {
      timer = setTimeout(() => {
        fn(...args);
        lastCallTime = Date.now();
        timer = null;
      }, delay - timeSinceLastCall);
    }
  }) as T;
}
