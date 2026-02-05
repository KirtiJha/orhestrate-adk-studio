/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, Menu, shell, nativeImage, dialog } = require('electron');
const path = require('path');
const { fork } = require('child_process');
const http = require('http');

// Keep a global reference of the window object
let mainWindow;
let serverProcess = null;
const isDev = process.env.NODE_ENV === 'development';
const PORT = process.env.PORT || 3000;

// App info
const APP_NAME = 'Orchestrate ADK Studio';

// Auto-updater (only in production builds)
let autoUpdater;
if (!isDev) {
  try {
    autoUpdater = require('electron-updater').autoUpdater;
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;
  } catch (e) {
    console.log('Auto-updater not available:', e.message);
  }
}

// Auto-updater event handlers
function setupAutoUpdater() {
  if (isDev || !autoUpdater) {
    console.log('Auto-updater disabled');
    return;
  }

  // Check for updates
  autoUpdater.checkForUpdates().catch((err) => {
    console.log('Update check failed:', err.message);
  });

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

  autoUpdater.on('update-not-available', () => {
    console.log('App is up to date');
  });

  autoUpdater.on('download-progress', (progressObj) => {
    const percent = Math.round(progressObj.percent);
    if (mainWindow) {
      mainWindow.setProgressBar(percent / 100);
      mainWindow.setTitle(`${APP_NAME} - Downloading update ${percent}%`);
    }
  });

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

  autoUpdater.on('error', (err) => {
    console.error('Auto-updater error:', err.message);
  });
}

function checkForUpdates() {
  if (isDev || !autoUpdater) {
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
  if (process.platform === 'darwin') {
    return path.join(__dirname, '../build/icon.icns');
  } else if (process.platform === 'win32') {
    return path.join(__dirname, '../build/icon.ico');
  }
  return path.join(__dirname, '../build/icon.png');
}

// Check if server is running
function checkServerHealth(retries = 30) {
  return new Promise((resolve) => {
    const check = (attempt) => {
      http.get(`http://localhost:${PORT}/api/health`, () => {
        resolve(true);
      }).on('error', () => {
        if (attempt < retries) {
          setTimeout(() => check(attempt + 1), 500);
        } else {
          // Even if health check fails, try to load anyway
          resolve(true);
        }
      });
    };
    check(0);
  });
}

function createWindow() {
  const iconPath = getIconPath();
  let appIcon;
  try {
    appIcon = nativeImage.createFromPath(iconPath);
  } catch (e) {
    console.warn('Could not load app icon:', e);
  }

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

  if (process.platform === 'darwin' && appIcon) {
    app.dock.setIcon(appIcon);
  }

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
    }
  });

  const url = `http://localhost:${PORT}`;
  
  const loadApp = () => {
    if (!mainWindow) return;
    
    mainWindow.loadURL(url).catch((err) => {
      console.log('Server not ready, retrying...', err.message);
      if (mainWindow) {
        setTimeout(loadApp, 1000);
      }
    });
  };

  if (isDev) {
    loadApp();
    mainWindow.webContents.openDevTools();
  } else {
    loadApp();
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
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
    {
      label: 'View',
      submenu: [
        {
          label: 'Dashboard',
          accelerator: 'CmdOrCtrl+1',
          click: () => {
            if (mainWindow) mainWindow.loadURL(`http://localhost:${PORT}/dashboard`);
          }
        },
        {
          label: 'Agents',
          accelerator: 'CmdOrCtrl+2',
          click: () => {
            if (mainWindow) mainWindow.loadURL(`http://localhost:${PORT}/dashboard/agents`);
          }
        },
        {
          label: 'Tools',
          accelerator: 'CmdOrCtrl+3',
          click: () => {
            if (mainWindow) mainWindow.loadURL(`http://localhost:${PORT}/dashboard/tools`);
          }
        },
        {
          label: 'Toolkits',
          accelerator: 'CmdOrCtrl+4',
          click: () => {
            if (mainWindow) mainWindow.loadURL(`http://localhost:${PORT}/dashboard/toolkits`);
          }
        },
        {
          label: 'Connections',
          accelerator: 'CmdOrCtrl+5',
          click: () => {
            if (mainWindow) mainWindow.loadURL(`http://localhost:${PORT}/dashboard/connections`);
          }
        },
        { type: 'separator' },
        {
          label: 'Transfer',
          click: () => {
            if (mainWindow) mainWindow.loadURL(`http://localhost:${PORT}/dashboard/transfer`);
          }
        },
        {
          label: 'Environments',
          click: () => {
            if (mainWindow) mainWindow.loadURL(`http://localhost:${PORT}/dashboard/environments`);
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
    {
      label: 'Help',
      submenu: [
        {
          label: 'About Orchestrate ADK Studio',
          click: () => {
            if (mainWindow) mainWindow.loadURL(`http://localhost:${PORT}/dashboard/about`);
          }
        },
        { type: 'separator' },
        {
          label: 'Check for Updates...',
          click: () => checkForUpdates()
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
      console.log('Development mode - expecting external Next.js server');
      resolve();
      return;
    }

    const fs = require('fs');
    const appPath = app.getAppPath();
    const resourcesPath = path.dirname(appPath);
    
    // The standalone server is unpacked from asar
    const unpackedPath = appPath.replace('app.asar', 'app.asar.unpacked');
    const standaloneDir = path.join(unpackedPath, '.next/standalone/orchestrate-adk-dashboard');
    const serverPath = path.join(standaloneDir, 'server.js');
    
    console.log('=== Starting Next.js Server ===');
    console.log('App path:', appPath);
    console.log('Resources path:', resourcesPath);
    console.log('Standalone dir:', standaloneDir);
    console.log('Server path:', serverPath);
    
    // Check if server.js exists
    if (!fs.existsSync(serverPath)) {
      const error = new Error(`Server not found at: ${serverPath}`);
      console.error(error.message);
      reject(error);
      return;
    }

    // Copy static files to the standalone directory
    const staticSrc = path.join(resourcesPath, '.next/static');
    const publicSrc = path.join(resourcesPath, 'public');
    const staticDest = path.join(standaloneDir, '.next/static');
    const publicDest = path.join(standaloneDir, 'public');

    try {
      if (fs.existsSync(staticSrc)) {
        if (!fs.existsSync(staticDest)) {
          console.log('Copying static files...');
          fs.cpSync(staticSrc, staticDest, { recursive: true });
        }
      }
      if (fs.existsSync(publicSrc)) {
        if (!fs.existsSync(publicDest)) {
          console.log('Copying public files...');
          fs.cpSync(publicSrc, publicDest, { recursive: true });
        }
      }
    } catch (err) {
      console.warn('Could not copy static files:', err.message);
    }

    // Use fork to run the server (uses Electron's Node)
    console.log('Forking Next.js server process...');
    
    serverProcess = fork(serverPath, [], {
      cwd: standaloneDir,
      env: {
        ...process.env,
        PORT: PORT.toString(),
        NODE_ENV: 'production',
        HOSTNAME: 'localhost',
      },
      stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
    });

    serverProcess.stdout.on('data', (data) => {
      console.log(`[Next.js] ${data.toString().trim()}`);
    });

    serverProcess.stderr.on('data', (data) => {
      console.error(`[Next.js Error] ${data.toString().trim()}`);
    });

    serverProcess.on('error', (err) => {
      console.error('Server process error:', err);
      reject(err);
    });

    serverProcess.on('exit', (code) => {
      console.log(`Server process exited with code ${code}`);
      serverProcess = null;
    });

    // Wait for server to be ready
    console.log('Waiting for server to be ready...');
    checkServerHealth().then(() => {
      console.log('Server is ready!');
      resolve();
    }).catch(reject);
  });
}

// App lifecycle
app.whenReady().then(async () => {
  createMenu();
  
  try {
    await startNextServer();
  } catch (err) {
    console.error('Server start error:', err);
    dialog.showErrorBox('Server Error', `Failed to start the application server: ${err.message}`);
  }
  
  createWindow();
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
  if (serverProcess) {
    console.log('Killing Next.js server...');
    serverProcess.kill();
    serverProcess = null;
  }
});

app.on('will-quit', () => {
  if (serverProcess) {
    serverProcess.kill();
    serverProcess = null;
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
