"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Wrench,
  Package,
  Link2,
  Globe,
  Zap,
  Shield,
  RefreshCw,
  Search,
  FileCode,
  Terminal,
  BookOpen,
  Github,
  ExternalLink,
  Layers,
  Database,
  Settings,
  Activity,
  Clock,
  Rocket,
  Heart,
  Star,
  Monitor,
  Cpu,
  ChevronRight,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Code2,
  Play,
  FileText,
  Lock,
  Palette,
  HelpCircle,
  ArrowLeftRight,
  GitCompareArrows,
  Workflow,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

// Version info
const APP_VERSION = "1.1.6";
const LAST_UPDATED = "February 2026";
const APP_TYPE = "Desktop App";

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring" as const, stiffness: 100, damping: 15 },
  },
};

const slideInLeftVariants = {
  hidden: { opacity: 0, x: -50 },
  visible: { opacity: 1, x: 0, transition: { type: "spring" as const, stiffness: 100 } },
};

const scaleInVariants = {
  hidden: { opacity: 0, scale: 0.8 },
  visible: { opacity: 1, scale: 1, transition: { type: "spring" as const, stiffness: 100 } },
};

// Feature categories with enhanced data
const coreFeatures = [
  {
    icon: Bot,
    title: "Agent Management",
    description: "Create, view, edit, deploy, and delete AI agents with full YAML configuration support.",
    details: ["Native, external & custom agents", "Visual YAML editor", "One-click deployment", "Version control"],
    color: "from-blue-500 to-cyan-500",
    iconBg: "bg-blue-500/10",
    iconColor: "text-blue-500",
  },
  {
    icon: Wrench,
    title: "Tool Management",
    description: "Manage Python, OpenAPI, and MCP tools with schema visualization.",
    details: ["Tool schema viewer", "Binding management", "Export configurations", "Dependency tracking"],
    color: "from-green-500 to-emerald-500",
    iconBg: "bg-green-500/10",
    iconColor: "text-green-500",
  },
  {
    icon: Package,
    title: "Toolkit Management",
    description: "Organize tools into toolkits for reusable configurations.",
    details: ["MCP toolkits", "OpenAPI toolkits", "Langflow support", "Connection binding"],
    color: "from-purple-500 to-violet-500",
    iconBg: "bg-purple-500/10",
    iconColor: "text-purple-500",
  },
  {
    icon: Workflow,
    title: "Agentic Flows",
    description: "Visualize and manage agentic workflows with interactive DAG diagrams.",
    details: ["Flow DAG visualization with zoom/pan", "Theme-aware light/dark rendering", "Full-screen modal with two-panel layout", "Cross-env flow compare & CLI export"],
    color: "from-indigo-500 to-blue-500",
    iconBg: "bg-indigo-500/10",
    iconColor: "text-indigo-500",
  },
  {
    icon: Link2,
    title: "Connection Management",
    description: "Configure API connections with multiple authentication methods.",
    details: ["OAuth 2.0 support", "API Key auth", "Basic auth", "Credential encryption"],
    color: "from-orange-500 to-amber-500",
    iconBg: "bg-orange-500/10",
    iconColor: "text-orange-500",
  },
  {
    icon: Database,
    title: "Knowledge Bases",
    description: "Manage knowledge bases for RAG-enabled intelligent agents.",
    details: ["Vector indexes", "Document management", "Embedding config", "Search preview"],
    color: "from-pink-500 to-rose-500",
    iconBg: "bg-pink-500/10",
    iconColor: "text-pink-500",
  },
  {
    icon: Globe,
    title: "Multi-Environment",
    description: "Connect to multiple Orchestrate instances seamlessly.",
    details: ["SaaS & CPD support", "Environment switching", "Persistent configs", "Draft/Live modes"],
    color: "from-cyan-500 to-teal-500",
    iconBg: "bg-cyan-500/10",
    iconColor: "text-cyan-500",
  },
  {
    icon: ArrowLeftRight,
    title: "Environment Transfer",
    description: "Move components between environments with validation and logs.",
    details: ["Cross-env transfer", "Conflict detection", "Step-by-step wizard", "Transfer history & audit logs"],
    color: "from-emerald-500 to-lime-500",
    iconBg: "bg-emerald-500/10",
    iconColor: "text-emerald-500",
  },
  {
    icon: GitCompareArrows,
    title: "Cross-Environment Compare",
    description: "Diff any resource across environments with side-by-side and unified views.",
    details: ["LCS-based diff algorithm", "Unified & split views", "Smart field normalization", "Color-coded changes"],
    color: "from-teal-500 to-cyan-500",
    iconBg: "bg-teal-500/10",
    iconColor: "text-teal-500",
  },
  {
    icon: Play,
    title: "Agent Chat",
    description: "Test and interact with your agents in real-time conversations.",
    details: ["Thread-based chats", "Chat history per agent", "Resume conversations", "Model info display"],
    color: "from-indigo-500 to-purple-500",
    iconBg: "bg-indigo-500/10",
    iconColor: "text-indigo-500",
  },
  {
    icon: FileCode,
    title: "CLI Export",
    description: "Export agents and tools with full dependency bundling via CLI.",
    details: ["Auto-dependency resolution", "ZIP extraction & flattening", "Auto-repository integration", "Environment sync"],
    color: "from-amber-500 to-yellow-500",
    iconBg: "bg-amber-500/10",
    iconColor: "text-amber-500",
  },
  {
    icon: Monitor,
    title: "Observability Dashboard",
    description: "Monitor all operations with full request/response details per environment.",
    details: ["Auto-capture via global interceptor", "IndexedDB storage with smart truncation", "Per-environment stats & filterable table", "Detail view with req/res/logs/errors"],
    color: "from-rose-500 to-red-500",
    iconBg: "bg-rose-500/10",
    iconColor: "text-rose-500",
  },
];

const featureCategories = [
  {
    id: "resources",
    label: "Resources",
    icon: Database,
    gradient: "from-blue-500 to-cyan-500",
    features: coreFeatures.slice(0, 6),
  },
  {
    id: "environments",
    label: "Environments",
    icon: Globe,
    gradient: "from-cyan-500 to-emerald-500",
    features: coreFeatures.slice(6, 9),
  },
  {
    id: "development",
    label: "Dev & Monitoring",
    icon: Code2,
    gradient: "from-indigo-500 to-rose-500",
    features: coreFeatures.slice(9),
  },
];

const additionalFeatures = [
  { icon: FileCode, title: "Repository Import", description: "Import from local ADK repos with auto-dependency resolution", color: "from-violet-500 to-purple-600", bgColor: "bg-violet-500/10", textColor: "text-violet-500" },
  { icon: Search, title: "Global Search", description: "Search everything with keyboard shortcuts (⌘K)", color: "from-amber-500 to-orange-600", bgColor: "bg-amber-500/10", textColor: "text-amber-500" },
  { icon: RefreshCw, title: "Auto-Sync", description: "Automatic sync with configurable intervals", color: "from-cyan-500 to-blue-600", bgColor: "bg-cyan-500/10", textColor: "text-cyan-500" },
  { icon: Activity, title: "Activity Logs", description: "Track all operations with detailed logging", color: "from-green-500 to-emerald-600", bgColor: "bg-green-500/10", textColor: "text-green-500" },
  { icon: Monitor, title: "Observability", description: "Monitor every API call with request/response inspection", color: "from-red-500 to-rose-600", bgColor: "bg-red-500/10", textColor: "text-red-500" },
  { icon: Shield, title: "Security", description: "Encrypted storage, rate limiting, secure headers", color: "from-rose-500 to-pink-600", bgColor: "bg-rose-500/10", textColor: "text-rose-500" },
  { icon: Zap, title: "Performance", description: "Caching, debouncing, virtual scrolling", color: "from-yellow-500 to-amber-600", bgColor: "bg-yellow-500/10", textColor: "text-yellow-500" },
];

const techStack = [
  { name: "Electron", description: "Desktop framework", icon: "🖥️", color: "from-cyan-500 to-teal-600" },
  { name: "Next.js 16", description: "React framework", icon: "⚡", color: "from-gray-700 to-gray-900" },
  { name: "React 19", description: "UI library", icon: "⚛️", color: "from-blue-400 to-blue-600" },
  { name: "TypeScript", description: "Type safety", icon: "📘", color: "from-blue-600 to-blue-800" },
  { name: "Tailwind CSS", description: "Styling", icon: "🎨", color: "from-cyan-400 to-cyan-600" },
  { name: "Radix UI", description: "Components", icon: "🧩", color: "from-purple-400 to-purple-600" },
  { name: "Zustand", description: "State", icon: "🐻", color: "from-amber-400 to-amber-600" },
  { name: "Dexie.js", description: "IndexedDB", icon: "🗄️", color: "from-teal-400 to-teal-600" },
  { name: "Framer Motion", description: "Animations", icon: "✨", color: "from-pink-400 to-pink-600" },
  { name: "Lucide Icons", description: "Icons", icon: "🎯", color: "from-green-400 to-green-600" },
];

const cliCommands = [
  { command: "orchestrate agents list", description: "List all agents", icon: Bot, color: "from-blue-500 to-cyan-500" },
  { command: "orchestrate agents get <id>", description: "Get agent details", icon: Search, color: "from-amber-500 to-orange-500" },
  { command: "orchestrate agents import <file>", description: "Import an agent", icon: FileCode, color: "from-violet-500 to-purple-500" },
  { command: "orchestrate tools list", description: "List all tools", icon: Wrench, color: "from-emerald-500 to-green-500" },
  { command: "orchestrate toolkits list", description: "List all toolkits", icon: Package, color: "from-pink-500 to-rose-500" },
  { command: "orchestrate connections list", description: "List connections", icon: Link2, color: "from-orange-500 to-red-500" },
  { command: "orchestrate env list", description: "List environments", icon: Globe, color: "from-cyan-500 to-blue-500" },
  { command: "orchestrate env set <name>", description: "Set active environment", icon: Settings, color: "from-gray-500 to-slate-600" },
];

const faqItems = [
  {
    question: "How do I connect to my Orchestrate instance?",
    answer: "After installing, go to Settings and enter your Orchestrate ADK server URL and API key, then click Connect — this creates your local environment. To add more environments (staging, production, etc.), go to the Environments page, click 'Add Environment', and enter the instance URL and credentials. For IBM Cloud (SaaS) deployments, you'll need an API key from your IBM Cloud account. For CPD deployments, use your CPD credentials.",
    icon: Globe,
  },
  {
    question: "How do I import agents from my local repository?",
    answer: "Navigate to the Import page, browse to your local ADK repository folder, and select the components you want to import. The studio will automatically detect agents, tools, and toolkits based on standard ADK folder structure.",
    icon: FileCode,
  },
  {
    question: "How do transfers between environments work?",
    answer: "Open the Transfer page, pick a target environment, select components, and run validation. The wizard highlights conflicts and keeps a detailed transfer log and history.",
    icon: ArrowLeftRight,
  },
  {
    question: "What does export include?",
    answer: "Exports bundle the selected agent or tool with its dependencies, then sync the CLI environment and add the export folder as a repository automatically.",
    icon: FileText,
  },
  {
    question: "Where can I see activity logs?",
    answer: "Go to the Activity page to view a timeline of imports, transfers, and other operations with status and timestamps.",
    icon: Activity,
  },
  {
    question: "How does the Observability Dashboard work?",
    answer: "Navigate to Monitoring → Observability in the sidebar. It automatically captures every API call, CLI command, and config change with full request/response details. Events are stored in IndexedDB (via Dexie.js) for practically unlimited capacity — large response bodies are automatically truncated to 50 KB with smart summaries. A configurable retention policy (default 7 days) keeps storage lean. Data is tracked per environment with stats cards, category breakdowns, and a filterable table. Click any event to inspect headers, bodies, logs, and errors. You can bookmark events, export to JSON, and configure capture settings.",
    icon: Monitor,
  },
  {
    question: "Can I manage multiple environments?",
    answer: "Yes! You can add multiple environments (development, staging, production) and switch between them using the environment selector in the header. Each environment maintains its own connection and data cache.",
    icon: Layers,
  },
  {
    question: "How does the caching work?",
    answer: "Data is cached locally for 5 minutes to reduce API calls. You can force refresh anytime using the Sync button in the header. Auto-sync can be enabled to refresh data automatically at configurable intervals (1-30 minutes).",
    icon: RefreshCw,
  },
  {
    question: "Is my API key stored securely?",
    answer: "API keys are encrypted before being stored in the browser's localStorage using AES-256 encryption. Keys are never logged or exposed in the UI. All API calls are made server-side to protect credentials.",
    icon: Lock,
  },
  {
    question: "What's the difference between draft and live environments?",
    answer: "Draft environment is for testing and development - changes here don't affect production. Live environment is production - agents deployed here are available to end users. Always test in draft before deploying to live.",
    icon: Layers,
  },
];


const benefits = [
  { title: "10x Faster", description: "Visual management vs CLI commands", icon: Zap, color: "text-yellow-500" },
  { title: "Zero Config", description: "Works out of the box locally", icon: Settings, color: "text-green-500" },
  { title: "Full Control", description: "Complete ADK functionality", icon: Layers, color: "text-blue-500" },
  { title: "Secure", description: "Encrypted credentials", icon: Shield, color: "text-purple-500" },
];

export default function AboutPage() {
  const [activeCategory, setActiveCategory] = useState("resources");
  const [expandedFeature, setExpandedFeature] = useState<string | null>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePosition({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);

  return (
    <ScrollArea className="h-[calc(100vh-4rem)]">
      <div className="relative overflow-hidden">
        {/* Animated background gradient */}
        <div 
          className="fixed inset-0 pointer-events-none opacity-30"
          style={{
            background: `radial-gradient(600px circle at ${mousePosition.x}px ${mousePosition.y}px, rgba(59, 130, 246, 0.15), transparent 40%)`,
          }}
        />

        <div className="w-full max-w-5xl mx-auto px-6 py-8 space-y-16 relative">
          {/* Hero Section */}
          <motion.section 
            initial="hidden"
            animate="visible"
            variants={containerVariants}
            className="text-center space-y-6 py-12"
          >
            {/* Animated logo */}
            <motion.div variants={scaleInVariants} className="flex justify-center mb-8">
              <div className="relative group">
                {/* Animated rings */}
                <motion.div
                  className="absolute inset-0 rounded-3xl bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 blur-2xl opacity-20"
                  animate={{ 
                    scale: [1, 1.2, 1],
                    rotate: [0, 180, 360],
                  }}
                  transition={{ 
                    duration: 10, 
                    repeat: Infinity,
                    ease: "linear" 
                  }}
                />
                <motion.div
                  className="absolute -inset-4 rounded-3xl opacity-30"
                  style={{
                    background: "conic-gradient(from 0deg, #3b82f6, #8b5cf6, #ec4899, #3b82f6)",
                  }}
                  animate={{ rotate: 360 }}
                  transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                />
                <div className="relative bg-gradient-to-br from-blue-500/20 to-purple-500/20 p-8 rounded-3xl border border-white/10 backdrop-blur-sm">
                  <motion.div
                    animate={{ 
                      y: [0, -5, 0],
                    }}
                    transition={{ 
                      duration: 3, 
                      repeat: Infinity,
                      ease: "easeInOut" 
                    }}
                  >
                    <Layers className="h-20 w-20 text-primary" />
                  </motion.div>
                </div>
              </div>
            </motion.div>

            {/* Title with gradient */}
            <motion.div variants={itemVariants}>
              <h1 className="text-5xl md:text-6xl font-bold tracking-tight">
                <span className="bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 bg-clip-text text-transparent">
                  Orchestrate ADK
                </span>
                <br />
                <span className="text-foreground">Studio</span>
              </h1>
            </motion.div>

            <motion.p 
              variants={itemVariants}
              className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed"
            >
              A cross-platform desktop application for managing IBM watsonx Orchestrate 
              agents, tools, toolkits, and connections with modern UI/UX
            </motion.p>

            {/* Badges */}
            <motion.div 
              variants={itemVariants}
              className="flex flex-wrap items-center justify-center gap-3 pt-4"
            >
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Badge variant="outline" className="gap-1.5 px-3 py-1.5 text-sm">
                  <Star className="h-3.5 w-3.5 text-yellow-500" />
                  v{APP_VERSION}
                </Badge>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Badge variant="outline" className="gap-1.5 px-3 py-1.5 text-sm">
                  <Clock className="h-3.5 w-3.5 text-blue-500" />
                  {LAST_UPDATED}
                </Badge>
              </motion.div>
              <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
                <Badge variant="secondary" className="gap-1.5 px-3 py-1.5 text-sm">
                  <Monitor className="h-3.5 w-3.5" />
                  {APP_TYPE}
                </Badge>
              </motion.div>
            </motion.div>

            {/* Quick stats */}
            <motion.div 
              variants={containerVariants}
              className="flex justify-center gap-8 pt-8"
            >
              {benefits.map((benefit, index) => (
                <motion.div
                  key={benefit.title}
                  variants={itemVariants}
                  whileHover={{ scale: 1.1, y: -5 }}
                  className="text-center"
                >
                  <motion.div 
                    className="mb-2 flex justify-center"
                    animate={{ rotate: [0, 10, -10, 0] }}
                    transition={{ duration: 2, repeat: Infinity, delay: index * 0.5 }}
                  >
                    <benefit.icon className={`h-6 w-6 ${benefit.color}`} />
                  </motion.div>
                  <p className="font-bold text-lg">{benefit.title}</p>
                  <p className="text-xs text-muted-foreground">{benefit.description}</p>
                </motion.div>
              ))}
            </motion.div>
          </motion.section>

          <Separator />

          {/* What is this? - Interactive */}
          <motion.section 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="space-y-6"
          >
            <motion.div variants={slideInLeftVariants} className="flex items-center gap-3">
              <motion.div 
                className="p-2 rounded-xl bg-primary/10"
                whileHover={{ rotate: 360 }}
                transition={{ duration: 0.5 }}
              >
                <BookOpen className="h-6 w-6 text-primary" />
              </motion.div>
              <h2 className="text-3xl font-bold">What is this?</h2>
            </motion.div>
            
            <motion.div variants={itemVariants}>
              <Card className="overflow-hidden border-0 shadow-lg bg-gradient-to-br from-card to-card/50">
                <CardContent className="p-8">
                  <div className="grid md:grid-cols-2 gap-8 items-center">
                    <div className="space-y-4">
                      <p className="text-lg text-muted-foreground leading-relaxed">
                        The <span className="font-semibold text-foreground">Orchestrate ADK Studio</span> is 
                        a cross-platform desktop application for IBM watsonx Orchestrate that complements the Agent Development Kit (ADK) CLI.
                      </p>
                      <p className="text-muted-foreground leading-relaxed">
                        Built with Electron, it runs natively on macOS, Windows, and Linux. It uses the same 
                        REST APIs as the CLI while adding powerful workflows like repository import, component 
                        transfer between environments, activity logs, and guided validation.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-2">
                        {["Multi-Environment", "Import & Export", "Environment Transfer", "Cross-Env Compare", "Activity Logs"].map((tag) => (
                          <motion.span 
                            key={tag}
                            whileHover={{ scale: 1.05 }}
                            className="px-3 py-1 text-sm rounded-full bg-primary/10 text-primary"
                          >
                            {tag}
                          </motion.span>
                        ))}
                      </div>
                    </div>
                    <motion.div 
                      className="relative h-72 rounded-xl bg-gradient-to-br from-blue-500/10 to-purple-500/10 border flex items-center justify-center overflow-hidden"
                      whileHover={{ scale: 1.02 }}
                    >
                      {/* Animated illustration - properly spaced floating icons */}
                      <div className="relative w-56 h-56">
                        {/* Top left - Bot/Agent icon */}
                        <motion.div
                          className="absolute top-0 left-0 w-14 h-14 rounded-xl bg-blue-500/20 border border-blue-500/30 shadow-lg"
                          animate={{ 
                            rotate: [0, 8, 0], 
                            y: [0, -8, 0],
                            x: [0, 3, 0]
                          }}
                          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                        >
                          <Bot className="h-full w-full p-3 text-blue-500" />
                        </motion.div>
                        
                        {/* Top right - Wrench/Tools icon */}
                        <motion.div
                          className="absolute top-2 right-0 w-12 h-12 rounded-xl bg-green-500/20 border border-green-500/30 shadow-lg"
                          animate={{ 
                            rotate: [0, -8, 0], 
                            y: [0, -6, 0],
                            x: [0, -3, 0]
                          }}
                          transition={{ duration: 3.5, repeat: Infinity, delay: 0.5, ease: "easeInOut" }}
                        >
                          <Wrench className="h-full w-full p-2.5 text-green-500" />
                        </motion.div>
                        
                        {/* Middle left - Package/Toolkits icon */}
                        <motion.div
                          className="absolute top-1/2 -translate-y-1/2 left-2 w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/30 shadow-lg"
                          animate={{ 
                            rotate: [0, 6, 0], 
                            y: [0, -5, 0],
                            scale: [1, 1.05, 1]
                          }}
                          transition={{ duration: 4, repeat: Infinity, delay: 1, ease: "easeInOut" }}
                        >
                          <Package className="h-full w-full p-2.5 text-purple-500" />
                        </motion.div>
                        
                        {/* Center - Main Layers icon */}
                        <motion.div 
                          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/30 to-primary/10 border border-primary/40 flex items-center justify-center shadow-xl"
                          animate={{ 
                            scale: [1, 1.05, 1],
                            rotate: [0, 5, -5, 0]
                          }}
                          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                        >
                          <Layers className="h-10 w-10 text-primary" />
                        </motion.div>
                        
                        {/* Middle right - Link/Connections icon */}
                        <motion.div
                          className="absolute top-1/2 -translate-y-1/2 right-2 w-12 h-12 rounded-xl bg-orange-500/20 border border-orange-500/30 shadow-lg"
                          animate={{ 
                            rotate: [0, -6, 0], 
                            y: [0, -5, 0],
                            scale: [1, 1.05, 1]
                          }}
                          transition={{ duration: 3.8, repeat: Infinity, delay: 1.5, ease: "easeInOut" }}
                        >
                          <Link2 className="h-full w-full p-2.5 text-orange-500" />
                        </motion.div>
                        
                        {/* Bottom center - Globe icon */}
                        <motion.div
                          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-14 h-14 rounded-xl bg-cyan-500/20 border border-cyan-500/30 shadow-lg"
                          animate={{ 
                            rotate: [0, 8, 0], 
                            y: [0, 6, 0],
                            x: [0, -3, 0]
                          }}
                          transition={{ duration: 5, repeat: Infinity, delay: 2, ease: "easeInOut" }}
                        >
                          <Globe className="h-full w-full p-3 text-cyan-500" />
                        </motion.div>
                      </div>
                    </motion.div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.section>

          {/* Core Features - Interactive Showcase */}
          <motion.section 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="space-y-6"
          >
            <motion.div variants={slideInLeftVariants} className="flex items-center gap-3">
              <motion.div 
                className="p-2 rounded-xl bg-primary/10"
                animate={{ rotate: [0, 360] }}
                transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              >
                <Sparkles className="h-6 w-6 text-primary" />
              </motion.div>
              <h2 className="text-3xl font-bold">Core Features</h2>
            </motion.div>

            {/* Category selector pills */}
            <motion.div variants={itemVariants} className="flex flex-wrap gap-2 justify-center">
              {featureCategories.map((cat) => (
                <motion.button
                  key={cat.id}
                  onClick={() => { setActiveCategory(cat.id); setExpandedFeature(null); }}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium transition-all border",
                    activeCategory === cat.id
                      ? `bg-gradient-to-r ${cat.gradient} text-white border-transparent shadow-lg`
                      : "bg-card hover:bg-accent/50 border-border"
                  )}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <cat.icon className="h-4 w-4" />
                  {cat.label}
                  <Badge variant="secondary" className={cn(
                    "ml-1 h-5 px-1.5 text-xs",
                    activeCategory === cat.id && "bg-white/20 text-white border-transparent"
                  )}>
                    {cat.features.length}
                  </Badge>
                </motion.button>
              ))}
            </motion.div>

            {/* Feature cards grid */}
            <AnimatePresence mode="wait">
              {featureCategories.filter((c) => c.id === activeCategory).map((cat) => (
                <motion.div
                  key={cat.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.25 }}
                  className={`grid gap-4 ${cat.features.length <= 3 ? "md:grid-cols-3" : "md:grid-cols-2 lg:grid-cols-3"}`}
                >
                  {cat.features.map((feature, index) => (
                    <motion.div
                      key={feature.title}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.07 }}
                      onClick={() => setExpandedFeature(expandedFeature === feature.title ? null : feature.title)}
                      className="cursor-pointer group"
                    >
                      <Card className={cn(
                        "h-full border shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden",
                        expandedFeature === feature.title
                          ? "ring-2 ring-primary/40 shadow-xl"
                          : "hover:border-primary/20"
                      )}>
                        <div className={cn(
                          "h-1 bg-gradient-to-r transition-all duration-300",
                          feature.color,
                          expandedFeature === feature.title && "h-1.5"
                        )} />
                        <CardContent className="p-5">
                          <div className="flex items-start gap-3.5">
                            <motion.div
                              className={`p-2.5 rounded-xl ${feature.iconBg} group-hover:scale-110 transition-transform duration-300`}
                              whileHover={{ rotate: 10 }}
                            >
                              <feature.icon className={`h-5 w-5 ${feature.iconColor}`} />
                            </motion.div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between">
                                <h4 className="font-semibold">{feature.title}</h4>
                                <ChevronRight className={cn(
                                  "h-4 w-4 text-muted-foreground transition-transform duration-200",
                                  expandedFeature === feature.title ? "rotate-90" : "group-hover:translate-x-0.5"
                                )} />
                              </div>
                              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">{feature.description}</p>
                            </div>
                          </div>

                          <AnimatePresence>
                            {expandedFeature === feature.title && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <Separator className="my-3" />
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {feature.details.map((detail, i) => (
                                    <motion.div
                                      key={detail}
                                      initial={{ opacity: 0, x: -8 }}
                                      animate={{ opacity: 1, x: 0 }}
                                      transition={{ delay: i * 0.04 }}
                                      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md ${feature.iconBg} text-sm`}
                                    >
                                      <CheckCircle2 className={`h-3.5 w-3.5 ${feature.iconColor} flex-shrink-0`} />
                                      <span className="font-medium">{detail}</span>
                                    </motion.div>
                                  ))}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.section>

          {/* Additional Features */}
          <motion.section 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="space-y-6"
          >
            <motion.div variants={slideInLeftVariants} className="flex items-center gap-3">
              <motion.div 
                className="p-2 rounded-xl bg-primary/10"
                whileHover={{ rotate: 180 }}
                transition={{ duration: 0.3 }}
              >
                <Settings className="h-6 w-6 text-primary" />
              </motion.div>
              <h2 className="text-3xl font-bold">Additional Features</h2>
            </motion.div>

            <motion.div variants={containerVariants} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {additionalFeatures.map((feature) => (
                <motion.div
                  key={feature.title}
                  variants={itemVariants}
                  whileHover={{ scale: 1.02, y: -5 }}
                  className="group"
                >
                  <Card className="h-full border-0 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden">
                    <div className={`h-1 bg-gradient-to-r ${feature.color}`} />
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <motion.div 
                          className={`p-3 rounded-xl ${feature.bgColor} group-hover:scale-110 transition-all duration-300`}
                          whileHover={{ rotate: 10 }}
                        >
                          <feature.icon className={`h-5 w-5 ${feature.textColor}`} />
                        </motion.div>
                        <div className="flex-1">
                          <h4 className={`font-semibold mb-1 group-hover:${feature.textColor} transition-colors`}>{feature.title}</h4>
                          <p className="text-sm text-muted-foreground">{feature.description}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          </motion.section>

          {/* Getting Started - Enhanced Tabs */}
          <motion.section 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="space-y-6"
          >
            <motion.div variants={slideInLeftVariants} className="flex items-center gap-3">
              <motion.div 
                className="p-2.5 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30"
                animate={{ y: [0, -5, 0] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <Rocket className="h-6 w-6 text-emerald-500" />
              </motion.div>
              <h2 className="text-3xl font-bold">Getting Started</h2>
            </motion.div>

            <motion.div variants={itemVariants}>
              <Tabs defaultValue="setup" className="w-full">
                <TabsList className="w-full h-12 p-1 bg-muted/50 rounded-xl">
                  <TabsTrigger 
                    value="setup" 
                    className="flex-1 h-full rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-md"
                  >
                    <Terminal className="h-4 w-4" />
                    <span>Setup</span>
                  </TabsTrigger>
                  <TabsTrigger 
                    value="usage" 
                    className="flex-1 h-full rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-md"
                  >
                    <Play className="h-4 w-4" />
                    <span>Usage</span>
                  </TabsTrigger>
                  <TabsTrigger 
                    value="cli" 
                    className="flex-1 h-full rounded-lg data-[state=active]:bg-background data-[state=active]:shadow-md"
                  >
                    <Code2 className="h-4 w-4" />
                    <span>CLI</span>
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="setup" className="mt-6">
                  <Card className="border-0 shadow-lg">
                    <CardContent className="p-8">
                      <div className="space-y-6">
                        {[
                          { step: 1, title: "Download & Install", content: ["Get the installer for your platform (macOS, Windows, or Linux)", "Run the installer (.dmg, .exe, or .AppImage)"], color: "from-blue-500 to-cyan-500" },
                          { step: 2, title: "Launch & Open Settings", content: ["Open Orchestrate ADK Studio", "Navigate to the Settings page from the sidebar"], color: "from-violet-500 to-purple-500" },
                          { step: 3, title: "Add Server Credentials", content: ["Enter your Orchestrate ADK server URL and API key", "Click Connect to create your local environment"], color: "from-emerald-500 to-green-500" },
                          { step: 4, title: "Explore", content: ["Your local environment is now connected", "Browse agents, tools, toolkits, and connections"], color: "from-amber-500 to-orange-500" },
                          { step: 5, title: "Add More Environments", content: ["Go to Environments page to add staging, production, etc.", "Switch between environments using the header selector"], color: "from-rose-500 to-pink-500" },
                        ].map((item, index) => (
                          <motion.div
                            key={item.step}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.1 }}
                            className="flex items-start gap-4"
                          >
                            <motion.div 
                              className={`flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-br ${item.color} text-white flex items-center justify-center font-bold shadow-lg`}
                              whileHover={{ scale: 1.1, rotate: 10 }}
                            >
                              {item.step}
                            </motion.div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold text-base leading-10">{item.title}</h4>
                              <ul className="text-sm text-muted-foreground space-y-1.5 mt-1">
                                {item.content.map((c) => (
                                  <li key={c} className="flex items-center gap-2">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                                    {c}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
                
                <TabsContent value="usage" className="mt-6">
                  <Card className="border-0 shadow-lg overflow-hidden">
                    <CardContent className="p-8 space-y-8">
                      {[
                        { title: "Managing Agents", icon: Bot, steps: ["Navigate to Agents page", "View in table or card mode", "Click to see details", "Deploy, export, or delete"], color: "from-blue-500 to-cyan-500", bgColor: "bg-blue-500/10", textColor: "text-blue-500", borderColor: "border-blue-500/20" },
                        { title: "Importing Resources", icon: FileCode, steps: ["Go to Import page", "Browse to ADK repo", "Select components", "Click Import"], color: "from-violet-500 to-purple-500", bgColor: "bg-violet-500/10", textColor: "text-violet-500", borderColor: "border-violet-500/20" },
                        { title: "Syncing Data", icon: RefreshCw, steps: ["Click Sync in header", "Enable auto-sync", "Choose interval", "Monitor status"], color: "from-emerald-500 to-green-500", bgColor: "bg-emerald-500/10", textColor: "text-emerald-500", borderColor: "border-emerald-500/20" },
                      ].map((section, index) => (
                        <motion.div
                          key={section.title}
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.15 }}
                          className={`group p-5 rounded-xl border ${section.borderColor} bg-gradient-to-br from-transparent to-${section.bgColor}`}
                        >
                          <div className="flex items-center gap-3 mb-4">
                            <motion.div 
                              className={`p-2.5 rounded-xl bg-gradient-to-br ${section.color} text-white shadow-lg`}
                              whileHover={{ scale: 1.1, rotate: 5 }}
                            >
                              <section.icon className="h-5 w-5" />
                            </motion.div>
                            <h4 className="font-semibold text-lg">{section.title}</h4>
                          </div>
                          <div className="ml-12 flex flex-wrap gap-2">
                            {section.steps.map((step, i) => (
                              <motion.div 
                                key={step}
                                className={`flex items-center gap-2 px-3 py-2 rounded-lg ${section.bgColor} border ${section.borderColor} text-sm`}
                                whileHover={{ scale: 1.05, y: -2 }}
                              >
                                <span className={`w-5 h-5 rounded-full bg-gradient-to-br ${section.color} text-white text-xs flex items-center justify-center font-bold shadow-sm`}>
                                  {i + 1}
                                </span>
                                <span className="font-medium">{step}</span>
                              </motion.div>
                            ))}
                          </div>
                        </motion.div>
                      ))}
                    </CardContent>
                  </Card>
                </TabsContent>
                
                <TabsContent value="cli" className="mt-6">
                  <Card className="border-0 shadow-lg overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white px-6 py-5 border-b border-slate-700">
                      <CardTitle className="flex items-center gap-3 text-xl mb-2">
                        <div className="p-2 rounded-lg bg-gradient-to-br from-emerald-500 to-green-600 shadow-lg">
                          <Terminal className="h-5 w-5" />
                        </div>
                        Equivalent CLI Commands
                      </CardTitle>
                      <CardDescription className="text-slate-300 text-sm">
                        The studio uses the same APIs as these ADK CLI commands
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="p-0 bg-gradient-to-b from-slate-900/5 to-transparent">
                      <div className="divide-y divide-border/50">
                        {cliCommands.map((cmd, index) => (
                          <motion.div 
                            key={cmd.command}
                            className="flex items-center justify-between px-6 py-4 hover:bg-muted/30 transition-all group"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: index * 0.05 }}
                            whileHover={{ x: 4 }}
                          >
                            <div className="flex items-center gap-4">
                              <motion.div 
                                className={`p-2 rounded-lg bg-gradient-to-br ${cmd.color} text-white shadow-md`}
                                whileHover={{ scale: 1.1, rotate: 5 }}
                              >
                                <cmd.icon className="h-4 w-4" />
                              </motion.div>
                              <code className="text-sm font-mono bg-slate-800/80 text-slate-100 px-3 py-1.5 rounded-md border border-slate-700/50 group-hover:border-slate-600 transition-colors">
                                {cmd.command}
                              </code>
                            </div>
                            <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">{cmd.description}</span>
                          </motion.div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </motion.div>
          </motion.section>

          {/* Tech Stack - Animated grid */}
          <motion.section 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="space-y-6"
          >
            <motion.div variants={slideInLeftVariants} className="flex items-center gap-3">
              <motion.div 
                className="p-2 rounded-xl bg-primary/10"
                whileHover={{ rotate: 180 }}
                transition={{ duration: 0.3 }}
              >
                <Cpu className="h-6 w-6 text-primary" />
              </motion.div>
              <h2 className="text-3xl font-bold">Technology Stack</h2>
            </motion.div>
            
            <motion.div 
              variants={containerVariants} 
              className="grid grid-cols-2 sm:grid-cols-4 gap-4"
            >
              {techStack.map((tech, index) => (
                <motion.div
                  key={tech.name}
                  variants={itemVariants}
                  whileHover={{ scale: 1.05, y: -5 }}
                  whileTap={{ scale: 0.95 }}
                  className="group cursor-pointer"
                >
                  <Card className={`h-full border-0 shadow-md hover:shadow-xl transition-all overflow-hidden`}>
                    <div className={`h-1 bg-gradient-to-r ${tech.color}`} />
                    <CardContent className="p-4 text-center">
                      <motion.span 
                        className="text-3xl block mb-2"
                        animate={{ rotate: [0, 10, -10, 0] }}
                        transition={{ duration: 2, repeat: Infinity, delay: index * 0.2 }}
                      >
                        {tech.icon}
                      </motion.span>
                      <p className="font-semibold text-sm">{tech.name}</p>
                      <p className="text-xs text-muted-foreground">{tech.description}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </motion.div>
          </motion.section>

          {/* Resources & FAQ */}
          <motion.section 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
            variants={containerVariants}
            className="space-y-8"
          >
            <motion.div variants={slideInLeftVariants} className="flex items-center gap-3">
              <motion.div 
                className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30"
                whileHover={{ scale: 1.1 }}
              >
                <ExternalLink className="h-6 w-6 text-indigo-500" />
              </motion.div>
              <h2 className="text-3xl font-bold">Resources & Links</h2>
            </motion.div>
            
            <motion.div variants={containerVariants} className="grid gap-4 md:grid-cols-3">
              {[
                { icon: BookOpen, title: "ADK Documentation", description: "Official IBM documentation", href: "https://developer.watson-orchestrate.ibm.com/public/adk/latest/", color: "from-blue-500 to-cyan-500" },
                { icon: Terminal, title: "CLI Reference", description: "Complete CLI commands", href: "https://developer.watson-orchestrate.ibm.com/public/adk/latest/cli/", color: "from-purple-500 to-pink-500" },
                { icon: Github, title: "Python SDK", description: "GitHub repository", href: "https://github.com/watson-developer-cloud/orchestrate-python-sdk", color: "from-gray-600 to-gray-900" },
              ].map((resource) => (
                <motion.a
                  key={resource.title}
                  href={resource.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  variants={itemVariants}
                  whileHover={{ scale: 1.03, y: -5 }}
                  whileTap={{ scale: 0.98 }}
                  className="group"
                >
                  <Card className="h-full border-0 shadow-md hover:shadow-xl transition-all overflow-hidden">
                    <div className={`h-1 bg-gradient-to-r ${resource.color}`} />
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <motion.div 
                          className={`p-3 rounded-xl bg-gradient-to-br ${resource.color} text-white`}
                          whileHover={{ rotate: 10 }}
                        >
                          <resource.icon className="h-6 w-6" />
                        </motion.div>
                        <motion.div
                          initial={{ x: 0 }}
                          whileHover={{ x: 5 }}
                        >
                          <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors" />
                        </motion.div>
                      </div>
                      <h3 className="font-bold text-lg mt-4 group-hover:text-primary transition-colors">
                        {resource.title}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {resource.description}
                      </p>
                      <div className="flex items-center gap-1 mt-3 text-sm text-primary opacity-0 group-hover:opacity-100 transition-opacity">
                        <span>Learn more</span>
                        <ArrowRight className="h-4 w-4" />
                      </div>
                    </CardContent>
                  </Card>
                </motion.a>
              ))}
            </motion.div>

            {/* FAQ Accordion */}
            <motion.div variants={itemVariants} className="mt-8">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2">
                <HelpCircle className="h-5 w-5 text-indigo-500" />
                Frequently Asked Questions
              </h3>
              <Card className="border-0 shadow-lg overflow-hidden bg-gradient-to-br from-card to-indigo-500/5">
                <CardContent className="p-0">
                  <Accordion type="single" collapsible className="w-full">
                    {faqItems.map((item, index) => (
                      <AccordionItem key={index} value={`item-${index}`} className="border-b border-indigo-500/10 last:border-0">
                        <AccordionTrigger className="px-6 py-4 hover:bg-indigo-500/5 transition-colors text-left">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-gradient-to-br from-indigo-500/20 to-purple-500/20 shrink-0">
                              <item.icon className="h-4 w-4 text-indigo-500" />
                            </div>
                            <span className="font-medium">{item.question}</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="px-6 pb-4">
                          <div className="ml-11 text-muted-foreground leading-relaxed">
                            {item.answer}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </CardContent>
              </Card>
            </motion.div>
          </motion.section>

          {/* Footer */}
          <Separator />
          <motion.footer 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center py-12 space-y-6"
          >
            <motion.div 
              className="flex items-center justify-center gap-3"
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 2, repeat: Infinity }}
            >
              <Heart className="h-5 w-5 text-red-500" />
              <span className="text-lg font-medium">
                Built for IBM watsonx Orchestrate developers
              </span>
            </motion.div>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              This studio is a development tool and is not officially supported by IBM.
              For production deployments, please refer to the official IBM documentation.
            </p>
            <div className="flex justify-center gap-4 pt-4">
              <motion.div whileHover={{ scale: 1.1 }}>
                <Badge variant="outline" className="gap-1">
                  <Palette className="h-3 w-3" />
                  Dark Mode Supported
                </Badge>
              </motion.div>
              <motion.div whileHover={{ scale: 1.1 }}>
                <Badge variant="outline" className="gap-1">
                  <Zap className="h-3 w-3" />
                  Performance Optimized
                </Badge>
              </motion.div>
              <motion.div whileHover={{ scale: 1.1 }}>
                <Badge variant="outline" className="gap-1">
                  <Shield className="h-3 w-3" />
                  Secure by Design
                </Badge>
              </motion.div>
            </div>
          </motion.footer>
        </div>
      </div>
    </ScrollArea>
  );
}
