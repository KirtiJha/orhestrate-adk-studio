/**
 * Request Deduplication and Caching Layer
 * 
 * Prevents duplicate API requests and provides intelligent caching
 * with automatic cleanup and stale-while-revalidate patterns.
 */

type RequestStatus = 'pending' | 'success' | 'error';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  status: RequestStatus;
  error?: Error;
  subscribers: Set<(data: T | Error) => void>;
}

interface CacheOptions {
  /** Time-to-live in milliseconds (default: 5 minutes) */
  ttl?: number;
  /** Stale time - serve stale data while revalidating (default: 1 minute) */
  staleTime?: number;
  /** Whether to deduplicate concurrent requests (default: true) */
  dedupe?: boolean;
}

const DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes
const DEFAULT_STALE_TIME = 60 * 1000; // 1 minute
const CLEANUP_INTERVAL = 60 * 1000; // Clean up every minute

class RequestCache {
  private cache = new Map<string, CacheEntry<unknown>>();
  private pendingRequests = new Map<string, Promise<unknown>>();
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor() {
    // Start cleanup timer
    if (typeof window !== 'undefined') {
      this.startCleanup();
    }
  }

  private startCleanup() {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, CLEANUP_INTERVAL);
  }

  private cleanup() {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      // Remove entries older than TTL with no subscribers
      if (entry.subscribers.size === 0 && now - entry.timestamp > DEFAULT_TTL) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Generate a cache key from request parameters
   */
  generateKey(url: string, options?: RequestInit): string {
    const method = options?.method || 'GET';
    const body = options?.body ? String(options.body) : '';
    return `${method}:${url}:${body}`;
  }

  /**
   * Get cached data if valid
   */
  get<T>(key: string, options: CacheOptions = {}): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;
    if (!entry) return null;

    const { ttl = DEFAULT_TTL } = options;
    const age = Date.now() - entry.timestamp;

    // Return cached data if within TTL
    if (age < ttl && entry.status === 'success') {
      return entry.data;
    }

    return null;
  }

  /**
   * Get stale data for stale-while-revalidate pattern
   */
  getStale<T>(key: string, options: CacheOptions = {}): T | null {
    const entry = this.cache.get(key) as CacheEntry<T> | undefined;
    if (!entry || entry.status !== 'success') return null;

    const { staleTime = DEFAULT_STALE_TIME, ttl = DEFAULT_TTL } = options;
    const age = Date.now() - entry.timestamp;

    // Return stale data if within stale time window
    if (age < ttl + staleTime) {
      return entry.data;
    }

    return null;
  }

  /**
   * Check if data is stale (needs revalidation)
   */
  isStale(key: string, options: CacheOptions = {}): boolean {
    const entry = this.cache.get(key);
    if (!entry) return true;

    const { ttl = DEFAULT_TTL } = options;
    return Date.now() - entry.timestamp >= ttl;
  }

  /**
   * Set cached data
   */
  set<T>(key: string, data: T): void {
    const existing = this.cache.get(key);
    
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      status: 'success',
      subscribers: existing?.subscribers || new Set<(data: unknown) => void>(),
    } as CacheEntry<unknown>);

    // Notify subscribers
    if (existing?.subscribers) {
      existing.subscribers.forEach(cb => cb(data));
    }
  }

  /**
   * Set error state
   */
  setError(key: string, error: Error): void {
    const existing = this.cache.get(key);
    
    if (existing) {
      existing.status = 'error';
      existing.error = error;
      existing.subscribers.forEach(cb => cb(error));
    }
  }

  /**
   * Invalidate cache entry
   */
  invalidate(key: string): void {
    this.cache.delete(key);
    this.pendingRequests.delete(key);
  }

  /**
   * Invalidate all entries matching a pattern
   */
  invalidatePattern(pattern: string | RegExp): void {
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;
    
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.invalidate(key);
      }
    }
  }

  /**
   * Clear all cache
   */
  clear(): void {
    this.cache.clear();
    this.pendingRequests.clear();
  }

  /**
   * Deduplicated fetch - prevents multiple identical requests
   */
  async fetch<T>(
    key: string,
    fetcher: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    const { dedupe = true, ttl = DEFAULT_TTL } = options;

    // Return cached data if valid
    const cached = this.get<T>(key, options);
    if (cached !== null) {
      return cached;
    }

    // If deduplication is enabled and a request is pending, wait for it
    if (dedupe && this.pendingRequests.has(key)) {
      return this.pendingRequests.get(key) as Promise<T>;
    }

    // Check for stale data to return while revalidating
    const staleData = this.getStale<T>(key, options);

    // Create the request promise
    const requestPromise = (async () => {
      try {
        const data = await fetcher();
        this.set(key, data);
        return data;
      } catch (error) {
        this.setError(key, error instanceof Error ? error : new Error(String(error)));
        throw error;
      } finally {
        this.pendingRequests.delete(key);
      }
    })();

    // Store pending request for deduplication
    this.pendingRequests.set(key, requestPromise);

    // If we have stale data, return it immediately while revalidating
    if (staleData !== null) {
      // Fire and forget the revalidation
      requestPromise.catch(() => {}); // Prevent unhandled rejection
      return staleData;
    }

    return requestPromise;
  }

  /**
 * Subscribe to cache updates
 */
subscribe<T>(key: string, callback: (data: T | Error) => void): () => void {
  let entry = this.cache.get(key);
  
  if (!entry) {
    entry = {
      data: null,
      timestamp: 0,
      status: 'pending',
      subscribers: new Set<(data: unknown) => void>(),
    };
    this.cache.set(key, entry);
  }

  const wrappedCallback = (data: unknown) => callback(data as T | Error);
  entry.subscribers.add(wrappedCallback);

  // Return unsubscribe function
  return () => {
    entry?.subscribers.delete(wrappedCallback);
  };
}

  /**
   * Get cache statistics
   */
  getStats(): { entries: number; pending: number; totalSize: number } {
    let totalSize = 0;
    
    for (const entry of this.cache.values()) {
      try {
        totalSize += JSON.stringify(entry.data).length;
      } catch {
        // Ignore circular reference errors
      }
    }

    return {
      entries: this.cache.size,
      pending: this.pendingRequests.size,
      totalSize,
    };
  }

  /**
   * Destroy the cache instance
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    this.clear();
  }
}

// Singleton instance
export const requestCache = new RequestCache();

/**
 * Cached fetch wrapper with automatic key generation
 */
export async function cachedFetch<T>(
  url: string,
  options?: RequestInit & CacheOptions
): Promise<T> {
  const { ttl, staleTime, dedupe, ...fetchOptions } = options || {};
  const key = requestCache.generateKey(url, fetchOptions);

  return requestCache.fetch<T>(
    key,
    async () => {
      const response = await fetch(url, fetchOptions);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      return response.json();
    },
    { ttl, staleTime, dedupe }
  );
}

/**
 * Hook-friendly cache key generators
 */
export const cacheKeys = {
  agents: (instanceUrl?: string) => `agents:${instanceUrl || 'default'}`,
  agent: (id: string, instanceUrl?: string) => `agent:${id}:${instanceUrl || 'default'}`,
  tools: (instanceUrl?: string) => `tools:${instanceUrl || 'default'}`,
  tool: (id: string, instanceUrl?: string) => `tool:${id}:${instanceUrl || 'default'}`,
  toolkits: (instanceUrl?: string) => `toolkits:${instanceUrl || 'default'}`,
  toolkit: (id: string, instanceUrl?: string) => `toolkit:${id}:${instanceUrl || 'default'}`,
  connections: (instanceUrl?: string) => `connections:${instanceUrl || 'default'}`,
  models: (instanceUrl?: string) => `models:${instanceUrl || 'default'}`,
  knowledgeBases: (instanceUrl?: string) => `knowledge-bases:${instanceUrl || 'default'}`,
};
