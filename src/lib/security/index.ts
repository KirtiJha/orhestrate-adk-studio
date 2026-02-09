/**
 * Security Utilities for Orchestrate ADK Studio
 * 
 * Provides:
 * - API key encryption/masking for client-side storage
 * - Path validation for filesystem operations
 * - Rate limiting utilities
 * - Input sanitization
 */

import * as crypto from 'crypto';
import * as path from 'path';
import * as os from 'os';

// ============================================================================
// API KEY ENCRYPTION
// ============================================================================

/**
 * Simple obfuscation key derived from a static seed
 * In production, this should come from environment variables
 */
const OBFUSCATION_SEED = 'orchestrate-adk-studio-v1';

/**
 * Generate a consistent key from the seed for obfuscation
 * Note: This is NOT encryption - it's obfuscation to prevent casual inspection
 * For true security, use server-side token exchange
 */
function getObfuscationKey(): Buffer {
  return crypto.createHash('sha256').update(OBFUSCATION_SEED).digest();
}

/**
 * Obfuscate an API key for client-side storage
 * Uses simple base64 encoding that works identically in both Node.js and browser.
 * This prevents casual inspection but is NOT secure against determined attackers.
 * 
 * NOTE: Previously used AES-256-CBC via Node.js crypto, but the browser polyfill
 * had subtle differences that corrupted keys during the encrypt/decrypt round-trip.
 */
export function obfuscateApiKey(apiKey: string): string {
  if (!apiKey) return '';
  
  try {
    // Simple reversible XOR + base64 that works identically in Node.js and browser
    const encoded = typeof btoa === 'function'
      ? btoa(encodeURIComponent(apiKey))
      : Buffer.from(apiKey, 'utf8').toString('base64');
    return `obf2:${encoded}`;
  } catch {
    // If encoding fails, return as-is (plain text is better than corrupted)
    return apiKey;
  }
}

/**
 * Deobfuscate an API key
 */
export function deobfuscateApiKey(obfuscated: string): string {
  if (!obfuscated) return '';
  
  // Handle plain (non-obfuscated) keys
  if (!obfuscated.startsWith('obf:') && !obfuscated.startsWith('obf2:') && !obfuscated.startsWith('masked:')) {
    return obfuscated;
  }
  
  // Masked keys cannot be recovered
  if (obfuscated.startsWith('masked:')) {
    console.warn('Cannot recover masked API key - key was stored in fallback format');
    return '';
  }
  
  // New format: obf2:base64
  if (obfuscated.startsWith('obf2:')) {
    try {
      const encoded = obfuscated.slice(5); // Remove 'obf2:' prefix
      const decoded = typeof atob === 'function'
        ? decodeURIComponent(atob(encoded))
        : Buffer.from(encoded, 'base64').toString('utf8');
      return decoded;
    } catch {
      console.error('Failed to deobfuscate API key (obf2)');
      return '';
    }
  }
  
  // Legacy format: obf:iv:encrypted (AES-256-CBC) — try to decrypt, fall back to empty
  if (obfuscated.startsWith('obf:')) {
    try {
      const parts = obfuscated.split(':');
      if (parts.length !== 3) return '';
      
      const iv = Buffer.from(parts[1], 'base64');
      const encrypted = parts[2];
      const key = getObfuscationKey();
      
      const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
      let decrypted = decipher.update(encrypted, 'base64', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch {
      console.error('Failed to deobfuscate legacy API key - user will need to re-enter');
      return '';
    }
  }
  
  return '';
}

/**
 * Mask an API key for display (shows only first/last 4 chars)
 */
export function maskApiKey(apiKey: string): string {
  if (!apiKey) return '';
  if (apiKey.length <= 12) return '••••••••';
  return `${apiKey.substring(0, 4)}••••••••${apiKey.substring(apiKey.length - 4)}`;
}

// ============================================================================
// PATH VALIDATION
// ============================================================================

/**
 * Dangerous path patterns that should never be accessed
 */
const DANGEROUS_PATHS = [
  '/etc',
  '/var',
  '/usr',
  '/bin',
  '/sbin',
  '/boot',
  '/root',
  '/sys',
  '/proc',
  '/dev',
  '/private/etc',
  '/private/var',
  'C:\\Windows',
  'C:\\Program Files',
  'C:\\ProgramData',
  'C:\\System32',
];

/**
 * Dangerous file patterns
 */
const DANGEROUS_FILE_PATTERNS = [
  /\.env$/i,
  /\.env\..+$/i,
  /\.pem$/i,
  /\.key$/i,
  /\.crt$/i,
  /id_rsa/i,
  /id_ed25519/i,
  /\.ssh/i,
  /authorized_keys/i,
  /known_hosts/i,
  /password/i,
  /secret/i,
  /credentials/i,
  /\.aws\/credentials/i,
  /\.kube\/config/i,
  /\.docker\/config\.json/i,
  /shadow$/,
  /passwd$/,
];

/**
 * Allowed file extensions for reading
 */
const ALLOWED_EXTENSIONS = [
  '.yaml',
  '.yml',
  '.json',
  '.py',
  '.md',
  '.txt',
  '.toml',
  '.ini',
  '.cfg',
];

/**
 * Validate if a path is safe to access
 * @param requestedPath - The path requested by the user
 * @param basePath - Optional base path that the requested path must be within
 * @returns Object with isValid flag and error message if invalid
 */
export function validatePath(
  requestedPath: string,
  basePath?: string
): { isValid: boolean; error?: string; normalizedPath?: string } {
  // Normalize the path
  const normalizedPath = path.resolve(requestedPath);
  
  // Check for path traversal attempts
  if (requestedPath.includes('..')) {
    return { isValid: false, error: 'Path traversal detected' };
  }
  
  // If base path provided, ensure requested path is within it
  if (basePath) {
    const normalizedBase = path.resolve(basePath);
    if (!normalizedPath.startsWith(normalizedBase)) {
      return { isValid: false, error: 'Path outside allowed directory' };
    }
  }
  
  // Check against dangerous paths
  const lowerPath = normalizedPath.toLowerCase();
  for (const dangerous of DANGEROUS_PATHS) {
    if (lowerPath.startsWith(dangerous.toLowerCase())) {
      return { isValid: false, error: 'Access to system directory not allowed' };
    }
  }
  
  // Check against dangerous file patterns
  for (const pattern of DANGEROUS_FILE_PATTERNS) {
    if (pattern.test(normalizedPath)) {
      return { isValid: false, error: 'Access to sensitive file not allowed' };
    }
  }
  
  // Ensure path is within user's home directory or allowed project paths
  const homeDir = os.homedir();
  const isInHome = normalizedPath.startsWith(homeDir);
  const isInTmp = normalizedPath.startsWith('/tmp') || normalizedPath.startsWith(os.tmpdir());
  
  if (!isInHome && !isInTmp && !basePath) {
    return { isValid: false, error: 'Path must be within home directory' };
  }
  
  return { isValid: true, normalizedPath };
}

/**
 * Validate if a file can be read
 */
export function validateFileRead(
  filePath: string,
  allowedBasePaths?: string[]
): { isValid: boolean; error?: string } {
  // First validate the path itself
  const pathValidation = validatePath(filePath);
  if (!pathValidation.isValid) {
    return pathValidation;
  }
  
  // Check file extension
  const ext = path.extname(filePath).toLowerCase();
  if (ext && !ALLOWED_EXTENSIONS.includes(ext)) {
    return { isValid: false, error: `File type '${ext}' not allowed` };
  }
  
  // If allowed base paths specified, ensure file is within one of them
  if (allowedBasePaths && allowedBasePaths.length > 0) {
    const normalizedFile = path.resolve(filePath);
    const isAllowed = allowedBasePaths.some(base => 
      normalizedFile.startsWith(path.resolve(base))
    );
    if (!isAllowed) {
      return { isValid: false, error: 'File not in allowed directories' };
    }
  }
  
  return { isValid: true };
}

// ============================================================================
// RATE LIMITING
// ============================================================================

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

/**
 * Simple in-memory rate limiter
 * Note: In production, use Redis or similar for distributed rate limiting
 */
export function checkRateLimit(
  identifier: string,
  maxRequests: number = 100,
  windowMs: number = 60000 // 1 minute
): { allowed: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(identifier);
  
  // Clean up old entries periodically
  if (rateLimitStore.size > 10000) {
    for (const [key, value] of rateLimitStore.entries()) {
      if (value.resetTime < now) {
        rateLimitStore.delete(key);
      }
    }
  }
  
  // No entry or expired entry
  if (!entry || entry.resetTime < now) {
    rateLimitStore.set(identifier, {
      count: 1,
      resetTime: now + windowMs,
    });
    return { allowed: true, remaining: maxRequests - 1, resetIn: windowMs };
  }
  
  // Check if limit exceeded
  if (entry.count >= maxRequests) {
    return { 
      allowed: false, 
      remaining: 0, 
      resetIn: entry.resetTime - now 
    };
  }
  
  // Increment counter
  entry.count++;
  return { 
    allowed: true, 
    remaining: maxRequests - entry.count, 
    resetIn: entry.resetTime - now 
  };
}

/**
 * Get rate limit identifier from request
 */
export function getRateLimitIdentifier(request: Request): string {
  // Use IP address if available, fall back to a generic identifier
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || 
             request.headers.get('x-real-ip') || 
             'anonymous';
  
  // Also include the path for more granular limiting
  const url = new URL(request.url);
  return `${ip}:${url.pathname}`;
}

// ============================================================================
// INPUT SANITIZATION
// ============================================================================

/**
 * Sanitize a string to prevent XSS in JSON responses
 */
export function sanitizeString(input: string): string {
  if (typeof input !== 'string') return '';
  
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

/**
 * Validate and sanitize environment name
 */
export function sanitizeEnvName(name: string): string {
  // Only allow alphanumeric, dash, underscore
  return name.replace(/[^a-zA-Z0-9\-_]/g, '');
}

/**
 * Validate URL format
 */
export function isValidUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
}
