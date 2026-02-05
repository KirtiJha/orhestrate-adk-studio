/* eslint-disable @typescript-eslint/no-require-imports */
// Preload script for Electron
// This runs in a sandboxed environment before the renderer process

const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  // App info
  getAppInfo: () => ({
    platform: process.platform,
    isElectron: true,
  }),
  
  // Developer Edition Server Management
  developerEdition: {
    // Start the server with config
    start: (config) => ipcRenderer.invoke('developer-edition:start', config),
    // Stop the server
    stop: () => ipcRenderer.invoke('developer-edition:stop'),
    // Get server status
    getStatus: () => ipcRenderer.invoke('developer-edition:status'),
    // Check if CLI is installed
    checkCLI: () => ipcRenderer.invoke('developer-edition:check-cli'),
  },
  
  // IPC communication (for future use)
  send: (channel, data) => {
    const validChannels = ['toMain'];
    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  
  receive: (channel, func) => {
    const validChannels = ['fromMain'];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => func(...args));
    }
  },
});

// Log that preload ran
console.log('Orchestrate ADK Studio: Preload script loaded');
