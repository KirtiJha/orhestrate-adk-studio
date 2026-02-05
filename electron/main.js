/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, Menu, shell, nativeImage, dialog } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const { autoUpdater } = require('electron-updater');

// Keep a global reference of the window object
let mainWindow;
let nextServer;
const isDev = process.env.NODE_ENV === 'development';
const PORT = process.env.PORT || 3000;

// App info
const APP_NAME = 'Orchestrate ADK Studio';

// Configure auto-updater
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;

// Auto-updater event handlers
function setupAutoUpdater() {
  if (isDev) {
    console.log('Auto-updater disabled in development mode');
    return;
  }

  // Check for updates
  autoUpdater.checkForUpdates().catch((err) => {
    console.log('Update check failed:', err.message);
  });

  // Update available
  autoUpdater.on('update-available', (info) => {
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Update Available',
      message: `A new version (${info.version}) is available!`,
      detail: 'Would you like to download it now?',
      buttons: ['Download', 'Later'],
      defaultId: 0,
      cancelId: 1,
    }).then((result) => {
      if (result.response === 0) {
        autoUpdater.downloadUpdate();
      }
    });
  });

  // Update not available
  autoUpdater.on('update-not-available', () => {
    console.log('App is up to date');
  });

  // Download progress
  autoUpdater.on('download-progress', (progressObj) => {
    const percent = Math.round(progressObj.percent);
    if (mainWindow) {
      mainWindow.setProgressBar(percent / 100);
      mainWindow.setTitle(`${APP_NAME} - Downloading update ${percent}%`);
    }
  });

  // Update downloaded
  autoUpdater.on('update-downloaded', (info) => {
    if (mainWindow) {
      mainWindow.setProgressBar(-1);
      mainWindow.setTitle(APP_NAME);
    }
    
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Update Ready',
      message: `Version ${info.version} has been downloaded.`,
      detail: 'The update will be installed when you restart the app.',
      buttons: ['Restart Now', 'Later'],
      defaultId: 0,
      cancelId: 1,
    }).then((result) => {
      if (result.response === 0) {
        autoUpdater.quitAndInstall(false, true);
      }
    });
  });

  // Error handling
  autoUpdater.on('error', (err) => {
    console.error('Auto-updater error:', err.message);
  });
}

// Function to manually check for updates (from menu)
function checkForUpdates() {
  if (isDev) {
    dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Development Mode',
      message: 'Auto-updates are disabled in development mode.',
    });
    return;
  }

  autoUpdater.checkForUpdates().then((result) => {
    if (!result || !result.updateInfo) {
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'No Updates',
        message: 'You are running the latest version.',
      });
    }
  }).catch((err) => {
    dialog.showMessageBox(mainWindow, {
      type: 'error',
      title: 'Update Check Failed',
      message: 'Could not check for updates.',
      detail: err.message,
    });
  });
}

// Get icon path based on environment
function getIconPath() {
  if (isDev) {
    return path.join(__dirname, '../public/icon.png');
  }
  // In production, use the build icon
  if (process.platform === 'darwin') {
    return path.join(__dirname, '../build/icon.icns');
  } else if (process.platform === 'win32') {
    return path.join(__dirname, '../build/icon.ico');
  }
  return path.join(__dirname, '../build/icon.png');
}

function createWindow() {
  // Create app icon
  const iconPath = getIconPath();
  let appIcon;
  try {
    appIcon = nativeImage.createFromPath(iconPath);
  } catch (e) {
    console.warn('Could not load app icon:', e);
  }

  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    title: APP_NAME,
    icon: appIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    backgroundColor: '#0a0a0a',
    show: false,
  });

  // Set dock icon on macOS
  if (process.platform === 'darwin' && appIcon) {
    app.dock.setIcon(appIcon);
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Load the app
  const url = `http://localhost:${PORT}`;
  
  // Wait for server then load
  const loadApp = () => {
    mainWindow.loadURL(url).catch(() => {
      // Retry after 1 second if server not ready
      setTimeout(loadApp, 1000);
    });
  };

  if (isDev) {
    loadApp();
    // Open DevTools in development
    mainWindow.webContents.openDevTools();
  } else {
    loadApp();
  }

  // Handle external links
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Cleanup on close
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Create application menu
function createMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
    // App menu (macOS only)
    ...(isMac ? [{
      label: APP_NAME,
      submenu: [
        { role: 'about', label: `About ${APP_NAME}` },
        { type: 'separator' },
        {
          label: 'Preferences...',
          accelerator: 'Cmd+,',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/settings`);
            }
          }
        },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    }] : []),

    // File menu
    {
      label: 'File',
      submenu: [
        {
          label: 'New Transfer',
          accelerator: 'CmdOrCtrl+T',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/transfer`);
            }
          }
        },
        {
          label: 'Import from Repository',
          accelerator: 'CmdOrCtrl+I',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/import`);
            }
          }
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' }
      ]
    },

    // Edit menu
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    },

    // View menu
    {
      label: 'View',
      submenu: [
        {
          label: 'Dashboard',
          accelerator: 'CmdOrCtrl+1',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard`);
            }
          }
        },
        {
          label: 'Agents',
          accelerator: 'CmdOrCtrl+2',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/agents`);
            }
          }
        },
        {
          label: 'Tools',
          accelerator: 'CmdOrCtrl+3',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/tools`);
            }
          }
        },
        {
          label: 'Toolkits',
          accelerator: 'CmdOrCtrl+4',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/toolkits`);
            }
          }
        },
        {
          label: 'Connections',
          accelerator: 'CmdOrCtrl+5',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/connections`);
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Transfer',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/transfer`);
            }
          }
        },
        {
          label: 'Environments',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/environments`);
            }
          }
        },
        {
          label: 'Activity',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/settings`);
            }
          }
        },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },

    // Window menu
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        ...(isMac ? [
          { type: 'separator' },
          { role: 'front' },
          { type: 'separator' },
          { role: 'window' }
        ] : [
          { role: 'close' }
        ])
      ]
    },

    // Help menu
    {
      label: 'Help',
      submenu: [
        {
          label: 'About Orchestrate ADK Studio',
          click: () => {
            if (mainWindow) {
              mainWindow.loadURL(`http://localhost:${PORT}/dashboard/about`);
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Check for Updates...',
          click: () => {
            checkForUpdates();
          }
        },
        { type: 'separator' },
        {
          label: 'IBM watsonx Orchestrate Documentation',
          click: async () => {
            await shell.openExternal('https://www.ibm.com/docs/en/watsonx/watson-orchestrate');
          }
        },
        {
          label: 'ADK Documentation',
          click: async () => {
            await shell.openExternal('https://github.com/IBM/watson-orchestrate-developer-toolkit');
          }
        },
        { type: 'separator' },
        {
          label: 'Report an Issue',
          click: async () => {
            await shell.openExternal('https://github.ibm.com/kirtijha/orchestrate-adk-studio/issues');
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// Start Next.js server in production
function startNextServer() {
  return new Promise((resolve, reject) => {
    if (isDev) {
      // In dev, assume next dev is running externally
      resolve();
      return;
    }

    const serverPath = path.join(__dirname, '../.next/standalone/server.js');
    
    nextServer = spawn('node', [serverPath], {
      cwd: path.join(__dirname, '..'),
      env: {
        ...process.env,
        PORT: PORT.toString(),
        NODE_ENV: 'production',
      },
      stdio: 'pipe',
    });

    nextServer.stdout.on('data', (data) => {
      console.log(`Next.js: ${data}`);
      if (data.toString().includes('Ready') || data.toString().includes('started')) {
        resolve();
      }
    });

    nextServer.stderr.on('data', (data) => {
      console.error(`Next.js Error: ${data}`);
    });

    nextServer.on('error', (err) => {
      console.error('Failed to start Next.js server:', err);
      reject(err);
    });

    // Resolve after timeout as fallback
    setTimeout(resolve, 3000);
  });
}

// App lifecycle
app.whenReady().then(async () => {
  createMenu();
  
  try {
    await startNextServer();
  } catch (err) {
    console.error('Server start error:', err);
  }
  
  createWindow();
  
  // Setup auto-updater after window is created
  setupAutoUpdater();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  // Kill the Next.js server
  if (nextServer) {
    nextServer.kill();
  }
});

// Handle certificate errors for localhost
app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  if (url.startsWith('http://localhost')) {
    event.preventDefault();
    callback(true);
  } else {
    callback(false);
  }
});
