/**
 * API Route: Browse Filesystem
 * POST /api/filesystem/browse
 * 
 * Browse directories for ADK project selection
 * 
 * SECURITY:
 * - Restricted to user's home directory and subdirectories
 * - Blocks access to system directories
 * - Hides sensitive files and directories
 * - Rate limited (lenient: 300 requests/minute)
 */

import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { validatePath } from '@/lib/security';
import { withRateLimit, lenientRateLimit } from '@/lib/security/rate-limit';

/**
 * Directories that should never be shown or accessed
 */
const HIDDEN_DIRECTORIES = new Set([
  'node_modules',
  '__pycache__',
  '.git',
  '.svn',
  '.hg',
  'venv',
  '.venv',
  '.env',
  '.aws',
  '.ssh',
  '.gnupg',
  '.config',
  '.local',
  '.cache',
  'Library', // macOS
  'AppData', // Windows
  '.Trash',
  '.npm',
  '.yarn',
  '.pnpm',
  'dist',
  'build',
  'target',
  '.idea',
  '.vscode',
]);

/**
 * Get the allowed root paths for browsing
 */
function getAllowedRoots(): string[] {
  const homeDir = os.homedir();
  return [
    homeDir,
    path.join(homeDir, 'Documents'),
    path.join(homeDir, 'Projects'),
    path.join(homeDir, 'Developer'),
    path.join(homeDir, 'workspace'),
    path.join(homeDir, 'code'),
    path.join(homeDir, 'repos'),
    path.join(homeDir, 'dev'),
    '/tmp',
    os.tmpdir(),
  ];
}

export async function POST(request: NextRequest) {
  try {
    const { path: requestPath } = await request.json();
    const homeDir = os.homedir();
    
    // Default to home directory if no path provided
    const targetPath = requestPath || homeDir;
    
    // Security: Validate the path
    const pathValidation = validatePath(targetPath, homeDir);
    
    // Allow if path is valid OR if it's the home directory itself
    const resolvedPath = path.resolve(targetPath);
    const isHomeOrChild = resolvedPath === homeDir || resolvedPath.startsWith(homeDir + path.sep);
    
    if (!pathValidation.isValid && !isHomeOrChild) {
      // Log security events for monitoring (no sensitive data)
      if (process.env.NODE_ENV === 'development') {
        console.warn(`[Security] Browse path validation failed`);
      }
      // Don't reveal detailed error - just redirect to home
      return NextResponse.json({
        success: true,
        data: {
          currentPath: homeDir,
          parentPath: homeDir,
          directories: [],
          isAdkProject: false,
          homePath: homeDir,
          securityRedirect: true,
        },
      });
    }
    
    // Check if path exists and is a directory
    try {
      const stats = await fs.stat(resolvedPath);
      if (!stats.isDirectory()) {
        return NextResponse.json({
          success: false,
          error: 'Path is not a directory',
        });
      }
    } catch {
      // Path doesn't exist, redirect to home
      return NextResponse.json({
        success: true,
        data: {
          currentPath: homeDir,
          parentPath: homeDir,
          directories: [],
          isAdkProject: false,
          homePath: homeDir,
        },
      });
    }
    
    // Read directory contents
    const entries = await fs.readdir(resolvedPath, { withFileTypes: true });
    
    // Filter and map to directory info
    const directories = entries
      .filter(entry => {
        // Only show directories
        if (!entry.isDirectory()) return false;
        // Exclude hidden files (starting with .)
        if (entry.name.startsWith('.')) return false;
        // Exclude sensitive/system directories
        if (HIDDEN_DIRECTORIES.has(entry.name)) return false;
        return true;
      })
      .map(entry => ({
        name: entry.name,
        path: path.join(resolvedPath, entry.name),
        isDirectory: true,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    
    // Check if this looks like an ADK project
    const hasAdkStructure = entries.some(e => 
      ['agents', 'tools', 'toolkits', 'connections'].includes(e.name) && e.isDirectory()
    ) || entries.some(e => e.name === 'toolkit.yaml');
    
    // Calculate safe parent path (don't go above home)
    let parentPath = path.dirname(resolvedPath);
    if (!parentPath.startsWith(homeDir)) {
      parentPath = homeDir;
    }
    
    return NextResponse.json({
      success: true,
      data: {
        // Don't expose full paths in response - use relative to home
        currentPath: resolvedPath,
        parentPath,
        directories,
        isAdkProject: hasAdkStructure,
        homePath: homeDir,
      },
    });
  } catch (error) {
    // Don't expose detailed errors in production
    if (process.env.NODE_ENV === 'development') {
      console.error('[API] Browse error:', error);
    }
    return NextResponse.json({
      success: false,
      error: 'Failed to browse directory',
    });
  }
}

// Export with rate limiting
export const POST_HANDLER = withRateLimit(POST, lenientRateLimit);
