import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export async function POST(request: NextRequest) {
  try {
    const { path: requestPath } = await request.json();
    
    // Default to home directory if no path provided
    const targetPath = requestPath || os.homedir();
    
    // Resolve and normalize the path
    const resolvedPath = path.resolve(targetPath);
    
    // Check if path exists and is a directory
    const stats = await fs.stat(resolvedPath);
    if (!stats.isDirectory()) {
      return NextResponse.json({
        success: false,
        error: 'Path is not a directory',
      });
    }
    
    // Read directory contents
    const entries = await fs.readdir(resolvedPath, { withFileTypes: true });
    
    // Filter and map to directory info
    const directories = entries
      .filter(entry => {
        // Only show directories, exclude hidden files (starting with .)
        if (!entry.isDirectory()) return false;
        if (entry.name.startsWith('.')) return false;
        // Exclude common system/node directories
        if (['node_modules', '__pycache__', '.git', 'venv', '.venv'].includes(entry.name)) return false;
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
    
    return NextResponse.json({
      success: true,
      data: {
        currentPath: resolvedPath,
        parentPath: path.dirname(resolvedPath),
        directories,
        isAdkProject: hasAdkStructure,
        homePath: os.homedir(),
      },
    });
  } catch (error) {
    console.error('Browse error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to browse directory',
    });
  }
}
