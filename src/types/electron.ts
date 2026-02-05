/**
 * Type definitions for Electron API exposed via preload
 */

export interface DeveloperEditionConfig {
  woInstance: string;
  woApiKey: string;
  woEntitlementKey: string;
  woSource?: 'myibm' | 'passport' | 'techzone';
  woSkipLogin?: boolean;
}

export interface ServerStartResult {
  success: boolean;
  message?: string;
  error?: string;
  pid?: number | null;
}

export interface ServerStopResult {
  success: boolean;
  message?: string;
  error?: string;
}

export interface ServerStatus {
  status: 'running' | 'stopped';
  pid: number | null;
  port: number;
}

export interface CLICheckResult {
  available: boolean;
}

export interface DeveloperEditionAPI {
  start: (config: DeveloperEditionConfig) => Promise<ServerStartResult>;
  stop: () => Promise<ServerStopResult>;
  getStatus: () => Promise<ServerStatus>;
  checkCLI: () => Promise<CLICheckResult>;
}

export interface ElectronAPI {
  getAppInfo: () => {
    platform: string;
    isElectron: boolean;
  };
  developerEdition: DeveloperEditionAPI;
  send: (channel: string, data: unknown) => void;
  receive: (channel: string, func: (...args: unknown[]) => void) => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

/**
 * Check if we're running in Electron
 */
export function isElectron(): boolean {
  return typeof window !== 'undefined' && !!window.electronAPI;
}

/**
 * Get the Electron API, or null if not running in Electron
 */
export function getElectronAPI(): ElectronAPI | null {
  if (typeof window === 'undefined') return null;
  return window.electronAPI || null;
}
