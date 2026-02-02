/**
 * API Route: Read Local File
 * POST /api/repositories/file
 * 
 * Reads content of a local file for diff comparison
 */

import { NextRequest, NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';

interface FileRequest {
  filePath: string;
}

export async function POST(request: NextRequest) {
  try {
    const body: FileRequest = await request.json();
    const { filePath } = body;

    if (!filePath) {
      return NextResponse.json(
        { success: false, error: 'File path is required' },
        { status: 400 }
      );
    }

    // Resolve to absolute path
    const absolutePath = path.resolve(filePath);

    // Security check - prevent directory traversal outside allowed paths
    // For now, we'll allow any path but you might want to restrict this
    if (!absolutePath) {
      return NextResponse.json(
        { success: false, error: 'Invalid file path' },
        { status: 400 }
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
      filePath: absolutePath,
      size: stat.size,
      lastModified: stat.mtime.toISOString(),
    });
  } catch (error) {
    console.error('Error reading file:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to read file'
      },
      { status: 500 }
    );
  }
}
