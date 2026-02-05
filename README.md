<div align="center">

# 🚀 Orchestrate ADK Studio

### A Cross-Platform Desktop App for Managing Your IBM watsonx Orchestrate AI Agents, Tools, and Workflows

[![Electron](https://img.shields.io/badge/Electron-40-47848f?style=for-the-badge&logo=electron)](https://www.electronjs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Platforms](https://img.shields.io/badge/Platforms-macOS%20|%20Windows%20|%20Linux-green?style=for-the-badge)]()

*A native desktop experience for IBM watsonx Orchestrate development*

[Features](#-features) • [Download](#-download) • [Quick Start](#-quick-start) • [Usage](#-usage) • [Development](#-development)

</div>

---

## 🎯 The Problem We Solve

The **IBM watsonx Orchestrate Agent Development Kit (ADK)** is incredibly powerful, offering CLI utilities and Python modules to build, test, and deploy AI agents. However, working exclusively with the command line can be:

- **Time-consuming** — Running multiple commands to get an overview of your resources
- **Error-prone** — Manually typing complex commands with flags and parameters
- **Lacking visibility** — No unified view of agents, tools, toolkits, and their relationships
- **Difficult to compare** — Hard to see configurations side-by-side across environments
- **Not collaborative** — Team members need CLI expertise to contribute

**Orchestrate ADK Studio bridges this gap** as a native desktop application that provides a visual, intuitive interface while preserving all the power of the underlying CLI. Available for macOS, Windows, and Linux.

---

## ✨ Why Use the Dashboard?

### CLI vs Dashboard Comparison

| Task | Using CLI | Using Dashboard |
|------|-----------|-----------------|
| **List all agents** | `orchestrate agents list` | One click, instant overview with filters |
| **View agent details** | `orchestrate agents list -v` → parse JSON | Click to expand, see tools, collaborators, config |
| **Check all resources** | Run 4+ separate commands | Single dashboard view with live counts |
| **Switch environments** | `orchestrate env activate <name>` | One-click environment switching |
| **Find a specific tool** | `orchestrate tools list \| grep <name>` | Real-time search with instant results |
| **Import from repo** | Navigate + `orchestrate agents import -f` | Browse repos, select components, one-click import || **Export agent/tool** | `orchestrate agents export <id>` | One-click export with auto-dependency bundling |
| **Test an agent** | Write test scripts or use API | Built-in chat with thread history || **Monitor sync status** | No built-in feature | Real-time sync indicators, auto-refresh |
| **Compare configurations** | Manual file comparison | Side-by-side view in detail panels |

### Key Benefits

🎨 **Visual Resource Management** — See all your agents, tools, toolkits, connections, knowledge bases, and models at a glance

⚡ **10x Faster Workflows** — What takes 5 CLI commands happens in one click

🔄 **Smart Caching** — 5-minute cache with background refresh reduces API calls

🌓 **Modern UI/UX** — Dark/light mode, responsive design, beautiful animations

📊 **Unified Dashboard** — Resource distribution charts, quick stats, CLI reference

🔌 **Multi-Environment Support** — Easily manage local, IBM Cloud, AWS, and on-premises deployments

🔍 **Powerful Search & Filters** — Find any resource instantly across your entire workspace

📁 **Repository Import** — Browse local repositories and import agents, tools, toolkits with dependency resolution

💬 **Agent Chat** — Test agents interactively with thread-based conversations and chat history

📤 **Smart Export** — Export agents and tools with automatic dependency bundling and repository integration

---

## 🌟 Features

### Core Features

- **📊 Dashboard Overview**
  - Real-time resource counts (Agents, Tools, Toolkits, Connections, Knowledge Bases, Models)
  - Visual resource distribution charts
  - Quick actions for common tasks
  - CLI command reference with syntax highlighting

- **🤖 Agent Management**
  - List and search all agents
  - View detailed configurations, tools, and collaborators
  - Deploy/undeploy agents between draft and live states
  - View agent channels and chat history

- **🔧 Tools & Toolkits**
  - Browse all available tools with type indicators (Python, OpenAPI, MCP, Flow)
  - Explore toolkit contents and MCP configurations
  - View input/output schemas and connection requirements
  - Filter by toolkit, type, or search

- **🔗 Connections**
  - Manage API connections and credentials
  - View connection status and configurations
  - Support for OAuth, API Key, Bearer, and Basic auth types

- **📚 Knowledge Bases**
  - Manage RAG-enabled knowledge bases
  - View vector index configurations
  - Monitor indexing status and document counts

- **🧠 Models**
  - Browse available LLM chat models
  - View model IDs, tags, and lifecycle information
  - Identify recommended models

- **🌍 Environment Management**
  - Add, edit, and remove Orchestrate environments
  - One-click environment switching
  - Support for local, IBM IAM, MCSP, and CPD deployments
  - Secure API key storage

- **🔁 Environment Transfer**
  - Move agents, tools, toolkits, and connections between environments
  - Step-by-step wizard with validation and conflict detection
  - Detailed transfer logs and history tracking

- **📦 Repository Import**
  - Browse local repositories for ADK components
  - Smart dependency detection and resolution
  - Batch import with proper ordering
  - Support for agents, tools, toolkits, and connections

- **💬 Agent Chat**
  - Test agents with interactive chat interface
  - Thread-based conversation continuity
  - Per-agent chat history stored locally
  - Resume previous conversations anytime
  - View model and thread information

- **📤 CLI Export**
  - Export agents and tools with full dependency bundling
  - Automatic CLI environment synchronization
  - ZIP extraction with folder structure flattening
  - Auto-add exported folder as repository

### UI/UX Features

- 🌓 **Dark/Light Mode** — System-aware theme with manual toggle
- 📱 **Responsive Design** — Works on desktop, tablet, and mobile
- ⚡ **Optimistic Updates** — Instant UI feedback with background sync
- 🎨 **Modern Animations** — Smooth transitions with Framer Motion
- 🔔 **Toast Notifications** — Real-time feedback for all actions
- 📋 **One-Click Copy** — Copy IDs, commands, and configurations easily

---

## � Download

### Pre-built Binaries

Download the latest release for your platform:

| Platform | Download |
|----------|----------|
| **macOS** (Apple Silicon & Intel) | [Orchestrate ADK Studio.dmg](https://github.ibm.com/kirtijha/orchestrate-adk-studio/releases) |
| **Windows** | [Orchestrate ADK Studio Setup.exe](https://github.ibm.com/kirtijha/orchestrate-adk-studio/releases) |
| **Linux** | [Orchestrate ADK Studio.AppImage](https://github.ibm.com/kirtijha/orchestrate-adk-studio/releases) |

---

## 🚀 Quick Start

### Option 1: Run the Desktop App

1. Download and install the app for your platform (see above)
2. Launch **Orchestrate ADK Studio**
3. Navigate to **Environments** and add your Orchestrate instance
4. Start managing your agents, tools, and workflows!

### Option 2: Run from Source (Development)

#### Prerequisites

- **Node.js** 18.x or higher
- **npm**, **yarn**, **pnpm**, or **bun**
- **IBM watsonx Orchestrate** environment with API access
- **ADK CLI** (optional, for advanced operations)

#### Installation

1. **Clone the repository**
   ```bash
   git clone git@github.ibm.com:kirtijha/orchestrate-adk-studio.git
   cd orchestrate-adk-studio
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the desktop app in development mode**
   ```bash
   npm run electron:dev
   ```

   Or run as a web app:
   ```bash
   npm run dev
   # Open http://localhost:3000
   ```

### First-Time Setup

1. Launch the app and navigate to **Environments** from the sidebar
2. Click **Add Environment** and enter:
   - **Name**: A friendly name (e.g., "Local Dev", "Production")
   - **URL**: Your Orchestrate API endpoint
   - **Type**: Select deployment type (local, ibm_iam, mcsp, cpd)
   - **API Key**: Your authentication key
3. Click **Connect** to activate the environment
4. Return to the **Dashboard** to see your resources

---

## 📖 Usage

### Dashboard Navigation

| Section | Description |
|---------|-------------|
| **Dashboard** | Overview with stats, quick actions, and CLI reference |
| **Agents** | Manage AI agents, view configurations, deploy/undeploy |
| **Chat** | Test agents with interactive conversations and thread history |
| **Tools** | Browse and search all available tools |
| **Toolkits** | Explore MCP toolkits and their tools |
| **Connections** | Manage API connections and credentials |
| **Knowledge Bases** | RAG knowledge base management |
| **Models** | Available LLM models for your agents |
| **Environments** | Add and switch between Orchestrate environments |
| **Transfer** | Move components between environments with validation |
| **Import** | Import components from local repositories |
| **About** | Version info, architecture, and helpful links |

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + K` | Open command palette |
| `Ctrl/Cmd + /` | Toggle sidebar |
| `Escape` | Close modals and panels |

### Environment Variables (Optional)

Create a `.env.local` file for default configurations:

```env
# Default Orchestrate endpoint (optional)
NEXT_PUBLIC_DEFAULT_ORCHESTRATE_URL=http://localhost:4321

# Enable debug logging
NEXT_PUBLIC_DEBUG=false
```

---

## 🏗️ Architecture

```
orchestrate-adk-studio/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── api/orchestrate/    # API routes (proxy to Orchestrate)
│   │   └── dashboard/          # Dashboard pages
│   ├── components/             # Reusable UI components
│   │   ├── ui/                 # shadcn/ui components
│   │   └── dashboard/          # Dashboard-specific components
│   ├── lib/                    # Utilities and hooks
│   │   ├── hooks/              # Custom React hooks
│   │   └── store/              # Zustand state management
│   └── types/                  # TypeScript type definitions
├── public/                     # Static assets
└── package.json
```

### Tech Stack

| Technology | Purpose |
|------------|---------|
| **Electron 40** | Cross-platform desktop framework |
| **Next.js 16** | React framework with App Router |
| **React 19** | UI library with Server Components |
| **TypeScript** | Type-safe development |
| **Tailwind CSS 4** | Utility-first styling |
| **shadcn/ui** | High-quality UI components |
| **Zustand** | Lightweight state management |
| **Framer Motion** | Smooth animations |
| **Lucide React** | Beautiful icons |

---

## 📦 Building & Distribution

### Build the Desktop App

```bash
# Build for macOS (both Intel and Apple Silicon)
npm run electron:build

# The installers will be in dist-electron/
```

### Build Output

| File | Platform | Description |
|------|----------|-------------|
| `Orchestrate ADK Studio-x.x.x-arm64.dmg` | macOS Apple Silicon | DMG installer for M1/M2/M3 Macs |
| `Orchestrate ADK Studio-x.x.x.dmg` | macOS Intel | DMG installer for Intel Macs |
| `*.zip` | macOS | ZIP archive (for auto-updates) |
| `*.blockmap` | macOS | Delta update files |

### Sharing the Installer

#### Option 1: GitHub Releases (Recommended)
```bash
# Tag the release
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0

# Upload .dmg files to GitHub Releases via web UI
```

#### Option 2: Direct File Sharing
Upload the `.dmg` files to Google Drive, Dropbox, IBM Box, or internal file servers.

#### Option 3: Internal Artifact Repository  
Upload to Artifactory, Nexus, or similar internal artifact repository.

### Repackaging After Updates

```bash
# 1. Make your code changes

# 2. Update version in package.json
npm version patch   # 1.0.0 → 1.0.1 (bug fixes)
npm version minor   # 1.0.0 → 1.1.0 (new features)
npm version major   # 1.0.0 → 2.0.0 (breaking changes)

# 3. Rebuild the installer
npm run electron:build

# 4. New installers in dist-electron/
```

### Auto-Update Options

The app has built-in auto-update support using `electron-updater`. When a new version is available on GitHub Releases, users will be prompted to download and install it.

#### How Auto-Update Works

1. On app launch, it checks GitHub Releases for new versions
2. If an update is available, a dialog prompts the user
3. User can download the update (with progress bar)
4. After download, user can restart to apply the update
5. Users can also manually check via **Help → Check for Updates...**

#### Publishing a Release

```bash
# 1. Update version
npm version patch   # 1.0.0 → 1.0.1

# 2. Set GitHub token (for IBM GitHub Enterprise)
export GH_TOKEN=your_github_personal_access_token

# 3. Build and publish to GitHub Releases
npm run electron:publish:mac

# Or publish for all platforms
npm run electron:publish
```

**Note:** For IBM GitHub Enterprise (github.ibm.com), you need a Personal Access Token with `repo` scope.

#### Creating a GitHub Personal Access Token

1. Go to **github.ibm.com → Settings → Developer settings → Personal access tokens**
2. Generate a new token with **repo** scope
3. Copy the token and use it as `GH_TOKEN`

#### Manual Release (Alternative)

If you prefer not to use auto-publish:

```bash
# 1. Build the app
npm run electron:build

# 2. Create a release on GitHub manually
# 3. Upload the .dmg, .zip, and .blockmap files from dist-electron/
# 4. Make sure to include the latest.yml file for auto-updates
```

### Building for Other Platforms

```bash
# Windows (requires Windows or Wine on macOS/Linux)
npm run electron:build -- --win

# Linux (requires Linux or Docker)
npm run electron:build -- --linux

# All platforms
npm run electron:build -- --mac --win --linux
```

---

## 🗺️ Roadmap

### Current Version (v0.1.0)
- ✅ Dashboard with resource overview
- ✅ Agent, Tool, Toolkit, Connection management
- ✅ Knowledge Base and Models support
- ✅ Multi-environment management
- ✅ Repository import with dependency resolution
- ✅ Smart caching with auto-sync
- ✅ Dark/Light mode

### Coming Soon (v0.2.0)
- 🔜 **Agent Builder** — Visual agent creation wizard
- 🔜 **Tool Builder** — Create Python/OpenAPI tools visually
- 🔜 **Chat Playground** — Test agents directly in the dashboard
- 🔜 **Diff Viewer** — Compare configurations across environments
- 🔜 **Bulk Operations** — Select multiple resources for batch actions

### Future Plans
- 📋 **Agentic Workflow Designer** — Visual flow builder for complex workflows
- 📊 **Analytics Dashboard** — Usage metrics and performance insights
- 🔄 **Git Integration** — Direct sync with Git repositories
- 👥 **Team Collaboration** — Shared workspaces and access control
- 🧪 **Test Runner** — Run agent tests from the UI
- 📦 **Marketplace** — Discover and share community agents and tools

---

## 🤝 Contributing

We welcome contributions! Here's how you can help:

1. **Fork** the repository
2. **Create** a feature branch (`git checkout -b feature/amazing-feature`)
3. **Commit** your changes (`git commit -m 'Add amazing feature'`)
4. **Push** to the branch (`git push origin feature/amazing-feature`)
5. **Open** a Pull Request

### Development Guidelines

- Follow TypeScript best practices
- Use Tailwind CSS for styling
- Write meaningful commit messages
- Test across light and dark modes
- Ensure responsive design

---

## 📚 Resources

- [IBM watsonx Orchestrate ADK Documentation](https://developer.watson-orchestrate.ibm.com/)
- [ADK CLI Reference](https://developer.watson-orchestrate.ibm.com/public/adk/latest/cli/)
- [Next.js Documentation](https://nextjs.org/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [shadcn/ui Components](https://ui.shadcn.com/)

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- IBM watsonx Orchestrate team for the powerful ADK
- Vercel for Next.js and deployment platform
- shadcn for the beautiful UI components
- The open-source community

---

<div align="center">

**Built with ❤️ for the IBM watsonx Orchestrate community**

*A native desktop experience powered by Electron + Next.js*

[Report Bug](https://github.ibm.com/kirtijha/orchestrate-adk-studio/issues) • [Request Feature](https://github.ibm.com/kirtijha/orchestrate-adk-studio/issues) • [Discussions](https://github.ibm.com/kirtijha/orchestrate-adk-studio/discussions)

</div>
