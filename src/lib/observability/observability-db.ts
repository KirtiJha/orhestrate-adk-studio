/**
 * Observability IndexedDB Layer (via Dexie.js)
 *
 * Production-grade storage for observability events using IndexedDB instead of
 * localStorage. IndexedDB can store GBs of data (vs 5–10 MB for localStorage),
 * making it suitable for enterprise applications that capture full API responses.
 *
 * Features:
 * - Structured storage with indexed queries
 * - Body truncation to keep individual records reasonable
 * - Automatic retention policy (configurable, default 7 days)
 * - Graceful error handling — the app continues even if storage fails
 */

import Dexie, { type Table } from 'dexie';
import type { ObservabilityEvent } from '@/lib/store/observability-store';

// ---- Constants ----

/** Maximum size (chars) for request/response body stored in DB */
const MAX_BODY_SIZE = 50_000; // ~50 KB per body

/** Default retention period in days */
const DEFAULT_RETENTION_DAYS = 7;

/** Maximum events per environment (soft limit enforced on load) */
const DEFAULT_MAX_EVENTS_PER_ENV = 1000;

// ---- Database ----

class ObservabilityDatabase extends Dexie {
  events!: Table<ObservabilityEvent, string>;

  constructor() {
    super('orchestrate-observability');

    this.version(1).stores({
      // Indexes: id is primary key; compound + simple indexes for queries
      events: 'id, environment, [environment+startTime], [environment+status], [environment+category], startTime, status, category, isBookmarked',
    });
  }
}

let db: ObservabilityDatabase | null = null;

function getDb(): ObservabilityDatabase {
  if (!db) {
    db = new ObservabilityDatabase();
  }
  return db;
}

// ---- Body Truncation ----

/**
 * Truncate a body payload to avoid storing multi-MB API responses verbatim.
 * If the body is small, returns it unchanged. If large, stores a truncation
 * notice with the original size so the user knows data was clipped.
 */
export function truncateBody(body: unknown): unknown {
  if (body == null) return body;

  let serialized: string;
  try {
    serialized = typeof body === 'string' ? body : JSON.stringify(body);
  } catch {
    return '[Unserializable body]';
  }

  if (serialized.length <= MAX_BODY_SIZE) return body;

  // For objects, try to preserve top-level structure with a summary
  if (typeof body === 'object' && body !== null && !Array.isArray(body)) {
    const record = body as Record<string, unknown>;
    const summary: Record<string, unknown> = {
      __truncated: true,
      __originalSizeBytes: serialized.length,
    };
    // Keep scalar top-level fields; summarize arrays/objects
    for (const [k, v] of Object.entries(record)) {
      if (v == null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        summary[k] = v;
      } else if (Array.isArray(v)) {
        summary[k] = `[Array: ${v.length} items]`;
      } else {
        summary[k] = `[Object: ${JSON.stringify(v).length} chars]`;
      }
    }
    return summary;
  }

  // For arrays, keep the count
  if (Array.isArray(body)) {
    return {
      __truncated: true,
      __originalSizeBytes: serialized.length,
      __itemCount: body.length,
      __preview: `[Array of ${body.length} items — ${(serialized.length / 1024).toFixed(1)} KB]`,
    };
  }

  // For large strings, keep prefix
  if (typeof body === 'string') {
    return body.slice(0, MAX_BODY_SIZE) + `\n\n... [truncated — ${(serialized.length / 1024).toFixed(1)} KB total]`;
  }

  return {
    __truncated: true,
    __originalSizeBytes: serialized.length,
  };
}

/**
 * Apply truncation to an event's request and response bodies before storage.
 */
export function prepareEventForStorage(event: ObservabilityEvent): ObservabilityEvent {
  return {
    ...event,
    request: event.request
      ? {
          ...event.request,
          body: truncateBody(event.request.body),
        }
      : undefined,
    response: event.response
      ? {
          ...event.response,
          body: truncateBody(event.response.body),
          size: event.response.size ?? estimateSize(event.response.body),
        }
      : undefined,
    error: event.error
      ? {
          ...event.error,
          details: truncateBody(event.error.details),
        }
      : undefined,
  };
}

function estimateSize(body: unknown): number | undefined {
  if (body == null) return undefined;
  try {
    return JSON.stringify(body).length;
  } catch {
    return undefined;
  }
}

// ---- CRUD Operations ----

/**
 * Insert or update an event in IndexedDB.
 */
export async function dbPutEvent(event: ObservabilityEvent): Promise<void> {
  try {
    const prepared = prepareEventForStorage(event);
    await getDb().events.put(prepared);
  } catch (err) {
    console.warn('[Observability DB] Failed to store event:', err);
  }
}

/**
 * Batch insert/update events.
 */
export async function dbPutEvents(events: ObservabilityEvent[]): Promise<void> {
  try {
    const prepared = events.map(prepareEventForStorage);
    await getDb().events.bulkPut(prepared);
  } catch (err) {
    console.warn('[Observability DB] Failed to bulk store events:', err);
  }
}

/**
 * Get all events for an environment, ordered by startTime desc.
 * Applies the soft max-events limit.
 */
export async function dbGetEventsForEnvironment(
  environment: string,
  limit: number = DEFAULT_MAX_EVENTS_PER_ENV
): Promise<ObservabilityEvent[]> {
  try {
    return await getDb().events
      .where('environment')
      .equals(environment)
      .reverse()
      .sortBy('startTime')
      .then((events) => events.slice(0, limit));
  } catch (err) {
    console.warn('[Observability DB] Failed to load events:', err);
    return [];
  }
}

/**
 * Get a single event by ID.
 */
export async function dbGetEvent(id: string): Promise<ObservabilityEvent | undefined> {
  try {
    return await getDb().events.get(id);
  } catch (err) {
    console.warn('[Observability DB] Failed to get event:', err);
    return undefined;
  }
}

/**
 * Update an event by ID (partial update).
 */
export async function dbUpdateEvent(
  id: string,
  updates: Partial<ObservabilityEvent>
): Promise<void> {
  try {
    // If updating body fields, truncate them
    const sanitized: Partial<ObservabilityEvent> = { ...updates };
    if (sanitized.response?.body) {
      sanitized.response = {
        ...sanitized.response,
        body: truncateBody(sanitized.response.body),
      };
    }
    if (sanitized.request?.body) {
      sanitized.request = {
        ...sanitized.request,
        body: truncateBody(sanitized.request.body),
      };
    }
    await getDb().events.update(id, sanitized);
  } catch (err) {
    console.warn('[Observability DB] Failed to update event:', err);
  }
}

/**
 * Delete a single event.
 */
export async function dbDeleteEvent(id: string): Promise<void> {
  try {
    await getDb().events.delete(id);
  } catch (err) {
    console.warn('[Observability DB] Failed to delete event:', err);
  }
}

/**
 * Delete all events for an environment.
 */
export async function dbClearEnvironment(environment: string): Promise<void> {
  try {
    await getDb().events.where('environment').equals(environment).delete();
  } catch (err) {
    console.warn('[Observability DB] Failed to clear environment:', err);
  }
}

/**
 * Delete all events.
 */
export async function dbClearAll(): Promise<void> {
  try {
    await getDb().events.clear();
  } catch (err) {
    console.warn('[Observability DB] Failed to clear all events:', err);
  }
}

/**
 * Get event count for an environment.
 */
export async function dbGetEventCount(environment: string): Promise<number> {
  try {
    return await getDb().events.where('environment').equals(environment).count();
  } catch {
    return 0;
  }
}

/**
 * Get error count for an environment.
 */
export async function dbGetErrorCount(environment: string): Promise<number> {
  try {
    return await getDb().events
      .where('[environment+status]')
      .equals([environment, 'error'])
      .count();
  } catch {
    return 0;
  }
}

// ---- Retention Policy ----

/**
 * Purge events older than the retention period.
 * Call this on app startup and periodically.
 */
export async function dbEnforceRetention(retentionDays: number = DEFAULT_RETENTION_DAYS): Promise<number> {
  try {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - retentionDays);
    const cutoffStr = cutoff.toISOString();

    const count = await getDb().events
      .where('startTime')
      .below(cutoffStr)
      .delete();

    if (count > 0) {
      console.info(`[Observability DB] Purged ${count} events older than ${retentionDays} days`);
    }
    return count;
  } catch (err) {
    console.warn('[Observability DB] Failed to enforce retention:', err);
    return 0;
  }
}

/**
 * Enforce per-environment max event limit by deleting the oldest events.
 */
export async function dbEnforceMaxEvents(
  environment: string,
  maxEvents: number = DEFAULT_MAX_EVENTS_PER_ENV
): Promise<void> {
  try {
    const count = await getDb().events.where('environment').equals(environment).count();
    if (count <= maxEvents) return;

    const excess = count - maxEvents;
    // Get oldest events for this environment
    const oldest = await getDb().events
      .where('environment')
      .equals(environment)
      .sortBy('startTime')
      .then((events) => events.slice(0, excess));

    const idsToDelete = oldest.map((e) => e.id);
    await getDb().events.bulkDelete(idsToDelete);
    console.info(`[Observability DB] Trimmed ${excess} old events for ${environment}`);
  } catch (err) {
    console.warn('[Observability DB] Failed to enforce max events:', err);
  }
}

// ---- Migration helper ----

/**
 * Migrate existing localStorage data to IndexedDB (one-time).
 * Clears the old localStorage key after successful migration.
 */
export async function migrateFromLocalStorage(): Promise<void> {
  try {
    const raw = localStorage.getItem('orchestrate-observability');
    if (!raw) return;

    const parsed = JSON.parse(raw);
    const state = parsed?.state;
    if (!state?.eventsByEnvironment) return;

    const allEvents: ObservabilityEvent[] = [];
    for (const [, events] of Object.entries(state.eventsByEnvironment)) {
      if (Array.isArray(events)) {
        allEvents.push(...(events as ObservabilityEvent[]));
      }
    }

    if (allEvents.length > 0) {
      await dbPutEvents(allEvents);
      console.info(`[Observability DB] Migrated ${allEvents.length} events from localStorage to IndexedDB`);
    }

    // Remove the old data to free localStorage space
    localStorage.removeItem('orchestrate-observability');
  } catch (err) {
    console.warn('[Observability DB] Migration from localStorage failed:', err);
    // Still try to remove the oversized item
    try {
      localStorage.removeItem('orchestrate-observability');
    } catch { /* ignore */ }
  }
}
