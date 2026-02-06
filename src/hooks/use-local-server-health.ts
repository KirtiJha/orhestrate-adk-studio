/**
 * Hook to manage local Developer Edition server connection
 * Checks actual server health and provides status
 */

import { useState, useEffect, useCallback } from 'react';
import { getElectronAPI } from '@/types/electron';
import { useDeveloperEditionStore } from '@/lib/store/developer-edition-store';

export interface LocalServerStatus {
  isConnected: boolean;
  isChecking: boolean;
  lastChecked: Date | null;
  error: string | null;
}

/**
 * Hook to check and monitor local Developer Edition server health
 */
export function useLocalServerHealth(pollInterval: number = 0) {
  const [status, setStatus] = useState<LocalServerStatus>({
    isConnected: false,
    isChecking: true,
    lastChecked: null,
    error: null,
  });
  
  const { setServerStatus } = useDeveloperEditionStore();

  const checkHealth = useCallback(async () => {
    setStatus(prev => ({ ...prev, isChecking: true }));
    
    try {
      // Try Electron API first (more reliable in packaged app)
      const api = getElectronAPI();
      if (api) {
        const serverStatus = await api.developerEdition.getStatus();
        const isConnected = serverStatus.status === 'running';
        setServerStatus(serverStatus.status);
        setStatus({
          isConnected,
          isChecking: false,
          lastChecked: new Date(),
          error: null,
        });
        return isConnected;
      }
      
      // Fall back to direct health check (for browser dev mode)
      const response = await fetch('http://localhost:4321/api/v1/health/alive', {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      
      const isConnected = response.ok;
      setStatus({
        isConnected,
        isChecking: false,
        lastChecked: new Date(),
        error: null,
      });
      return isConnected;
    } catch (err) {
      setStatus({
        isConnected: false,
        isChecking: false,
        lastChecked: new Date(),
        error: err instanceof Error ? err.message : 'Connection failed',
      });
      return false;
    }
  }, [setServerStatus]);

  // Initial check
  useEffect(() => {
    let isMounted = true;
    
    const doCheck = async () => {
      if (isMounted) {
        await checkHealth();
      }
    };
    
    doCheck();
    
    return () => {
      isMounted = false;
    };
  }, [checkHealth]);

  // Optional polling
  useEffect(() => {
    if (pollInterval > 0) {
      const interval = setInterval(checkHealth, pollInterval);
      return () => clearInterval(interval);
    }
  }, [pollInterval, checkHealth]);

  return {
    ...status,
    checkHealth,
  };
}

/**
 * Simple function to check if local server is running (one-time check)
 */
export async function checkLocalServerHealth(): Promise<boolean> {
  try {
    // Try Electron API first
    const api = getElectronAPI();
    if (api) {
      const status = await api.developerEdition.getStatus();
      return status.status === 'running';
    }
    
    // Fall back to direct health check
    const response = await fetch('http://localhost:4321/api/v1/health/alive', {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
