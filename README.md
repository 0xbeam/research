# 🖥️ infinite-monitor — AI-powered dashboard builder

> Describe widgets in plain English, get live React components on an infinite canvas. Each widget is a full React app running in an isolated iframe — with its own deps, API calls, charts, maps, and interactive UI.

[![GitHub stars](https://img.shields.io/github/stars/0xbeam/infinite-monitor?style=social)](https://github.com/0xbeam/infinite-monitor) [![CI](https://github.com/0xbeam/infinite-monitor/actions/workflows/ci.yml/badge.svg)](https://github.com/0xbeam/infinite-monitor/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

<p align="center">
  <img src="assets/demo.gif" alt="Infinite Monitor" width="100%">
</p>

## Features

| Feature | Description |
|---------|-------------|
| **Natural language → widget** | Describe what you want, AI writes + builds + deploys it in real time |
| **BYOK** | 15 AI providers, 35+ models. Enter keys in UI or via env vars. Switch per conversation |
| **Infinite canvas** | Pan, zoom, drag, resize on an unbounded grid with snap-to-grid placement |
| **Dashboard-aware agents** | Each widget's agent sees other widgets on the dashboard and reads their source |
| **Multiple dashboards** | Separate dashboards for different domains, switch instantly |
| **Live web search** | Agent searches the web for API docs and patterns while building |
| **Dashboard templates** | Pre-built templates for common domains or build from scratch |
| **Iterative chat** | Refine any widget by chatting — agent rewrites and rebuilds in seconds |

## Quick Start

```bash
git clone https://github.com/0xbeam/infinite-monitor.git && cd infinite-monitor
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local   # any supported provider works
make all                                             # install + build Docker image + dev server
```

Open [http://localhost:3000](http://localhost:3000). Run `make help` for all targets.

Step by step:

```bash
make setup   # npm install + build widget-base Docker image
make dev     # start Next.js dev server
```

### Prerequisites

Node.js 20+ · Docker · Make · at least one provider API key

## Supported Providers

| Provider | Env Var | Models |
|----------|---------|--------|
| Anthropic | `ANTHROPIC_API_KEY` | Claude 4 Opus, Claude 4 Sonnet |
| OpenAI | `OPENAI_API_KEY` | GPT-4o, o3, o4-mini |
| Google | `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini 2.5 Pro, Flash |
| xAI | `XAI_API_KEY` | Grok |
| Mistral | `MISTRAL_API_KEY` | Mistral Large |
| DeepSeek | `DEEPSEEK_API_KEY` | DeepSeek V3 |
| Groq | `GROQ_API_KEY` | Llama, Mixtral |
| + 8 more | See `.env.example` | — |

## Architecture

```
┌──────────────────────────────────────────────┐
│  Next.js App                                  │
│  ┌─────────────────┐  ┌────────────────────┐  │
│  │ Infinite Canvas  │  │ Chat Sidebar       │  │
│  │ (pan/zoom/grid)  │  │ (AI conversation)  │  │
│  │ ┌─────┐ ┌─────┐  │  │                    │  │
│  │ │ w1  │ │ w2  │  │  │ User → Agent →     │  │
│  │ └─────┘ └─────┘  │  │ Build → Deploy     │  │
│  └─────────────────┘  └────────────────────┘  │
└───────────┬──────────────────────────────────┘
      ┌─────┼──────────────┐
      ▼     ▼              ▼
  SQLite  Docker        AI Providers
  (state) (Vite build)  (BYOK, 15+)
```

**Widget template** includes React 18, Tailwind CSS, Recharts, MapLibre GL, Framer Motion, date-fns, Lucide icons, and all shadcn/ui components out of the box.

## Security

| Layer | Detail |
|-------|--------|
| **Local-first storage** | API keys in browser localStorage, never persisted server-side |
| **Brin threat scanning** | External URLs scanned via [Brin](https://brin.sh) — threat scores below 30 are blocked |

## Stack

Next.js 16 · React 19 · Zustand · SQLite/Drizzle · Docker/Vite · Vercel AI SDK · shadcn/ui

## License

MIT
