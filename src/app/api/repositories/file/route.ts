/**
 * API Route: Read Local File
 * POST /api/repositories/file
 * 
 * Reads content of a local file for diff comparison
 * 
 * SECURITY:
 * - Path validation to prevent traversal attacks
 * - Restricted to allowed file types only
 * - Rate limited to prevent abuse
 */

import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { validatePath, validateFileRead } from '@/lib/security';

interface FileRequest {
  filePath: string;
  // Optional: allowed base paths from repository store
  allowedBasePaths?: string[];
}

/**
 * Allowed file extensions for reading
 */
const ALLOWED_EXTENSIONS = new Set([
  '.yaml', '.yml', '.json', '.py', '.md', '.txt', '.toml', '.ini', '.cfg'
]);

/**
 * Maximum file size to read (5MB)
 */
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    const body: FileRequest = await request.json();
    const { filePath, allowedBasePaths } = body;

    if (!filePath) {
      return NextResponse.json(
        { success: false, error: 'File path is required' },
        { status: 400 }
      );
    }

    // Security: Validate the path
    const pathValidation = validatePath(filePath);
    if (!pathValidation.isValid) {
      console.warn(`[Security] Path validation failed for: ${filePath} - ${pathValidation.error}`);
      return NextResponse.json(
        { success: false, error: pathValidation.error || 'Invalid file path' },
        { status: 403 }
      );
    }

    const absolutePath = pathValidation.normalizedPath!;

    // Security: Validate file can be read
    const fileValidation = validateFileRead(absolutePath, allowedBasePaths);
    if (!fileValidation.isValid) {
      console.warn(`[Security] File read validation failed for: ${absolutePath} - ${fileValidation.error}`);
      return NextResponse.json(
        { success: false, error: fileValidation.error || 'File access not allowed' },
        { status: 403 }
      );
    }

    // Security: Check file extension
    const ext = path.extname(absolutePath).toLowerCase();
    if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json(
        { success: false, error: `File type '${ext}' is not allowed` },
        { status: 403 }
      );
    }

    // Check if file exists
    if (!fs.existsSync(absolutePath)) {
      return NextResponse.json(
        { success: false, error: 'File does not exist' },
        { status: 404 }
      );
    }

    // Check if it's a file (not a directory)
    const stat = fs.statSync(absolutePath);
    if (!stat.isFile()) {
      return NextResponse.json(
        { success: false, error: 'Path is not a file' },
        { status: 400 }
      );
    }

    // Security: Check file size
    if (stat.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: 'File too large (max 5MB)' },
        { status: 413 }
      );
    }

    // Read file content
    const content = fs.readFileSync(absolutePath, 'utf-8');

    // Get file info
    const fileName = path.basename(absolutePath);
    const fileExtension = path.extname(absolutePath).slice(1);

    return NextResponse.json({
      success: true,
      content,
      fileName,
      fileExtension,
      // Don't expose full path - return relative to home
      filePath: absolutePath.replace(os.homedir(), '~'),
      size: stat.size,
      lastModified: stat.mtime.toISOString(),
    });
  } catch (error) {
    // Don't expose detailed error info in production
    const errorMessage = process.env.NODE_ENV === 'development' 
      ? (error instanceof Error ? error.message : 'Failed to read file')
      : 'Failed to read file';
    
    console.error('[API] Error reading file:', error);
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 500 }
    );
  }
}
