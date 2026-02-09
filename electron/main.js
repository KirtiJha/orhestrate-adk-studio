/* eslint-disable @typescript-eslint/no-require-imports */
const { app, BrowserWindow, Menu, shell, nativeImage, dialog, ipcMain } = require('electron');
const path = require('path');
const { fork, spawn } = require('child_process');
const http = require('http');
const fs = require('fs');

// Keep a global reference of the window object
let mainWindow;
let serverProcess = null;
let orchestrateServerProcess = null; // Developer Edition server process
let isServerStarting = false; // Track whether server start is in progress
let isServerStopping = false; // Track whether server stop is in progress
const isDev = process.env.NODE_ENV === 'development';
const PORT = process.env.PORT || 3000;

// App info
const APP_NAME = 'Orchestrate ADK Studio';

// Read GitHub Enterprise token from gh CLI config for auto-updater
function getGHEToken() {
  try {
    const fs = require('fs');
    const path = require('path');
    const os = require('os');
    const { execSync } = require('child_process');

    // Method 1: Try gh CLI command (works with keychain-stored tokens)
    try {
      // Build PATH to find gh CLI (same approach as orchestrate CLI)
      const commonPaths = [
        '/usr/local/bin',
        '/opt/homebrew/bin',
        '/usr/bin',
        path.join(os.homedir(), '.local', 'bin'),
        path.join(os.homedir(), 'bin'),
      ];
      const extendedPath = [...commonPaths, process.env.PATH || ''].join(':');
      const token = execSync('gh auth token --hostname github.ibm.com', {
        encoding: 'utf-8',
        timeout: 5000,
        env: { ...process.env, PATH: extendedPath },
      }).trim();
      if (token) {
        console.log('GHE token loaded from gh CLI');
        return token;
      }
    } catch (e) {
      console.log('gh CLI token extraction failed:', e.message);
    }

    // Method 2: Fallback to reading hosts.yml (older gh versions)
    const ghHostsPath = path.join(os.homedir(), '.config', 'gh', 'hosts.yml');
    if (fs.existsSync(ghHostsPath)) {
      const content = fs.readFileSync(ghHostsPath, 'utf-8');
      const lines = content.split('\n');
      let inGHESection = false;
      for (const line of lines) {
        if (line.match(/^github\.ibm\.com:/)) {
          inGHESection = true;
          continue;
        }
        if (inGHESection && line.match(/^\S/)) {
          break;
        }
        if (inGHESection) {
          const tokenMatch = line.match(/oauth_token:\s*(.+)/);
          if (tokenMatch) {
            console.log('GHE token loaded from hosts.yml');
            return tokenMatch[1].trim();
          }
        }
      }
    }
  } catch (e) {
    console.log('Could not read GHE token:', e.message);
  }
  return null;
}

// Auto-updater (only in production builds)
let autoUpdater;
if (!isDev) {
  try {
    // Set GH_TOKEN before initializing auto-updater so it can authenticate with GHE
    const gheToken = getGHEToken();
    if (gheToken) {
      process.env.GH_TOKEN = gheToken;
      console.log('GHE token loaded for auto-updater');
    } else {
      console.log('No GHE token found - auto-updater may not work with GitHub Enterprise');
    }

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

  // Log updater config for debugging
  console.log('Auto-updater feed URL:', JSON.stringify(autoUpdater.getFeedURL()));
  console.log('GH_TOKEN set:', !!process.env.GH_TOKEN);

  // Check for updates
  autoUpdater.checkForUpdates().catch((err) => {
    console.error('Update check failed:', err.message);
    if (err.message.includes('401') || err.message.includes('403') || err.message.includes('404')) {
      console.error('This may be a GitHub Enterprise authentication issue. Ensure gh CLI is authenticated.');
    }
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

// ============================================================================
// DEVELOPER EDITION SERVER MANAGEMENT
// ============================================================================

const ORCHESTRATE_SERVER_PORT = 4321;

// Common paths where orchestrate CLI might be installed
const COMMON_CLI_PATHS = [
  '/usr/local/bin/orchestrate',
  '/opt/homebrew/bin/orchestrate',
  '/usr/bin/orchestrate',
  `${process.env.HOME}/.local/bin/orchestrate`,
  `${process.env.HOME}/bin/orchestrate`,
  `${process.env.HOME}/.orchestrate/bin/orchestrate`,
];

// Cache the found CLI path
let orchestrateCLIPath = null;

/**
 * Find the orchestrate CLI path
 */
function findOrchestrateCLI() {
  // If we already found it, return cached path
  if (orchestrateCLIPath) {
    return orchestrateCLIPath;
  }
  
  // Check common paths
  for (const cliPath of COMMON_CLI_PATHS) {
    try {
      if (fs.existsSync(cliPath)) {
        console.log('Found orchestrate CLI at:', cliPath);
        orchestrateCLIPath = cliPath;
        return cliPath;
      }
    } catch (e) {
      // Ignore errors
    }
  }
  
  return null;
}

/**
 * Check if orchestrate CLI is available
 */
function checkOrchestrateCLI() {
  return new Promise((resolve) => {
    // First check common paths directly
    const directPath = findOrchestrateCLI();
    if (directPath) {
      resolve(true);
      return;
    }
    
    // Fall back to which command with extended PATH
    const extendedPath = [
      process.env.PATH,
      '/usr/local/bin',
      '/opt/homebrew/bin',
      `${process.env.HOME}/.local/bin`,
    ].join(':');
    
    const child = spawn('which', ['orchestrate'], {
      env: { ...process.env, PATH: extendedPath }
    });
    
    let output = '';
    child.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    child.on('close', (code) => {
      if (code === 0 && output.trim()) {
        orchestrateCLIPath = output.trim();
        console.log('Found orchestrate CLI via which:', orchestrateCLIPath);
        resolve(true);
      } else {
        resolve(false);
      }
    });
    
    child.on('error', () => {
      resolve(false);
    });
  });
}

/**
 * Get the orchestrate command (full path or just 'orchestrate')
 */
function getOrchestrateCommand() {
  return orchestrateCLIPath || 'orchestrate';
}

/**
 * Check if Developer Edition server is running
 */
function checkOrchestrateServerHealth() {
  return new Promise((resolve) => {
    http.get(`http://localhost:${ORCHESTRATE_SERVER_PORT}/api/v1/health/alive`, (res) => {
      resolve(res.statusCode === 200);
    }).on('error', () => {
      resolve(false);
    });
  });
}

/**
 * Write environment file for Developer Edition
 */
function writeOrchestrateEnvFile(config) {
  const userDataPath = app.getPath('userData');
  const envPath = path.join(userDataPath, 'orchestrate.env');
  
  const content = `# watsonx Orchestrate Developer Edition Config
# Generated by Orchestrate ADK Studio
# DO NOT EDIT MANUALLY

WO_DEVELOPER_EDITION_SOURCE=${config.woSource || 'myibm'}
WO_INSTANCE=${config.woInstance}
WO_API_KEY=${config.woApiKey}
WO_ENTITLEMENT_KEY=${config.woEntitlementKey}
WO_DEVELOPER_EDITION_SKIP_LOGIN=${config.woSkipLogin || false}
`;
  
  fs.writeFileSync(envPath, content, 'utf8');
  console.log('Wrote orchestrate.env to:', envPath);
  return envPath;
}

/**
 * Start the Developer Edition server
 */
async function startOrchestrateServer(config) {
  // Prevent concurrent starts
  if (isServerStarting) {
    return { success: false, error: 'Server is already starting. Please wait.' };
  }

  // Check if already running
  const isRunning = await checkOrchestrateServerHealth();
  if (isRunning) {
    console.log('Developer Edition server already running');
    return { success: true, message: 'Server already running', pid: null };
  }
  
  isServerStarting = true;
  
  // Check if CLI is available
  const cliAvailable = await checkOrchestrateCLI();
  if (!cliAvailable) {
    isServerStarting = false;
    return { 
      success: false, 
      error: 'orchestrate CLI not found. Please install the watsonx Orchestrate ADK first.' 
    };
  }
  
  // Write env file
  let envPath;
  try {
    envPath = writeOrchestrateEnvFile(config);
  } catch (err) {
    isServerStarting = false;
    return { success: false, error: `Failed to write config: ${err.message}` };
  }
  
  // Start server
  return new Promise((resolve) => {
    console.log('Starting Developer Edition server...');
    console.log('Environment file:', envPath);
    
    const cliCommand = getOrchestrateCommand();
    console.log('Using CLI command:', cliCommand);
    
    // Check if CLI exists before trying to spawn
    if (!cliCommand || (cliCommand !== 'orchestrate' && !fs.existsSync(cliCommand))) {
      console.error('CLI command not found:', cliCommand);
      isServerStarting = false;
      resolve({ success: false, error: `CLI not found at: ${cliCommand}. Please ensure orchestrate is installed.` });
      return;
    }
    
    // Extended PATH for shell execution
    const extendedPath = [
      process.env.PATH,
      '/usr/local/bin',
      '/opt/homebrew/bin',
      `${process.env.HOME}/.local/bin`,
    ].join(':');
    
    orchestrateServerProcess = spawn(cliCommand, ['server', 'start', '-e', envPath], {
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { 
        ...process.env,
        PATH: extendedPath,
      },
    });
    
    let startupError = '';
    let startupOutput = '';
    
    orchestrateServerProcess.stdout.on('data', (data) => {
      const msg = data.toString().trim();
      console.log(`[Orchestrate] ${msg}`);
      startupOutput += msg + '\n';
      
      // Send progress to renderer
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('developer-edition:log', { type: 'stdout', message: msg });
      }
    });
    
    orchestrateServerProcess.stderr.on('data', (data) => {
      const msg = data.toString().trim();
      console.error(`[Orchestrate Error] ${msg}`);
      startupError += msg + '\n';
      
      // Send progress to renderer
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('developer-edition:log', { type: 'stderr', message: msg });
      }
    });
    
    orchestrateServerProcess.on('error', (err) => {
      console.error('Failed to start orchestrate server:', err);
      isServerStarting = false;
      resolve({ success: false, error: `Spawn error: ${err.message}` });
    });
    
    orchestrateServerProcess.on('exit', (code) => {
      console.log(`Orchestrate server exited with code ${code}`);
      if (code !== 0 && code !== null) {
        isServerStarting = false;
        resolve({ success: false, error: startupError || `Server exited with code ${code}` });
      } else if (code === 0) {
        // CLI exits with code 0 after starting Docker containers - this is expected.
        // The server runs inside Docker, not as this process.
        console.log('Startup command completed. Docker containers started. Waiting for services to become ready...');
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('developer-edition:log', { 
            type: 'stdout', 
            message: 'Startup command completed. Waiting for services to become ready...' 
          });
        }
      }
      orchestrateServerProcess = null;
    });
    
    // Poll for server readiness - increase to 5 minutes (300 seconds) for slow startups
    let attempts = 0;
    const maxAttempts = 300; // 5 minutes max
    
    const checkReady = () => {
      attempts++;
      
      // Log progress every 10 seconds
      if (attempts % 10 === 0) {
        console.log(`Still waiting for server... (${attempts}s / ${maxAttempts}s)`);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('developer-edition:progress', { 
            elapsed: attempts, 
            max: maxAttempts 
          });
        }
      }
      
      checkOrchestrateServerHealth().then((ready) => {
        if (ready) {
          console.log('Developer Edition server is ready!');
          isServerStarting = false;
          resolve({ 
            success: true, 
            message: 'Server started successfully',
            pid: orchestrateServerProcess?.pid 
          });
        } else if (attempts < maxAttempts) {
          setTimeout(checkReady, 1000);
        } else {
          isServerStarting = false;
          resolve({ 
            success: false, 
            error: `Server startup timed out after ${maxAttempts} seconds. Check credentials and try again.` 
          });
        }
      });
    };
    
    // Start checking after a brief delay
    setTimeout(checkReady, 2000);
  });
}

/**
 * Stop the Developer Edition server
 */
async function stopOrchestrateServer() {
  isServerStopping = true;
  return new Promise((resolve) => {
    // First try using the CLI
    const cliCommand = getOrchestrateCommand();
    const stopProcess = spawn(cliCommand, ['server', 'stop']);
    
    stopProcess.on('close', (code) => {
      console.log(`orchestrate server stop exited with code ${code}`);
      
      // Also kill our tracked process if any
      if (orchestrateServerProcess) {
        try {
          process.kill(-orchestrateServerProcess.pid, 'SIGTERM');
        } catch (err) {
          // Process may already be dead
          console.log('Process already terminated:', err.message);
        }
        orchestrateServerProcess = null;
      }
      
      isServerStopping = false;
      resolve({ success: true, message: 'Server stopped' });
    });
    
    stopProcess.on('error', (err) => {
      console.error('Error stopping server:', err);
      isServerStopping = false;
      resolve({ success: false, error: err.message });
    });
  });
}

/**
 * Get Developer Edition server status
 */
async function getOrchestrateServerStatus() {
  // Return transient states if a start/stop operation is in progress
  if (isServerStarting) {
    // But check if it's actually ready now (start resolving soon)
    const isReady = await checkOrchestrateServerHealth();
    if (isReady) {
      return { status: 'running', pid: orchestrateServerProcess?.pid || null, port: ORCHESTRATE_SERVER_PORT };
    }
    return { status: 'starting', pid: orchestrateServerProcess?.pid || null, port: ORCHESTRATE_SERVER_PORT };
  }
  if (isServerStopping) {
    return { status: 'stopping', pid: null, port: ORCHESTRATE_SERVER_PORT };
  }
  const isRunning = await checkOrchestrateServerHealth();
  return {
    status: isRunning ? 'running' : 'stopped',
    pid: orchestrateServerProcess?.pid || null,
    port: ORCHESTRATE_SERVER_PORT,
  };
}

// ============================================================================
// IPC HANDLERS FOR DEVELOPER EDITION
// ============================================================================

function setupDeveloperEditionIPC() {
  // Start server
  ipcMain.handle('developer-edition:start', async (event, config) => {
    console.log('IPC: Starting Developer Edition server');
    return await startOrchestrateServer(config);
  });
  
  // Stop server
  ipcMain.handle('developer-edition:stop', async () => {
    console.log('IPC: Stopping Developer Edition server');
    return await stopOrchestrateServer();
  });
  
  // Get status
  ipcMain.handle('developer-edition:status', async () => {
    return await getOrchestrateServerStatus();
  });
  
  // Check if CLI is installed
  ipcMain.handle('developer-edition:check-cli', async () => {
    const available = await checkOrchestrateCLI();
    return { available };
  });
  
  console.log('Developer Edition IPC handlers registered');
}

// ============================================================================
// NEXT.JS SERVER MANAGEMENT
// ============================================================================

// App lifecycle
app.whenReady().then(async () => {
  createMenu();
  setupDeveloperEditionIPC();
  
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
  // Note: We don't stop the Developer Edition server on quit
  // as users may want it to keep running for CLI usage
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
