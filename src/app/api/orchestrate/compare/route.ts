/**
 * API Route: Compare Resource Across Environments
 * POST /api/orchestrate/compare
 * 
 * Fetches the same resource (by name) from two different environments
 * and returns both for side-by-side comparison.
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

function createInstance(
  apiEndpoint: string,
  apiKey: string,
  deploymentType: string
): OrchestrateInstance {
  const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');
  return {
    id: 'compare',
    name: 'Compare Instance',
    apiEndpoint,
    apiKey: apiKey || '',
    deploymentType: isLocalEnv ? 'local' : (deploymentType as 'cloud' | 'cpd' | 'local') || 'cloud',
    createdAt: new Date().toISOString(),
  };
}

/**
 * Normalize resource data for clean comparison.
 * Strips internal/runtime fields that differ between environments
 * (IDs, timestamps, tenant IDs) and keeps only meaningful config.
 */
function normalizeForComparison(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  resource: Record<string, any>,
  resourceType: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Record<string, any> {
  if (!resource) return {};

  // Fields to always exclude from comparison (these will differ between envs)
  const excludeFields = new Set([
    'id', 'tenant_id', 'tenantId',
    'created_on', 'createdOn', 'created_by', 'createdBy',
    'updated_at', 'updatedAt', 'updated_by', 'updatedBy',
    'created_by_username',
    'permission', 'is_async',
    '_obfuscated',
    // Environment-specific runtime fields
    'environments', 'environment',
    'status', 'version', 'versionLabel', 'current_version',
    'voice', 'enable_wxg_integration', 'wxg_metrics_url',
    'app_id', 'bundled_agent_id',
    'tags',
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cleaned: Record<string, any> = {};

  for (const [key, value] of Object.entries(resource)) {
    if (excludeFields.has(key)) continue;
    if (value === null || value === undefined) continue;
    if (Array.isArray(value) && value.length === 0) continue;
    if (typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length === 0) continue;
    cleaned[key] = value;
  }

  // Type-specific normalization
  if (resourceType === 'agent') {
    // Normalize tool references to just names
    if (cleaned.tools && Array.isArray(cleaned.tools)) {
      cleaned.tools = cleaned.tools.map((t: { name?: string; toolId?: string; displayName?: string }) =>
        typeof t === 'string' ? t : (t.name || t.displayName || t.toolId || t)
      );
    }
    // Normalize collaborators to just names
    if (cleaned.collaborators && Array.isArray(cleaned.collaborators)) {
      cleaned.collaborators = cleaned.collaborators.map((c: { name?: string } | string) =>
        typeof c === 'string' ? c : (c.name || c)
      );
    }
    // Remove additional runtime properties
    delete cleaned.additional_properties;
    delete cleaned.hidden;
    delete cleaned.restrictions;
    delete cleaned.context_access_enabled;
    delete cleaned.hide_reasoning;
  }

  if (resourceType === 'tool') {
    // Normalize binding references
    delete cleaned.toolkit_id;
    delete cleaned.toolkitId;
    delete cleaned.bundled_agent_id;
  }

  if (resourceType === 'connection') {
    // Connection environments contain secrets - strip them
    delete cleaned.environments;
  }

  return cleaned;
}

/**
 * Format a resource as readable YAML-like text for comparison
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatResource(resource: Record<string, any>, indent = 0): string {
  const lines: string[] = [];
  const prefix = '  '.repeat(indent);

  for (const [key, value] of Object.entries(resource)) {
    if (value === null || value === undefined) continue;

    if (typeof value === 'object' && !Array.isArray(value)) {
      lines.push(`${prefix}${key}:`);
      lines.push(formatResource(value, indent + 1));
    } else if (Array.isArray(value)) {
      lines.push(`${prefix}${key}:`);
      for (const item of value) {
        if (typeof item === 'object' && item !== null) {
          lines.push(`${prefix}  -`);
          lines.push(formatResource(item, indent + 2));
        } else {
          lines.push(`${prefix}  - ${item}`);
        }
      }
    } else if (typeof value === 'string' && value.includes('\n')) {
      lines.push(`${prefix}${key}: |`);
      for (const line of value.split('\n')) {
        lines.push(`${prefix}  ${line}`);
      }
    } else {
      lines.push(`${prefix}${key}: ${value}`);
    }
  }

  return lines.join('\n');
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      resourceType,   // 'agent' | 'tool' | 'toolkit' | 'connection'
      resourceName,   // name to search for
      sourceEnv,       // { url, apiKey, type, name }
      targetEnv,       // { url, apiKey, type, name }
    } = body;

    if (!resourceType || !resourceName || !sourceEnv || !targetEnv) {
      return NextResponse.json(
        { success: false, error: 'Missing required fields: resourceType, resourceName, sourceEnv, targetEnv' },
        { status: 400 }
      );
    }

    // Create clients for both environments
    const sourceInstance = createInstance(sourceEnv.url, sourceEnv.apiKey || '', sourceEnv.type);
    const targetInstance = createInstance(targetEnv.url, targetEnv.apiKey || '', targetEnv.type);

    const sourceClient = new OrchestrateClient(sourceInstance);
    const targetClient = new OrchestrateClient(targetInstance);

    // Fetch the resource from both environments in parallel
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let sourceResource: Record<string, any> | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let targetResource: Record<string, any> | null = null;
    let sourceError: string | null = null;
    let targetError: string | null = null;

    const fetchResource = async (
      client: OrchestrateClient,
      type: string,
      name: string,
      envLabel: string
    ) => {
      try {
        switch (type) {
          case 'agent': {
            const agents = await client.listAgents({});
            const agent = agents.find(
              (a: { name?: string }) =>
                a.name === name || a.name?.toLowerCase() === name.toLowerCase()
            );
            if (!agent) throw new Error(`Agent "${name}" not found in ${envLabel}`);
            return agent;
          }
          case 'tool': {
            const tools = await client.listTools();
            const tool = tools.find(
              (t: { name?: string }) =>
                t.name === name || t.name?.toLowerCase() === name.toLowerCase()
            );
            if (!tool) throw new Error(`Tool "${name}" not found in ${envLabel}`);
            return tool;
          }
          case 'toolkit': {
            const toolkits = await client.listToolkits();
            const toolkit = toolkits.find(
              (tk: { name?: string }) =>
                tk.name === name || tk.name?.toLowerCase() === name.toLowerCase()
            );
            if (!toolkit) throw new Error(`Toolkit "${name}" not found in ${envLabel}`);
            return toolkit;
          }
          case 'connection': {
            const connections = await client.listConnections();
            const connection = connections.find(
              (c: { name?: string; app_id?: string }) =>
                c.name === name || c.app_id === name ||
                c.name?.toLowerCase() === name.toLowerCase()
            );
            if (!connection) throw new Error(`Connection "${name}" not found in ${envLabel}`);
            return connection;
          }
          default:
            throw new Error(`Unknown resource type: ${type}`);
        }
      } catch (err) {
        throw err;
      }
    };

    // Fetch from both environments in parallel
    const [sourceResult, targetResult] = await Promise.allSettled([
      fetchResource(sourceClient, resourceType, resourceName, sourceEnv.name || 'Source'),
      fetchResource(targetClient, resourceType, resourceName, targetEnv.name || 'Target'),
    ]);

    if (sourceResult.status === 'fulfilled') {
      sourceResource = sourceResult.value;
    } else {
      sourceError = sourceResult.reason?.message || 'Failed to fetch from source';
    }

    if (targetResult.status === 'fulfilled') {
      targetResource = targetResult.value;
    } else {
      targetError = targetResult.reason?.message || 'Failed to fetch from target';
    }

    // Normalize both resources for clean comparison
    const normalizedSource = sourceResource ? normalizeForComparison(sourceResource, resourceType) : null;
    const normalizedTarget = targetResource ? normalizeForComparison(targetResource, resourceType) : null;

    // Format as readable text
    const sourceText = normalizedSource ? formatResource(normalizedSource) : '';
    const targetText = normalizedTarget ? formatResource(normalizedTarget) : '';

    return NextResponse.json({
      success: true,
      data: {
        source: {
          found: !!sourceResource,
          error: sourceError,
          raw: sourceResource,
          normalized: normalizedSource,
          formatted: sourceText,
        },
        target: {
          found: !!targetResource,
          error: targetError,
          raw: targetResource,
          normalized: normalizedTarget,
          formatted: targetText,
        },
      },
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to compare resources' },
      { status: 500 }
    );
  }
}
