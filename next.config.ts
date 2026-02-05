import type { NextConfig } from "next";

/**
 * Security headers for the application
 * Implements defense-in-depth browser security features
 */
const securityHeaders = [
  // Prevent clickjacking attacks
  {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN',
  },
  // Prevent MIME type sniffing
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  // Enable XSS filter in older browsers
  {
    key: 'X-XSS-Protection',
    value: '1; mode=block',
  },
  // Control referrer information
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  // Permissions policy - restrict dangerous features
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  },
  // Content Security Policy - restrict resource loading
  // Note: Using report-only in development, enforce in production
  {
    key: process.env.NODE_ENV === 'production' 
      ? 'Content-Security-Policy' 
      : 'Content-Security-Policy-Report-Only',
    value: [
      "default-src 'self'",
      // Allow scripts from self and inline (needed for Next.js)
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      // Allow styles from self and inline
      "style-src 'self' 'unsafe-inline'",
      // Allow images from self and data URIs
      "img-src 'self' data: blob:",
      // Allow fonts from self
      "font-src 'self'",
      // Allow connections to self and Orchestrate endpoints
      "connect-src 'self' http://localhost:* https://*.ibm.com wss://*.ibm.com",
      // Allow frames from same origin only
      "frame-ancestors 'self'",
      // Form submissions only to self
      "form-action 'self'",
      // Restrict base URI
      "base-uri 'self'",
      // Restrict object embedding
      "object-src 'none'",
    ].join('; '),
  },
];

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  
  // Enable standalone output for Electron packaging
  output: 'standalone',
  
  // Security headers
  async headers() {
    return [
      {
        // Apply to all routes
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  
  // Disable X-Powered-By header
  poweredByHeader: false,
};

export default nextConfig;
