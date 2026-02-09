# Orchestrate ADK Studio v1.0.0 🚀

**First Official Release**

A unified desktop application for IBM watsonx Orchestrate ADK - Build, import, and transfer agents, tools, and resources across local and remote environments.

---

## ✨ Key Features

### Multi-Environment Management
- 🔄 Connect to multiple Orchestrate instances (Cloud, CPD, Developer Edition)
- 🏠 Built-in Developer Edition server management (start/stop/status)
- 🔐 Secure credential storage per environment
- 🎯 Quick environment switching with visual status indicators

### Component Management
- 🤖 **Agents**: List, view, and manage agents across environments
- 🛠️ **Tools**: Browse and manage tools from CLI and REST API
- 📦 **Toolkits**: Organize and manage tool collections
- 🔌 **Connections**: Configure and manage API connections
- 📚 **Knowledge Bases**: View and manage knowledge base configurations
- 🧠 **Models**: Browse available LLM models

### Import & Export
- 📥 Import components from local file system or git repositories
- 📂 Browse YAML files with syntax highlighting and validation
- 🔍 Conflict detection and resolution
- ✅ Batch import with validation feedback

### Developer Experience
- 🖥️ Native desktop app for macOS (Intel & Apple Silicon)
- 🌙 Dark mode support
- ⚡ Fast, responsive UI built with Next.js 16 and React
- 🔄 Auto-updates enabled (checks for new releases automatically)
- 📊 Real-time activity logging

---

## 🏗️ Technical Stack

- **Frontend**: Next.js 16.1.6, React, TailwindCSS, Radix UI
- **Desktop**: Electron 40.1.0 with standalone Next.js server
- **Auto-Updates**: electron-updater with GitHub releases
- **API Integration**: REST API client for watsonx Orchestrate
- **CLI Integration**: Direct orchestrate CLI integration with PATH resolution

---

## 🐛 Bug Fixes in This Release

### Developer Edition Server Management
- ✅ Fixed server start/stop with proper health check polling
- ✅ Resolved spinner state issues during server operations
- ✅ Improved server status detection (starting, running, stopped, error states)
- ✅ Added context-aware dashboard cards for local environments

### Data Fetching & API Integration
- ✅ Fixed tools API returning 0 results in packaged app (CLI PATH resolution)
- ✅ Added REST API fallback for tools, toolkits, and connections
- ✅ Improved error handling and retry logic
- ✅ Fixed environment indicator showing green dot on wrong environment

### UI/UX Improvements
- ✅ Delayed data fetch after server start (5s grace period)
- ✅ Progress indicators for server operations
- ✅ Elapsed time counter during server startup
- ✅ Better error messages and status feedback

---

## 📦 Installation

### macOS

**Intel Macs:**
Download: `Orchestrate ADK Studio-1.0.0.dmg`

**Apple Silicon (M1/M2/M3):**
Download: `Orchestrate ADK Studio-1.0.0-arm64.dmg`

**Installation Steps:**
1. Download the appropriate DMG file for your Mac
2. Open the DMG and drag "Orchestrate ADK Studio" to Applications
3. Launch from Applications folder
4. If prompted by Gatekeeper, go to System Settings → Privacy & Security → Allow

---

## ⚙️ Prerequisites

### For Local Developer Edition:
- **orchestrate CLI** installed (`pip install orchestrate-adk`)
- Installed in one of these locations:
  - `~/.local/bin/orchestrate`
  - `/usr/local/bin/orchestrate`
  - `/opt/homebrew/bin/orchestrate`
- Docker Desktop running (for local server)

### For Remote Environments (Cloud/CPD):
- Valid API endpoint and API key
- Network access to the Orchestrate instance

---

## 🚀 Getting Started

1. **Launch the app**
2. **Go to Settings** (⚙️ icon in sidebar)
3. **Configure your first environment**:
   - For local: Click "Start Server" if Developer Edition is configured
   - For remote: Add a new environment with API endpoint and key
4. **Switch to Dashboard** and start managing your Orchestrate components!

---

## 📋 Known Limitations

- macOS only (Windows/Linux support planned)
- Requires orchestrate CLI v0.7+ for local environments
- Auto-updates require GitHub Enterprise access

---

## 🔗 Resources

- **Documentation**: [orchestrate-adk-dashboard README](https://github.ibm.com/kirtijha/orchestrate-adk-studio/blob/main/README.md)
- **watsonx Orchestrate ADK**: [Official Documentation](https://www.ibm.com/docs/watsonx-orchestrate)
- **Issues**: [Report bugs or request features](https://github.ibm.com/kirtijha/orchestrate-adk-studio/issues)

---

## 📝 Changelog

See [commit history](https://github.ibm.com/kirtijha/orchestrate-adk-studio/commits/main) for detailed changes:
- Initial release with full feature set
- Server management for Developer Edition
- Multi-environment support
- Import/export functionality
- Auto-update infrastructure

---

**Full Changelog**: https://github.ibm.com/kirtijha/orchestrate-adk-studio/commits/v1.0.0
