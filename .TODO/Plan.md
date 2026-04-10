# Wholesale Catalog Automator
### Complete Project Reference & Implementation Plan
> Version 1.0 · 2026 · Personal Use · Localhost

---

## Current Repo Alignment Notes

- In the current repo state, this spec lives at `.TODO/Plan.md`, and the shared AI-facing docs point here as the active product spec.
- The shipped Phase 1 code stores Telethon sessions under `.local/telegram/<TELEGRAM_SESSION_NAME>.session`, not in the working directory.
- The shipped Phase 1 scraper persists `source_channel` as a stable Telegram peer ID string so `source_channel + source_message_id` remains a durable dedupe key even if the operator uses different CLI channel forms.
- The shipped Phase 1 Convex `posts:create` mutation is intentionally limited to ingestion-safe create states (`scraped`, `processing`, `pending_review`). Later lifecycle transitions remain separate mutations for later phases.
- The shipped Phase 2 repo state now includes a committed Flow 1 template at `n8n/flows/flow1_ingest_template.json` plus `n8n/README.md` import and recovery notes.
- The shipped Phase 3 workflow now includes Gemini in the live Flow 1 path for AI-eligible posts (posts with a non-empty normalized caption plus usable pricing), while fallback writes still save `generated_caption = original_caption`, `ai_failed = true`, and an explicit runtime `failure_reason` so review intake remains non-blocking.
- The supported N8N pricing env contract is `DEFAULT_MARGIN` plus `DEFAULT_MARGIN_TYPE`. `MY_MARGIN` is not part of the shipped contract.
- `start.sh` now treats quoted env values and `export KEY=...` lines as valid local `.env` input, matching the Python env loader behavior.
- The repo now ships the Phase 4 dashboard core inside `dashboard/`: a real Next.js 14 App Router shell, a live Overview page backed by Convex queries, reserved route placeholders for later pages, a read-only N8N status probe, and a safe local-media bridge for dashboard thumbnails.
- The repo now ships the core Phase 5 review-and-publish path: `scripts/telegram_post.py` is real, `n8n/flows/flow3_publish_template.json` is committed, Convex exposes the review/publish mutations and browser queries, and the dashboard now has real `/review` and `/posts` pages.

---

## Table of Contents

1. [Project Summary](#1-project-summary)
2. [The Problem Being Solved](#2-the-problem-being-solved)
3. [Goals & Success Criteria](#3-goals--success-criteria)
4. [System Architecture](#4-system-architecture)
5. [Tech Stack — Full Breakdown](#5-tech-stack--full-breakdown)
6. [Database Schema (Convex)](#6-database-schema-convex)
7. [N8N Workflows — Complete Specification](#7-n8n-workflows--complete-specification)
8. [Python Scripts — Full Specification](#8-python-scripts--full-specification)
9. [Dashboard — Full Feature Specification](#9-dashboard--full-feature-specification)
10. [AI Caption Generation — Prompt System](#10-ai-caption-generation--prompt-system)
11. [Pricing Formula System](#11-pricing-formula-system)
12. [Implementation Plan — Phase by Phase](#12-implementation-plan--phase-by-phase)
    - [Phase 0 — Environment Setup](#phase-0--environment-setup-day-1)
    - [Phase 1 — Foundation & Scraping](#phase-1--foundation--scraping-days-23)
    - [Phase 2 — N8N Automation Pipeline](#phase-2--n8n-automation-pipeline-days-45)
    - [Phase 3 — AI Integration](#phase-3--ai-integration-day-6)
    - [Phase 4 — Dashboard Core](#phase-4--dashboard-core-days-79)
    - [Phase 5 — Review Queue & Publishing](#phase-5--review-queue--publishing-days-1012)
    - [Phase 6 — PDF Catalog & Scheduling](#phase-6--pdf-catalog--scheduling-days-1314)
    - [Phase 7 — Channel Manager & Settings](#phase-7--channel-manager--settings-days-1516)
    - [Phase 8 — Facebook Integration](#phase-8--facebook-integration-day-17)
    - [Phase 9 — Testing & Hardening](#phase-9--testing--hardening-days-1819)
    - [Phase 10 — Polish & Launch](#phase-10--polish--launch-day-20)
    - [Phase 11 — Local Control Center](#phase-11--local-control-center-post-launch)
13. [File & Folder Structure](#13-file--folder-structure)
14. [Environment Variables Reference](#14-environment-variables-reference)
15. [Risks & Mitigations](#15-risks--mitigations)
16. [Quick Reference Cheatsheet](#16-quick-reference-cheatsheet)

---

## 1. Project Summary

**Wholesale Catalog Automator** is a personal automation system that eliminates all manual work involved in reselling wholesale clothing from Turkish Telegram channels to your own sales channels.

The system watches source Telegram channels 24/7, scrapes new product posts (photos + caption + price), rewrites the caption using AI in your style, applies your pricing formula, and places everything into a visual review queue. You review each post in a split-screen interface — original on the left, your version on the right — and click Approve to publish instantly to your Telegram channel and Facebook page. Every morning a PDF catalog of all new models is generated and sent to your channel automatically.

Everything is managed from a local dashboard. No cloud server costs. No coding after initial setup.

---

## 2. The Problem Being Solved

### What you do today — manually

Every day, across multiple Telegram channels that sell wholesale clothing from Turkey, you:

1. Watch for new posts in 3+ source channels (Casual, Dress, Home clothing categories)
2. Copy product photos from each post
3. Note the original price (e.g. $25)
4. Calculate your resale price (e.g. original + $2 margin = $27)
5. Write a new caption in your own style and language
6. Manually post to your Telegram channel
7. Optionally cross-post to Facebook and WhatsApp
8. At the end of the day, compile a PDF catalog of all new products

### Why this is a serious problem

- **Time cost:** Repeated manually across 3+ categories, multiple source channels, every single day
- **Inconsistency:** Caption quality and style vary depending on how much time you have
- **Missed posts:** If you're busy, you miss new products from source channels
- **No history:** No searchable database of what you've sold or promoted
- **No catalog automation:** Building the PDF manually takes extra time

### What this system does instead

- Scrapes source channels automatically every 15 minutes
- Generates captions using AI with your exact writing style
- Calculates prices automatically
- Gives you a fast review queue (approve/decline in seconds, not minutes)
- Posts to all channels simultaneously on your approval
- Generates the daily PDF catalog at 8 AM without you doing anything

---

## 3. Goals & Success Criteria

### Primary Goals

| Goal | Success Metric |
|------|----------------|
| Zero manual monitoring of source channels | System catches 100% of new posts within 15 minutes |
| Consistent caption quality | Every generated caption matches your style and includes price |
| Fast review workflow | Reviewing and approving a post takes under 10 seconds |
| Reliable publishing | Post goes live on Telegram within 5 seconds of clicking Approve |
| Daily catalog | PDF generated and sent to your channel every morning by 8:05 AM |
| No coding after setup | All configuration done via dashboard UI |
| Full post history | Every post ever processed is searchable in the database view |

### Non-Goals (Explicitly Out of Scope for MVP)

- WhatsApp Business API (deferred to Phase 2 — requires paid API + Facebook Business verification)
- Multi-user access (this is a personal tool, single user)
- Cloud hosting (everything runs on localhost)
- Mobile app
- Automatic posting without review (always manual approval — you stay in control)

---

## 4. System Architecture

### High-Level Data Flow

```
SOURCE CHANNELS (Telegram Turkey)
         │
         │  every 15 min
         ▼
  [Python: telethon_scraper.py]
  - Downloads new photos to /data/media/
  - Extracts caption text
  - Extracts price with regex
  - Outputs JSON array to stdout
         │
         ▼
  [N8N: Flow 1 — Channel Ingestion]
  - Parses JSON output
  - Sends to Gemini API for caption rewrite
  - Applies pricing formula
  - Saves to Convex DB (status: pending_review)
  - Sends Telegram notification (optional)
         │
         ▼
  [Convex Database]
  - Real-time storage
  - Post status tracking
  - Serves dashboard via API
         │
         ▼
  [Next.js Dashboard — localhost:3000]
  - Review Queue (split-screen)
  - Posts Database
  - Channel Manager
  - Catalog Browser
  - Settings
         │
         │  on Approve click
         ▼
  [N8N: Flow 3 — Publish Webhook]
  - Calls telegram_post.py
  - Calls Facebook Graph API (if enabled)
  - Updates Convex status → posted
  - Returns success to dashboard
         │
         ▼
  POSTED LIVE on Target Channel + Facebook
```

### Parallel Flow: Daily PDF Catalog

```
Every day at 08:00 AM
         │
         ▼
  [N8N: Flow 2 — Daily Catalog]
  - Queries Convex for last 24h posts
  - Calls generate_pdf.py
  - Sends PDF to your Telegram channel
  - Marks posts as catalog_included
```

### Architecture Layers

| Layer | Technology | Responsibility |
|-------|-----------|----------------|
| Scraping | Python 3.11 + Telethon | Read source channels, download media, extract price |
| Automation | N8N (self-hosted, localhost:5678) | Orchestrate all flows, scheduling, webhooks |
| AI Processing | Gemini 1.5 Flash API (free tier) | Caption rewriting, price extraction fallback |
| Database | Convex (cloud free tier) | All post data, real-time sync to dashboard |
| Dashboard | Next.js 14 + Tailwind CSS (localhost:3000) | Review UI, management, visualization |
| Publishing | Python + Telethon + Facebook Graph API | Post to Telegram and Facebook |
| PDF Generation | Python + fpdf2 | Daily catalog generation |
| Process Management | PM2 | Keep N8N running 24/7 in background |

---

## 5. Tech Stack — Full Breakdown

### Why Each Tool Was Chosen

**Python + Telethon (Scraping & Posting)**
- Telethon is the only Python library that lets you act as a real Telegram user (userbot)
- This is required to read channels you're subscribed to but don't own
- Same library handles both reading source channels and posting to your channels
- Use a secondary Telegram account — never your main

**N8N (Automation Engine)**
- Self-hosted: runs entirely on your machine, no cloud subscription
- Visual: every flow is drag-and-drop, no coding required to modify
- Built-in scheduling, webhook handling, HTTP requests, conditional logic
- Runs permanently in the background via PM2
- Free forever for self-hosted use

**Gemini 1.5 Flash API (AI)**
- Free tier: 1,500 requests per day — far more than needed
- Fast response time (under 2 seconds per caption)
- Good multilingual support including Arabic
- Alternative: Ollama (fully local, zero cost, works offline — but requires a decent GPU)
- Important: Your ChatGPT Plus and Claude Pro subscriptions are consumer products — they cannot be used in automation pipelines

**Convex (Database)**
- Real-time subscriptions: dashboard updates live without polling
- TypeScript-native: schema enforcement built in
- Generous free tier (storage + bandwidth)
- Simple query and mutation API that N8N can call via HTTP

**Next.js 14 + Tailwind CSS (Dashboard)**
- File-based routing makes building multiple sections fast
- Tailwind makes styling fast and consistent
- App Router supports real-time Convex subscriptions natively
- Runs on localhost:3000, no deployment needed

**fpdf2 (PDF Generation)**
- Pure Python, zero external dependencies
- Generates professional A4 PDF catalogs
- Handles Arabic text with proper font support (DejaVu or Amiri font)
- Fast: generates a 50-product catalog in under 3 seconds

**Facebook Graph API (Cross-posting)**
- Official API, free for Page posts
- Long-lived tokens valid for 60 days
- Supports photo albums (multiple images per post)

### Full Dependency List

**Python packages:**
```
telethon==1.36.0
fpdf2==2.8.1
pillow==10.3.0        # image processing for PDF
python-dotenv==1.0.1  # load .env file
aiofiles==23.2.1      # async file operations
```

**Node.js (Dashboard):**
```
next@14.x
convex@latest
tailwindcss@3.x
@radix-ui/react-*     # UI primitives
lucide-react          # icons
recharts              # charts for statistics
date-fns              # date formatting
```

**Global npm packages:**
```
n8n        # automation engine
pm2        # process manager
```

---

## 6. Database Schema (Convex)

### Table: `posts`

```typescript
// convex/schema.ts

import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  posts: defineTable({
    // Source information
    source_channel:    v.string(),   // durable source identity; current Phase 1 code uses a canonical Telegram peer ID string
    source_message_id: v.number(),   // Telegram message ID (for deduplication)
    category:          v.union(
                         v.literal("casual"),
                         v.literal("dress"),
                         v.literal("home"),
                         v.literal("other")
                       ),

    // Target information
    target_channel:    v.string(),   // e.g. "@my_casual_channel"
    flow_id:           v.string(),   // which flow config created this

    // Media
    photo_paths:       v.array(v.string()),  // local file paths
    photo_count:       v.number(),

    // Original content (from source)
    original_caption:  v.string(),
    original_price:    v.number(),   // 0 if not found
    price_found:       v.boolean(),  // was price auto-detected?
    original_currency: v.string(),   // "USD", "TRY", etc.

    // Generated content (AI + pricing)
    generated_caption: v.string(),
    my_price:          v.number(),
    pricing_formula:   v.string(),   // e.g. "fixed+5" or "pct+10"
    ai_failed:         v.boolean(),  // did Phase 3 AI generation fall back?
    failure_reason:    v.optional(v.string()),

    // Status tracking
    status: v.union(
      v.literal("scraped"),
      v.literal("processing"),
      v.literal("pending_review"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("posted"),
      v.literal("failed")
    ),

    // Publishing results
    telegram_message_id: v.optional(v.number()),  // after posting
    facebook_post_id:    v.optional(v.string()),  // after posting
    facebook_enabled:    v.boolean(),

    // Catalog tracking
    catalog_included:  v.boolean(),
    catalog_date:      v.optional(v.string()),    // "2026-04-08"

    // Timestamps
    scraped_at:        v.number(),   // Unix ms
    posted_at:         v.optional(v.number()),
    reviewed_at:       v.optional(v.number()),

    // Manual edits
    caption_edited:    v.boolean(),  // did you edit the AI caption?
    price_edited:      v.boolean(),  // did you manually set the price?
    decline_reason:    v.optional(v.string()),

    // Metadata
    created_at:        v.number(),
    updated_at:        v.number(),
  })
    .index("by_status",   ["status"])
    .index("by_category", ["category"])
    .index("by_channel",  ["source_channel"])
    .index("by_created",  ["created_at"])
    .index("by_source_msg", ["source_channel", "source_message_id"]),

  // ── Channel flow configurations ──────────────────────────────
  flows: defineTable({
    name:              v.string(),   // display name
    source_channel:    v.string(),   // Telegram channel to watch; flow config input may be @username or numeric ID
    target_channel:    v.string(),   // your channel to post to
    category:          v.string(),   // casual / dress / home / other
    pricing_type:      v.string(),   // "fixed" | "percentage" | "same"
    pricing_value:     v.number(),   // the margin amount
    ai_style_prompt:   v.string(),   // custom AI instructions for this channel
    facebook_enabled:  v.boolean(),
    poll_interval_min: v.number(),   // polling interval in minutes
    is_active:         v.boolean(),
    created_at:        v.number(),
    updated_at:        v.number(),
  }),

  // ── Daily catalog records ──────────────────────────────
  catalogs: defineTable({
    date:         v.string(),        // "2026-04-08"
    pdf_path:     v.string(),        // local file path
    post_count:   v.number(),
    by_category:  v.object({
      casual: v.number(),
      dress:  v.number(),
      home:   v.number(),
      other:  v.number(),
    }),
    sent_at:      v.number(),
    created_at:   v.number(),
  }),

  // ── Settings ──────────────────────────────
  settings: defineTable({
    key:   v.string(),
    value: v.string(),
  }).index("by_key", ["key"]),
});
```

### Convex Mutation Functions Needed

```typescript
// Required mutations to create in convex/posts.ts

// Create a new post (called by N8N Flow 1)
export const create = mutation({ ... })

// Update status to posted (called by N8N Flow 3)
export const markPosted = mutation({ ... })

// Update status to declined (called by dashboard)
export const decline = mutation({ ... })

// Update caption/price from dashboard edit
export const updateContent = mutation({ ... })

// Mark batch as catalog_included (called by N8N Flow 2)
export const markCatalogIncluded = mutation({ ... })

// Required queries
export const getPendingReview = query({ ... })  // for review queue
export const getAll = query({ ... })             // for posts database
export const getByDateRange = query({ ... })     // for PDF generation
export const getStats = query({ ... })           // for dashboard overview
```

---

## 7. N8N Workflows — Complete Specification

### Flow 1 — Channel Ingestion (one per source channel)

**Purpose:** Monitor a source Telegram channel, extract new posts, generate AI captions, save to Convex.

**Trigger:** Schedule — every 15 minutes

**Node sequence:**

```
[Schedule Trigger: every 15min]
        │
        ▼
[Execute Command]
  Command: python /path/to/scripts/telethon_scraper.py
           --channel={{ flow_config.source_channel }}
           --since=15m
           --output=json
        │
        ▼
[Code Node: Parse Output]
  const raw = $input.first().json.stdout;
  const posts = JSON.parse(raw);
  return posts.map(p => ({ json: p }));
        │
        ▼
[IF: Posts Found?]
  Condition: {{ $json.length }} > 0
  TRUE  → continue
  FALSE → stop (NoOp)
        │
        ▼
[Split In Batches]
  Batch size: 1
  (processes one post at a time)
        │
        ▼
[HTTP Request: Gemini API]
  Method: POST
  URL: https://generativelanguage.googleapis.com/v1beta/
       models/gemini-1.5-flash:generateContent?key={{ $env.GEMINI_API_KEY }}
  Body: {
    "contents": [{
      "parts": [{
        "text": "{{ flow_config.ai_style_prompt }}\n\nOriginal caption: {{ $json.original_caption }}\nOriginal price: ${{ $json.original_price }}\nMy price: ${{ $json.my_price_calculated }}\nCategory: {{ flow_config.category }}"
      }]
    }]
  }
        │
        ▼
[Set Node: Apply Pricing + Extract AI Result]
  generated_caption: {{ $json.candidates[0].content.parts[0].text }}
  my_price: (calculated based on pricing formula)
  status: "pending_review"
        │
        ▼
[HTTP Request: Save to Convex]
  Method: POST
  URL: {{ $env.CONVEX_URL }}/api/mutation
  Headers: Authorization: Convex {{ $env.CONVEX_API_KEY }}
  Body: {
    "path": "posts:create",
    "args": { ...all post fields }
  }
        │
        ▼
[Telegram Bot: Notify (Optional)]
  Chat ID: your personal chat ID
  Message: ✅ {{ $json.new_count }} new posts added to review from {{ source_channel }}
```

**How to duplicate for a new channel:**
1. Open the existing Flow 1 in N8N
2. Click the three dots → Duplicate
3. Rename it "Ingest: [New Channel Name]"
4. Update Step 2 (Execute Command): change `--channel=` value
5. Update the AI style prompt in the HTTP Request body if needed
6. Update the pricing formula in the Set node
7. Activate the new flow

---

### Flow 2 — Daily PDF Catalog

**Purpose:** Every morning, fetch all new posts from the last 24 hours and generate + send a PDF catalog.

**Trigger:** Schedule — every day at 08:00 AM

**Node sequence:**

```
[Schedule Trigger: 08:00 AM daily]
        │
        ▼
[HTTP Request: Get Yesterday's Posts]
  Method: POST
  URL: {{ $env.CONVEX_URL }}/api/query
  Body: {
    "path": "posts:getByDateRange",
    "args": {
      "from": {{ Date.now() - 86400000 }},
      "to":   {{ Date.now() }},
      "catalog_included": false
    }
  }
        │
        ▼
[IF: Any Posts?]
  Condition: {{ $json.result.length }} > 0
  TRUE  → continue
  FALSE → stop
        │
        ▼
[Execute Command: Generate PDF]
  Command: python /path/to/scripts/generate_pdf.py
           --date={{ new Date().toISOString().split('T')[0] }}
           --data='{{ JSON.stringify($json.result) }}'
        │
        ▼
[Read Binary File]
  Path: /path/to/data/catalogs/catalog_{{ date }}.pdf
        │
        ▼
[Telegram Bot: Send PDF]
  Chat ID: your channel ID
  Binary data: {{ $binary.data }}
  Caption: 📦 New Arrivals Catalog — {{ date }}
           Total: {{ post_count }} items
           📍 Casual: {{ casual_count }} | Dresses: {{ dress_count }} | Home: {{ home_count }}
        │
        ▼
[HTTP Request: Mark as catalog_included]
  Method: POST
  URL: {{ $env.CONVEX_URL }}/api/mutation
  Body: {
    "path": "posts:markCatalogIncluded",
    "args": { "ids": {{ post_ids }}, "catalog_date": "{{ date }}" }
  }
        │
        ▼
[HTTP Request: Create Catalog Record]
  Method: POST
  URL: {{ $env.CONVEX_URL }}/api/mutation
  Body: {
    "path": "catalogs:create",
    "args": { "date": "{{ date }}", "post_count": {{ count }}, ... }
  }
```

---

### Flow 3 — Publish on Approval (Webhook)

**Purpose:** Triggered by the dashboard when you click Approve. Posts to Telegram and optionally Facebook. Updates status.

**Trigger:** Webhook (POST) — URL: `http://localhost:5678/webhook/publish-post`

**Webhook payload from dashboard:**
```json
{
  "post_id": "convex_post_id",
  "target_channel": "@my_channel",
  "photo_paths": ["/data/media/channel/123/photo_1.jpg"],
  "caption": "The final approved caption text",
  "my_price": 27,
  "facebook_enabled": true,
  "flow_id": "flow_config_id"
}
```

**Node sequence:**

```
[Webhook: POST /webhook/publish-post]
        │
        ▼
[Execute Command: Post to Telegram]
  Command: python /path/to/scripts/telegram_post.py
           --channel={{ $json.target_channel }}
           --caption="{{ $json.caption }}"
           --photos='{{ JSON.stringify($json.photo_paths) }}'
  Output: { "message_id": 12345, "success": true }
        │
        ▼
[IF: Facebook Enabled?]
  Condition: {{ $json.facebook_enabled }} === true
  TRUE  → continue to Facebook post
  FALSE → skip to status update
        │
        ▼
[HTTP Request: Post to Facebook (if enabled)]
  Method: POST
  URL: https://graph.facebook.com/v19.0/{{ $env.FACEBOOK_PAGE_ID }}/photos
  Body: {
    "url": "first photo URL or base64",
    "message": "{{ $json.caption }}",
    "access_token": "{{ $env.FACEBOOK_PAGE_TOKEN }}"
  }
  (For multiple photos: use /feed endpoint with attached_media)
        │
        ▼
[HTTP Request: Update Convex → posted]
  Method: POST
  URL: {{ $env.CONVEX_URL }}/api/mutation
  Body: {
    "path": "posts:markPosted",
    "args": {
      "id": "{{ $json.post_id }}",
      "telegram_message_id": {{ $json.telegram_message_id }},
      "facebook_post_id": "{{ $json.facebook_post_id }}",
      "posted_at": {{ Date.now() }}
    }
  }
        │
        ▼
[Respond to Webhook]
  Status: 200
  Body: {
    "success": true,
    "posted_at": "{{ new Date().toISOString() }}",
    "telegram_message_id": {{ telegram_msg_id }}
  }
```

---

### Flow 4 — WhatsApp Broadcast (Deferred — Phase 2)

> **Not built in Phase 1.** WhatsApp Business API requires Facebook Business account verification and costs per message. Add in Phase 2 once the system is earning revenue.

When ready, this will be a duplicate of Flow 3 with an additional WhatsApp Cloud API call after the Telegram post step.

---

## 8. Python Scripts — Full Specification

### Script 1: `telethon_auth.py`

**Run once only. Authenticates your secondary Telegram account.**

```python
# telethon_auth.py
# Run this ONCE to create your session file.
# Never run it again unless the session expires.

from telethon import TelegramClient
import os
from dotenv import load_dotenv

load_dotenv()

API_ID   = int(os.getenv('TELEGRAM_API_ID'))
API_HASH = os.getenv('TELEGRAM_API_HASH')
SESSION  = os.getenv('TELEGRAM_SESSION_NAME', 'wholesale_session')

async def main():
    async with TelegramClient(SESSION, API_ID, API_HASH) as client:
        print("Authentication successful. Session saved.")
        me = await client.get_me()
        print(f"Logged in as: {me.first_name} (@{me.username})")

import asyncio
asyncio.run(main())
```

---

### Script 2: `telethon_scraper.py`

**Called by N8N Flow 1 every 15 minutes. Reads new posts from a source channel.**

**Full behavior:**
- Connects using saved session (no re-login)
- Fetches messages from the given channel newer than `--since` window
- For each message with photos: downloads photos to `/data/media/{channel}/{message_id}/`
- Extracts price from caption using regex (looks for `$25`, `25$`, `25 usd`, `25 دولار`, `25₺`, etc.)
- Outputs JSON array to stdout for N8N to parse
- Skips messages already seen (checks `source_message_id` against Convex to avoid duplicates)

**Arguments:**
```
--channel   Telegram channel username or ID (e.g. @channel_name or -1001234567890)
--since     Time window (e.g. 15m, 1h, 6h)
--output    Output format: json (default) or pretty
```

**Output format (JSON array):**
```json
[
  {
    "source_message_id": 12345,
    "source_channel": "-1001234567890",
    "original_caption": "توب جديد صيفي خامة قطن ...",
    "photo_paths": [
      "/data/media/turkey_wholesale/12345/photo_1.jpg",
      "/data/media/turkey_wholesale/12345/photo_2.jpg"
    ],
    "photo_count": 2,
    "original_price": 25.0,
    "price_found": true,
    "original_currency": "USD",
    "scraped_at": 1712534400000
  }
]
```

**Price extraction regex patterns (in order of priority):**
```python
patterns = [
    r'\$\s*(\d+(?:\.\d{1,2})?)',          # $25 or $25.50
    r'(\d+(?:\.\d{1,2})?)\s*\$',          # 25$ or 25.50$
    r'(\d+(?:\.\d{1,2})?)\s*usd',         # 25 USD (case insensitive)
    r'(\d+(?:\.\d{1,2})?)\s*دولار',       # 25 دولار (Arabic)
    r'price[:\s]+(\d+(?:\.\d{1,2})?)',    # Price: 25
    r'سعر[:\s]+(\d+(?:\.\d{1,2})?)',      # سعر: 25
    r'(\d+(?:\.\d{1,2})?)\s*₺',          # 25₺ (Turkish Lira)
    r'(\d+(?:\.\d{1,2})?)\s*tl',          # 25 TL
]
```

---

### Script 3: `telegram_post.py`

**Called by N8N Flow 3 when you approve a post. Publishes to your channel.**

**Arguments:**
```
--channel    Target channel (e.g. @my_channel or channel ID)
--caption    The final caption text (URL-encoded or as JSON string)
--photos     JSON array of local file paths
```

**Behavior:**
- If 1 photo: sends as single photo with caption
- If 2–10 photos: sends as media album (first photo gets the caption)
- Outputs JSON with the sent message ID for Convex to store

**Output:**
```json
{
  "success": true,
  "message_id": 67890,
  "channel": "@my_channel",
  "photo_count": 3
}
```

---

### Script 4: `generate_pdf.py`

**Called by N8N Flow 2 every morning. Generates the daily catalog PDF.**

**Arguments:**
```
--date     Date string (e.g. 2026-04-08 or "today")
--data     JSON string of posts array (piped from N8N)
--output   Output directory (default: /data/catalogs/)
```

**PDF structure:**
- **Cover page:** Logo/title, date, total item count, breakdown by category
- **Per category section:** Section header (Casual Clothing / Dresses / Home)
- **Product grid:** 2 columns, each cell has:
  - Product photo (first photo if multiple)
  - Product name/description (first line of caption, max 40 chars)
  - Your price in large font
  - Category tag
- **Back page:** Contact information placeholder

**Font handling for Arabic:**
- Uses DejaVu font (supports Arabic/Latin)
- Or Amiri font for better Arabic rendering
- Falls back to Latin if Arabic font not available

**Output file:** `/data/catalogs/catalog_YYYY-MM-DD.pdf`

---

## 9. Dashboard — Full Feature Specification

### Technology
- **Framework:** Next.js 14 with App Router
- **Styling:** Tailwind CSS
- **Database client:** Convex React SDK (real-time subscriptions)
- **Icons:** Lucide React
- **Charts:** Recharts
- **Dates:** date-fns

### Navigation Structure

```
/                    → Overview (stats dashboard)
/review              → Review Queue (split-screen)
/posts               → Posts Database (full table)
/channels            → Channel & Flow Manager
/catalogs            → Catalog Browser & Downloads
/settings            → App Settings & Preferences
```

---

### Page 1: Overview (`/`)

**Layout:** Stats grid + recent activity feed + system status

**Stats cards (top row):**
- Posts today (pending review count highlighted in amber)
- Total posts this week
- Approval rate (last 7 days as percentage)
- Last sync time (when did the scraper last run)

**Charts section:**
- Bar chart: Posts per day (last 14 days)
- Donut chart: Posts by category (Casual / Dress / Home)
- Line chart: Approval vs Decline trend

**Activity feed (right column):**
- Real-time list of recent posts added to review
- Each item shows: thumbnail, channel, category, time ago
- Click any item → jumps to review queue

**System status bar (bottom):**
- N8N status: Running / Stopped
- Active flows: count
- Convex connection: Live
- Last scrape: X minutes ago

---

### Page 2: Review Queue (`/review`)

**This is the most critical page. You will use this every day.**

**Layout:** Split-screen, 50% / 50%

**Left side — Original Post (read-only):**
```
┌─────────────────────────────────┐
│  SOURCE: @turkey_wholesale      │
│  CATEGORY: Casual               │
│  SCRAPED: 14 minutes ago        │
├─────────────────────────────────┤
│                                 │
│   [Photo 1] [Photo 2] [Photo 3] │
│   (scrollable photo gallery)    │
│                                 │
├─────────────────────────────────┤
│  ORIGINAL CAPTION:              │
│  [raw text from source,         │
│   read-only, in original lang]  │
├─────────────────────────────────┤
│  ORIGINAL PRICE:  $25.00        │
└─────────────────────────────────┘
```

**Right side — Your Generated Post (editable):**
```
┌─────────────────────────────────┐
│  TARGET: @my_casual_channel     │
│  [Facebook: ON]                 │
├─────────────────────────────────┤
│                                 │
│   [Same photos — ready to post] │
│                                 │
├─────────────────────────────────┤
│  YOUR CAPTION:                  │
│  [Editable text area — click    │
│   to edit AI-generated caption] │
│  Character count: 240/500       │
├─────────────────────────────────┤
│  YOUR PRICE:  $27.00  [Edit]    │
├─────────────────────────────────┤
│  [DECLINE]  [SAVE]  [✓ APPROVE] │
└─────────────────────────────────┘
```

**Behavior on APPROVE:**
1. Dashboard POSTs to N8N webhook with all post data
2. Shows loading spinner on the Approve button
3. N8N posts to Telegram (and Facebook if enabled)
4. N8N returns success response
5. Dashboard shows green success toast: "✅ Posted to @my_channel"
6. Card disappears — next post in queue loads automatically

**Behavior on DECLINE:**
1. Optional: prompt for decline reason (or just one click)
2. Status updated to `declined` in Convex
3. Card disappears — next post loads

**Behavior on SAVE (without approving):**
1. Saves edited caption and/or price to Convex
2. Status stays `pending_review`
3. Post stays in queue with your edits preserved

**Queue navigation:**
- Shows "Post X of Y in queue" at the top
- Left/right arrow keys to navigate between posts without approving
- Keyboard shortcut: `A` = Approve, `D` = Decline, `E` = focus edit field

---

### Page 3: Posts Database (`/posts`)

**Layout:** Full-width searchable data table

**Columns:**
| Column | Description |
|--------|-------------|
| Thumbnail | First photo, small preview |
| Category | Badge: Casual / Dress / Home |
| Source | Source channel name |
| Target | Your channel name |
| Original Price | Price from source |
| My Price | Your selling price |
| Status | Color-coded badge |
| Date | Relative (e.g. "2 hours ago") |
| Actions | View, Re-queue, Delete |

**Filter bar:**
- Status: All / Pending Review / Posted / Declined / Failed
- Category: All / Casual / Dress / Home
- Channel: All / [dropdown of your channels]
- Date range picker
- Search box (searches caption text)

**Bulk actions (when rows selected):**
- Bulk approve (sends all selected to N8N for publishing)
- Bulk decline
- Export to CSV

**Row click:** Opens a full detail modal with all photos and complete caption

---

### Page 4: Channel & Flow Manager (`/channels`)

**This is how you add a new source channel without touching N8N or code.**

**Flow cards list (left):**
- Each active flow shown as a card
- Card shows: source channel, category badge, target channel, active/paused toggle
- "Add New Flow" button at top

**New Flow / Edit Flow form (right panel):**

```
Flow Name:           [Casual Turkey 1             ]
Source Channel:      [@turkey_casual_wholesale    ]
Category:            [● Casual ○ Dress ○ Home ○ Other]
Target Channel:      [@my_casual_channel          ]

Pricing:
  Type:              [● Fixed Amount ○ Percentage ○ Same Price]
  Margin:            [$  5.00                     ]
  Example:           Source $25 → Your Price $30.00

Poll Interval:       [● 15 min ○ 30 min ○ 1 hour ○ Manual]

Facebook Posting:    [● Enabled ○ Disabled         ]

AI Style Prompt:
  [Text area for custom AI instructions for this channel.
   Example: "Write in friendly Arabic. Mention quality
   and sizing. Always end with 'للطلب تواصل معنا'.
   Keep under 5 lines."]

[Cancel]                              [Save Flow]
```

**Save behavior:**
- Saves flow config to Convex `flows` table
- Calls N8N API to create/update the N8N workflow for this channel
- Shows success confirmation

---

### Page 5: Catalogs (`/catalogs`)

**Layout:** Calendar grid + PDF list

**Features:**
- Calendar view showing which days have generated catalogs
- Table: date, item count, breakdown, file size, download button
- Preview: click any catalog to see a visual preview of the PDF in-browser
- Regenerate: button to manually trigger catalog generation for any past date

---

### Page 6: Settings (`/settings`)

**Sections:**

**General:**
- Default margin value
- Default currency display
- Notification preferences (Telegram bot notifications on/off)

**AI Prompts:**
- Global base prompt (applies to all channels)
- Per-category prompt overrides
- Test prompt: paste a sample caption and preview the AI output

**Scheduling:**
- Time for daily catalog generation
- Default poll interval for new flows

**API Connections:**
- Show connection status for: Convex, Gemini API, Telegram Bot, Facebook
- Green checkmark / red X for each
- "Test Connection" button for each

**Danger Zone:**
- Clear all declined posts
- Reset all settings to defaults

---

## 10. AI Caption Generation — Prompt System

### Base System Prompt (Global)

This prompt is sent with every Gemini API call:

```
You are a social media copywriter for a wholesale clothing reseller in Turkey.
Your job is to write short, engaging product captions for Telegram and Facebook.

Rules:
- Write in [LANGUAGE: Arabic by default]
- Keep the caption under 6 lines
- Mention the price clearly: "السعر: $[MY_PRICE]"
- Do NOT use hashtags unless asked
- Do NOT translate literally — write naturally and energetically
- Do NOT mention the original source or supplier
- Sound excited but not fake
- End with a contact prompt: "للطلب تواصل معنا 📩" (or configured end line)

You will receive:
- Original caption (for reference, do not copy)
- Product category
- Original price (ignore this — use my price instead)
- My selling price (use this in the caption)
```

### Per-Category Prompt Additions

**Casual Clothing:**
```
This is casual / everyday clothing. Tone: friendly, accessible, fun.
Mention: variety of sizes available, comfortable fabric, everyday wear.
```

**Dresses:**
```
This is women's dresses / formal wear. Tone: elegant, aspirational, confident.
Mention: occasion suitability (weddings, outings, etc.), elegant cut, quality fabric.
```

**Home Clothing:**
```
This is home / loungewear. Tone: comfortable, cozy, family-friendly.
Mention: soft fabric, relaxed fit, great for home, available in family sizes.
```

### Example Gemini API Request Body

```json
{
  "contents": [{
    "parts": [{
      "text": "[Base System Prompt]\n[Category Prompt]\n\nOriginal caption: توب قطن صيفي مريح\nCategory: casual\nMy selling price: $27\n\nWrite the new caption now:"
    }]
  }],
  "generationConfig": {
    "temperature": 0.7,
    "maxOutputTokens": 300,
    "topP": 0.9
  }
}
```

### Fallback Behavior

If the Gemini API call fails (network error, rate limit, etc.):
- N8N catches the error
- Post is saved to Convex with `generated_caption = original_caption` and a flag `ai_failed: true`
- Post appears in review queue with a warning banner: "AI generation failed — please edit manually"
- You can still approve/decline normally

---

## 11. Pricing Formula System

### Formula Types

**Fixed Amount (recommended for beginners):**
```
my_price = original_price + fixed_margin
Example: $25 original + $5 margin = $30 your price
Config: { type: "fixed", value: 5 }
```

**Percentage:**
```
my_price = original_price * (1 + percentage/100)
Example: $25 original + 10% = $27.50 your price
Config: { type: "percentage", value: 10 }
```

**Same Price (no markup — for when you want to match source):**
```
my_price = original_price
Config: { type: "same", value: 0 }
```

**Custom Formula (advanced — set per flow):**
```
Tiered example:
  if original_price < 20: my_price = original_price + 3
  if original_price 20-50: my_price = original_price + 5
  if original_price > 50: my_price = original_price * 1.08
```

### Price Not Found Handling

When the scraper cannot detect a price in the source caption:
- `original_price = 0`
- `price_found = false`
- In the review queue: price field shows "⚠️ Price not detected" in amber
- `my_price` defaults to 0
- You must manually enter the price before approving
- The Approve button is disabled until a price > 0 is entered

---

## 12. Implementation Plan — Phase by Phase

> **How to read this plan:**
> Each phase is self-contained. At the end of every phase you have something working that you can actually use. Do not skip phases or try to do two at once. The order matters.

---

### Phase 0 — Environment Setup (Day 1)

**Goal:** Every tool installed, every account created, every API key obtained. Nothing breaks before you start building.

#### Step 0.1 — Install Core Tools

1. **Install Node.js 20 LTS**
   - Download from: https://nodejs.org/en/download (choose LTS)
   - Verify: `node --version` → should show `v20.x.x`
   - Verify: `npm --version` → should show `10.x.x`

2. **Install Python 3.11+**
   - Download from: https://python.org/downloads
   - During install: ✅ check "Add Python to PATH"
   - Verify: `python --version` → should show `Python 3.11.x`
   - Verify: `pip --version`

3. **Install N8N globally**
   ```bash
   npm install -g n8n
   ```
   - Verify: `n8n --version`

4. **Install PM2 globally**
   ```bash
   npm install -g pm2
   ```
   - Verify: `pm2 --version`

5. **Install Python packages**
   ```bash
   pip install telethon fpdf2 pillow python-dotenv aiofiles
   ```

6. **Install Git** (if not already installed)
   - Download from: https://git-scm.com/downloads

#### Step 0.2 — Create All Required Accounts

1. **Convex account**
   - Go to: https://dashboard.convex.dev
   - Sign up with GitHub or email
   - Create new project: name it `wholesale-automator`
   - Note your deployment URL (format: `https://xxx.convex.cloud`)

2. **Gemini API key**
   - Go to: https://aistudio.google.com/app/apikey
   - Sign in with Google account
   - Click "Create API key"
   - Copy and save the key somewhere safe
   - Verify free tier: 1,500 requests/day

3. **Telegram secondary account**
   - Get a second SIM card or use a virtual number service
   - Create a new Telegram account (NEVER use your main account)
   - Join all source channels you want to scrape (from this secondary account)

4. **Telegram API credentials**
   - Go to: https://my.telegram.org/apps
   - Log in with your secondary account
   - Click "API development tools"
   - Fill in app name (e.g. "wholesale-scraper"), short name, platform: "Other"
   - Copy: `api_id` (a number) and `api_hash` (a long string)

5. **Telegram Bot** (for notifications + posting)
   - Open Telegram → search for `@BotFather`
   - Send: `/newbot`
   - Choose a name: e.g. "Wholesale Automator Bot"
   - Choose a username: e.g. `wholesale_automator_bot`
   - Copy the token (format: `1234567890:ABCDEFabcdef...`)
   - Add this bot as admin to your target posting channels

6. **Facebook Developer account + Page Token** (for Facebook cross-posting)
   - Go to: https://developers.facebook.com
   - Create a developer account if you don't have one
   - Create a new app: type = "Business"
   - Add "Facebook Login" product
   - Go to Graph API Explorer: https://developers.facebook.com/tools/explorer
   - Select your app, select your Facebook Page
   - Request permissions: `pages_manage_posts`, `pages_read_engagement`
   - Generate a long-lived token (valid 60 days)
   - Copy your Page ID and Page Access Token

#### Step 0.3 — Create Project Folder Structure

Run these commands to create your project:

```bash
mkdir wholesale-automator
cd wholesale-automator

# Create all subdirectories
mkdir -p scripts
mkdir -p data/media
mkdir -p data/catalogs
mkdir -p dashboard

# Create .env file
touch .env

# Create the Python scripts (empty for now)
touch scripts/telethon_auth.py
touch scripts/telethon_scraper.py
touch scripts/telegram_post.py
touch scripts/generate_pdf.py
```

#### Step 0.4 — Fill in the `.env` File

Create `/wholesale-automator/.env` with:

```env
# Telegram (secondary account)
TELEGRAM_API_ID=your_api_id_here
TELEGRAM_API_HASH=your_api_hash_here
TELEGRAM_SESSION_NAME=wholesale_session

# Telegram Bot
TELEGRAM_BOT_TOKEN=your_bot_token_here
TELEGRAM_NOTIFY_CHAT_ID=your_personal_chat_id

# Convex
CONVEX_URL=https://your-deployment.convex.cloud
CONVEX_API_KEY=your_convex_api_key

# Gemini AI
GEMINI_API_KEY=your_gemini_api_key

# Facebook
FACEBOOK_PAGE_ID=your_page_numeric_id
FACEBOOK_PAGE_TOKEN=your_long_lived_page_token

# Pricing defaults
DEFAULT_MARGIN=5
DEFAULT_MARGIN_TYPE=fixed

# Paths
SCRIPTS_PATH=/full/path/to/wholesale-automator/scripts
DATA_PATH=/full/path/to/wholesale-automator/data

# N8N
N8N_PORT=5678
```

**✅ Phase 0 Complete Checklist:**
- [ ] Node.js 20 installed and verified
- [ ] Python 3.11+ installed and verified
- [ ] N8N installed and verified
- [ ] PM2 installed and verified
- [ ] Python packages installed
- [ ] Convex account created + project created
- [ ] Gemini API key obtained
- [ ] Secondary Telegram account created + API credentials obtained
- [ ] Telegram bot created + token obtained
- [ ] Bot added as admin to target channels
- [ ] Facebook Page Token obtained
- [ ] Folder structure created
- [ ] `.env` file filled in completely

---

### Phase 1 — Foundation & Scraping (Days 2–3)

**Goal:** Telegram scraper works end-to-end. You can run it manually and see JSON output with real posts from a real source channel.

#### Step 1.1 — Write `telethon_auth.py`

Write the authentication script (see full code in Section 8).

Run it:
```bash
cd wholesale-automator
python scripts/telethon_auth.py
```

- It will ask for your phone number → enter the secondary account number
- It will send a Telegram code → enter it
- It will ask for your 2FA password if enabled → enter it
- It creates a session file under `.local/telegram/` using the configured session stem, for example `.local/telegram/wholesale_session.session`
- **Keep this file safe — it's your login. Do not share it.**

#### Step 1.2 — Write `telethon_scraper.py`

Write the full scraper script (see specification in Section 8).

Start simple — get it working for one channel before adding all features:

```python
# Minimal version to test first
from telethon import TelegramClient
from telethon.tl.functions.messages import GetHistoryRequest
import asyncio, json, os, re, sys, argparse
from dotenv import load_dotenv
from datetime import datetime, timedelta

load_dotenv()

API_ID   = int(os.getenv('TELEGRAM_API_ID'))
API_HASH = os.getenv('TELEGRAM_API_HASH')
SESSION  = os.getenv('TELEGRAM_SESSION_NAME', 'wholesale_session')
DATA_PATH = os.getenv('DATA_PATH', './data')

def extract_price(text):
    patterns = [
        r'\$\s*(\d+(?:\.\d{1,2})?)',
        r'(\d+(?:\.\d{1,2})?)\s*\$',
        r'(\d+(?:\.\d{1,2})?)\s*usd',
        r'(\d+(?:\.\d{1,2})?)\s*دولار',
    ]
    text_lower = text.lower()
    for pattern in patterns:
        match = re.search(pattern, text_lower)
        if match:
            return float(match.group(1)), True
    return 0.0, False

async def scrape(channel, since_minutes=15):
    results = []
    since_dt = datetime.utcnow() - timedelta(minutes=since_minutes)
    media_dir = os.path.join(DATA_PATH, 'media', channel.lstrip('@'))

    async with TelegramClient(SESSION, API_ID, API_HASH) as client:
        entity = await client.get_entity(channel)
        messages = await client.get_messages(entity, limit=50)

        for msg in messages:
            if msg.date.replace(tzinfo=None) < since_dt:
                continue
            if not msg.photo and not msg.media:
                continue

            caption = msg.message or ''
            price, found = extract_price(caption)

            msg_dir = os.path.join(media_dir, str(msg.id))
            os.makedirs(msg_dir, exist_ok=True)

            photo_paths = []
            if msg.photo:
                path = os.path.join(msg_dir, 'photo_1.jpg')
                await client.download_media(msg, path)
                photo_paths.append(path)

            results.append({
                'source_message_id': msg.id,
                'source_channel': '-1001234567890',
                'original_caption': caption,
                'photo_paths': photo_paths,
                'photo_count': len(photo_paths),
                'original_price': price,
                'price_found': found,
                'original_currency': 'USD',
                'scraped_at': int(msg.date.timestamp() * 1000)
            })

    return results

if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--channel', required=True)
    parser.add_argument('--since', default='15m')
    args = parser.parse_args()

    minutes = int(args.since.rstrip('mh')) * (60 if 'h' in args.since else 1)
    posts = asyncio.run(scrape(args.channel, minutes))
    print(json.dumps(posts))
```

#### Step 1.3 — Test the Scraper Manually

```bash
python scripts/telethon_scraper.py --channel=@source_channel_name --since=24h
```

Expected output: A JSON array of posts printed to the console.

**What to verify:**
- Photos are downloaded to `/data/media/channel_name/message_id/`
- Prices are extracted correctly from captions that have prices
- Posts without prices show `original_price: 0, price_found: false`
- No errors about session or authentication

**Troubleshooting:**
- `SessionPasswordNeededError`: You have 2FA enabled. Use `await client.sign_in(password='your_2fa_password')`
- `ChannelPrivateError`: Your secondary account is not a member of that channel. Join it first.
- `FloodWaitError`: Telegram rate limited you. Wait the specified seconds.

#### Step 1.4 — Set Up Convex Database

1. In your project folder:
   ```bash
   cd dashboard
   npm init -y
   npm install convex
   npx convex dev
   ```
   This will link to your Convex project and start the development server.

2. Create the schema file:
   ```bash
   # In dashboard/convex/schema.ts
   # Paste the full schema from Section 6
   ```

3. Create the mutation files:
   ```bash
   # dashboard/convex/posts.ts
   # Write the basic create mutation first
   ```

4. Test by opening Convex dashboard: https://dashboard.convex.dev
   - You should see your `posts` table in the Data tab
   - `posts:create` should only accept ingestion-safe create statuses, not end-state publish statuses

**✅ Phase 1 Complete Checklist:**
- [ ] `telethon_auth.py` runs successfully, session file created
- [ ] `telethon_scraper.py` runs on a real source channel without errors
- [ ] Photos are downloading to the correct folder
- [ ] JSON output is valid and contains real post data
- [ ] Convex project linked and schema deployed
- [ ] `posts:create` mutation working (test via Convex dashboard)

---

### Phase 2 — N8N Automation Pipeline (Days 4–5)

**Goal:** N8N is running, Flow 1 is built, posts arrive in Convex automatically every 15 minutes.

**Current repo note:** the shipped repo now includes a reusable Flow 1 template export under `n8n/flows/flow1_ingest_template.json`. In the current implementation, pricing remains active in Flow 1 and Gemini now runs for AI-eligible posts, while Flow 1 still writes review-ready fallback records whenever AI is skipped or fails.

#### Step 2.1 — Start N8N

```bash
n8n start
```

Open `http://localhost:5678` → Create your local account.

#### Step 2.2 — Run N8N in Background with PM2

```bash
pm2 start n8n
pm2 save
pm2 startup
```
Run the command that `pm2 startup` outputs (it will look like `sudo env PATH=...`).
After this, N8N starts automatically on machine boot.

#### Step 2.3 — Build Flow 1 in N8N (Without AI First)

Build a simplified Flow 1 first without the Gemini step to test the pipeline:

1. Open N8N → New Workflow → name it "Ingest: [Channel Name]"
2. Add **Schedule Trigger** node:
   - Interval: Every 15 minutes
3. Add **Execute Command** node:
   - Command: `python /full/path/to/scripts/telethon_scraper.py --channel=@channel_name --since=15m`
4. Add **Code** node:
   - Parse the stdout JSON: `return JSON.parse($input.first().json.stdout).map(p => ({json: p}))`
5. Add **IF** node:
   - Check if array is not empty: `{{ $input.all().length > 0 }}`
6. Add **HTTP Request** node (save to Convex):
   - Method: POST
   - URL: `{{ $env.CONVEX_URL }}/api/mutation`
   - Headers: `Authorization: Convex {{ $env.CONVEX_API_KEY }}`
   - Body: paste the create mutation payload

#### Step 2.4 — Add N8N Environment Variables

In N8N → Settings → n8n Settings → Environments:
Add all variables from Section 14.

#### Step 2.5 — Test Flow 1 Manually

1. In N8N, click the "Execute workflow" button (play triangle)
2. Watch the execution in the N8N UI — each node should turn green
3. Check Convex dashboard → Data tab → posts table
4. You should see new rows with `status: "pending_review"`

**Troubleshooting:**
- If Execute Command fails: Check that Python is in PATH, check the script path is absolute
- If HTTP Request to Convex fails: Check the URL and API key, check mutation path string
- If no posts returned: The channel might not have posted in the last 15 minutes — use `--since=24h` for testing

**✅ Phase 2 Complete Checklist:**
- [ ] N8N running at localhost:5678
- [ ] PM2 configured so N8N starts on boot
- [ ] Flow 1 built with all nodes
- [ ] Manual execution works end-to-end
- [ ] Posts appear in Convex `posts` table with correct data
- [ ] `status` field is correctly set to `pending_review`

---

### Phase 3 — AI Integration (Day 6)

**Goal:** Gemini API is integrated into Flow 1. Every AI-eligible post (non-empty normalized caption plus usable pricing) in Convex gets a real AI-generated caption, while fallback posts still save safely to review.

#### Step 3.1 — Test the Gemini API Manually

Before adding it to N8N, test it directly:

```bash
curl -X POST \
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=YOUR_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "contents": [{"parts": [{"text": "Write a short Arabic caption for casual clothing priced at $27. Keep under 5 lines."}]}]
  }'
```

You should get a JSON response with the generated text.

#### Step 3.2 — Add Gemini Node to Flow 1

1. In N8N, open Flow 1
2. Between the "Split In Batches" node and the "Save to Convex" node, add:
3. **HTTP Request** node for Gemini:
   - Method: POST
   - URL: `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={{ $env.GEMINI_API_KEY }}`
   - Body (JSON):
     ```json
     {
       "contents": [{
         "parts": [{
           "text": "You are a wholesale clothing reseller. Write a short Arabic caption. Category: {{ $json.category }}. My price: ${{ $json.my_price }}. Reference description: {{ $json.original_caption }}. Keep under 5 lines. End with: للطلب تواصل معنا 📩"
         }]
       }],
       "generationConfig": {
         "temperature": 0.7,
         "maxOutputTokens": 300
       }
     }
     ```
4. Add **Set** node after Gemini to extract the text:
   - `generated_caption` = `{{ $json.candidates[0].content.parts[0].text }}`

#### Step 3.3 — Keep Pricing In The Existing Review-Payload Step

Pricing already lands in the shipped Phase 2 Flow 1 template. In Phase 3:
- keep `my_price` and `pricing_formula` in the existing review-payload build step
- do not duplicate pricing logic inside the Gemini extraction node
- only call Gemini after the final `my_price` for the post is already known

#### Step 3.4 — Update the Convex Save Node

Make sure the HTTP Request to Convex now includes `generated_caption` and `my_price` in the mutation args.

#### Step 3.5 — Test End-to-End

Run the workflow manually. Check in Convex that:
- `generated_caption` is now populated with AI-written Arabic text
- `my_price` is correctly calculated
- `status` is still `pending_review`

**✅ Phase 3 Complete Checklist:**
- [ ] Gemini API called successfully from N8N
- [ ] Generated captions in Arabic appear in Convex posts
- [ ] Existing pricing formula is still applied correctly
- [ ] Flow runs end-to-end without errors
- [ ] Error handling: if Gemini fails, post still saves with original caption

---

### Phase 4 — Dashboard Core (Days 7–9)

**Goal:** Next.js dashboard is running at localhost:3000 with navigation, real-time Convex connection, and the Overview page.

#### Step 4.1 — Upgrade the Existing `dashboard/` Workspace

```bash
cd wholesale-automator/dashboard
npm install
```

In the current repo state, `dashboard/` is not a blank app folder. It already contains the live Convex workspace and generated files, so Phase 4 must add the missing Next.js runtime in place rather than re-running `create-next-app`.

Add or maintain:

- `package.json` scripts for `dev`, `build`, `lint`, and `typecheck`
- `tsconfig.json`
- `next-env.d.ts`
- `next.config.mjs`
- `postcss.config.mjs`
- `tailwind.config.ts`
- `app/`, `components/`, and `lib/` runtime files

#### Step 4.2 — Install Additional Dependencies

```bash
npm install next react react-dom convex lucide-react recharts date-fns
npm install -D typescript tailwindcss postcss autoprefixer eslint eslint-config-next @types/node @types/react @types/react-dom
```

Notes:

- `convex` is already present in the workspace and should be preserved.
- Radix packages are not required for the shipped Phase 4 shell and Overview page.

#### Step 4.3 — Refresh Convex Types And Overview Reads

```bash
npx convex dev --once
```

In the current repo state this refreshes generated Convex types and applies any additive Phase 4 indexes. It does not create the `convex/` folder from scratch.

#### Step 4.4 — Build the Layout

Create `app/layout.tsx` with:
- Sidebar navigation (Overview, Review, Posts, Channels, Catalogs, Settings)
- Top bar with queue pressure and system status
- ConvexProvider wrapping the app
- Shared design tokens derived from `.cursor/DESIGN_SYSTEM.md`

#### Step 4.5 — Build the Overview Page

Create `app/page.tsx` with:
- Stats cards reading from Convex `getStats` query
- Activity feed using real-time Convex subscription
- Basic charts using Recharts
- A read-only N8N status probe for the system bar
- Safe thumbnail rendering for local media paths under `data/media/`

Reserved route files should also exist for:

- `/review`
- `/posts`
- `/channels`
- `/catalogs`
- `/settings`

These routes are shell-complete placeholders in Phase 4 and should not imply that review, publish, catalog, or settings mutations are already implemented.

#### Step 4.6 — Run and Verify

```bash
npm test
npm run lint
npm run typecheck
npm run build
npm run dev
```

Open `http://localhost:3000`. You should see:
- The sidebar navigation
- Stats cards with real data from Convex
- Placeholder routes that render through the same shell
- No console errors

**✅ Phase 4 Complete Checklist:**
- [ ] Next.js app running at localhost:3000
- [ ] Convex connected (real-time data in stats cards)
- [ ] Sidebar navigation working for all routes
- [ ] Overview page shows correct post counts
- [ ] Activity feed updates in real-time when new posts arrive
- [ ] N8N status degrades safely when misconfigured or auth-protected
- [ ] Local media thumbnails resolve through a safe dashboard bridge instead of direct filesystem URLs

---

### Phase 5 — Review Queue & Publishing (Days 10–12)

**Goal:** The review queue works completely. You can see posts, edit captions, approve to publish, and decline. Telegram posting works.

#### Step 5.1 — Write `telegram_post.py`

Write the posting script (see specification in Section 8).

Test it manually first:
```bash
python scripts/telegram_post.py \
  --channel=@your_test_channel \
  --caption="Test post from the automator" \
  --photos='["/path/to/test/photo.jpg"]'
```

Verify: The photo and caption appear in your test channel.

#### Step 5.2 — Build N8N Flow 3 (Publish Webhook)

1. New Workflow in N8N → name "Publish on Approval"
2. Add **Webhook** trigger:
   - HTTP Method: POST
   - Path: `publish-post`
   - Full URL will be: `http://localhost:5678/webhook/publish-post`
3. Add **Execute Command** node (run telegram_post.py)
4. Add **IF** node (check facebook_enabled)
5. Add **HTTP Request** (Facebook API — connect to dummy endpoint for now)
6. Add **HTTP Request** (Update Convex status to `posted`)
7. Add **Respond to Webhook** node (return success JSON)

Copy the webhook URL from N8N. Add it to `dashboard/.env.local` as a server-side value:
```
N8N_PUBLISH_WEBHOOK=http://localhost:5678/webhook/publish-post
```

#### Step 5.3 — Build the Review Queue UI

Create `app/review/page.tsx`:

- Split-screen 50/50 layout
- Left side: Original post data (read-only)
- Right side: Editable caption + price + action buttons
- "Queue empty" state when no pending posts
- "Post X of Y" counter

**Key functions to implement:**
```typescript
// Fetch next pending_review post from Convex
const post = useQuery(api.posts.getNextPendingReview);

// Approve: call N8N webhook
async function handleApprove() {
  setLoading(true);
  const response = await fetch('/api/publish-post', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      post_id: post._id,
      target_channel: post.target_channel,
      photo_paths: post.photo_paths,
      caption: editedCaption,
      my_price: editedPrice,
      facebook_enabled: post.facebook_enabled,
    })
  });
  // Handle response, show toast, load next post
}

// Decline: call Convex mutation directly
async function handleDecline() {
  await declineMutation({ id: post._id, reason: declineReason });
  // Load next post
}
```

#### Step 5.4 — Test the Full Approve Flow

1. Make sure a post is in `pending_review` status in Convex
2. Open the review queue at `localhost:3000/review`
3. Click Approve
4. Verify in Telegram: the post appears in your target channel
5. Verify in Convex: the post status changed to `posted`

**✅ Phase 5 Complete Checklist:**
- [ ] `telegram_post.py` posts successfully to your channel
- [ ] N8N Flow 3 runs end-to-end when webhook is called
- [ ] Review queue displays posts in split-screen layout
- [ ] Caption editing works (changes saved before approving)
- [ ] Price editing works (Approve button disabled until price > 0)
- [ ] Approve → Telegram post live → status updated → next post loads
- [ ] Decline → post removed from queue → status updated
- [ ] Success toast appears after successful publish

---

### Phase 6 — PDF Catalog & Scheduling (Days 13–14)

**Goal:** Daily PDF catalog is generated automatically at 8 AM and sent to your Telegram channel. You can also trigger it manually from the dashboard.

#### Step 6.1 — Write `generate_pdf.py`

Install Amiri Arabic font for better rendering:
```bash
# Download Amiri font: https://fonts.google.com/specimen/Amiri
# Place in: /data/fonts/Amiri-Regular.ttf
```

Build the PDF generator (see specification in Section 8):
- Cover page with date and summary
- Two-column product grid per category
- Product photo, caption excerpt, your price per cell

Test manually:
```bash
python scripts/generate_pdf.py \
  --date=today \
  --data='[{"generated_caption":"Test product","my_price":27,"photo_paths":["/path/to/photo.jpg"],"category":"casual"}]'
```

Open the generated PDF and verify it looks correct.

#### Step 6.2 — Build N8N Flow 2 (Daily Catalog)

1. New Workflow → "Daily PDF Catalog"
2. **Schedule Trigger:** Every day at 08:00 AM
3. **HTTP Request:** Query Convex for last 24h posts
4. **IF:** Check result is not empty
5. **Execute Command:** Run `generate_pdf.py`
6. **Read Binary File:** Load the PDF
7. **Telegram Bot:** Send PDF to channel
8. **HTTP Request:** Mark posts as `catalog_included`

#### Step 6.3 — Build the Catalogs Page in Dashboard

Create `app/catalogs/page.tsx`:
- List of all generated catalogs from the `catalogs` Convex table
- Download button for each
- "Generate Now" button that manually triggers Flow 2 via N8N API
- Stats: total items, breakdown by category

#### Step 6.4 — Test

1. Manually trigger Flow 2 from N8N
2. Verify PDF is saved to `/data/catalogs/`
3. Verify PDF arrives in your Telegram channel
4. Verify posts are marked `catalog_included: true` in Convex
5. Verify catalog appears in the dashboard Catalogs page

**✅ Phase 6 Complete Checklist:**
- [ ] `generate_pdf.py` generates a correct A4 PDF
- [ ] Arabic text renders correctly in the PDF
- [ ] N8N Flow 2 runs successfully when triggered manually
- [ ] PDF arrives in Telegram channel
- [ ] Catalogs page in dashboard shows the generated catalog
- [ ] Posts are marked as catalog_included after generation

---

### Phase 7 — Channel Manager & Settings (Days 15–16)

**Goal:** You can add a new source channel, configure it fully, and have it automatically start processing — all from the dashboard UI.

#### Step 7.1 — Build the Flows Convex Table

Add `flows` table to schema (see Section 6).
Create Convex mutations: `flows:create`, `flows:update`, `flows:delete`, `flows:toggle`.

#### Step 7.2 — N8N REST API Integration

N8N has a built-in REST API you can call to create/activate/deactivate workflows programmatically.

Enable it in N8N Settings → API → Enable REST API.

The dashboard will use this to:
- Create a new N8N workflow when you add a flow
- Activate/deactivate it when you toggle it on/off

Key N8N API endpoints:
```
GET    /api/v1/workflows          → list all workflows
POST   /api/v1/workflows          → create new workflow
PATCH  /api/v1/workflows/{id}     → update workflow
POST   /api/v1/workflows/{id}/activate   → activate
POST   /api/v1/workflows/{id}/deactivate → deactivate
```

#### Step 7.3 — Build the Channel Manager Page

Create `app/channels/page.tsx`:
- List of all configured flows
- Toggle active/paused per flow
- Edit button → opens the flow configuration form
- Delete button (with confirmation)
- "Add New Flow" button → opens blank form

**Form fields:** (see Section 9 for full spec)

**Save logic:**
1. Save flow config to Convex `flows` table
2. Call N8N REST API to create/update the N8N workflow
3. Show success confirmation

#### Step 7.4 — Build the Settings Page

Create `app/settings/page.tsx` with all sections from Section 9.

Test: Change the default margin → verify new posts use the new margin.

**✅ Phase 7 Complete Checklist:**
- [ ] `flows` table exists in Convex and can be read/written
- [ ] N8N REST API enabled and accessible from dashboard
- [ ] Channel Manager page lists all flows
- [ ] Adding a new flow from the dashboard creates a real N8N workflow
- [ ] Toggling a flow pauses/resumes it in N8N
- [ ] Settings page saves and applies changes correctly

---

### Phase 8 — Facebook Integration (Day 17)

**Goal:** Posts are cross-posted to your Facebook Page when Facebook is enabled for a flow.

#### Step 8.1 — Test the Facebook Graph API Manually

```bash
curl -X POST \
  "https://graph.facebook.com/v19.0/YOUR_PAGE_ID/photos" \
  -F "message=Test post from automator" \
  -F "url=https://upload.wikimedia.org/wikipedia/commons/thumb/b/b6/Image_created_with_a_mobile_phone.png/1200px-Image_created_with_a_mobile_phone.png" \
  -F "access_token=YOUR_PAGE_TOKEN"
```

Verify the photo appears on your Facebook Page.

#### Step 8.2 — Handle Multiple Photos on Facebook

For posts with multiple photos, use the staged upload approach:
1. Upload each photo separately to get photo IDs
2. Create a multi-photo post with all IDs

This logic goes in N8N Flow 3, in the Facebook step.

#### Step 8.3 — Add Token Refresh Reminder System

Add to the Settings page: a visible warning when the Facebook token is within 10 days of expiry.

Store the token expiry date in Convex settings:
```
Key: "facebook_token_expires_at"
Value: "2026-06-07" (date string)
```

Dashboard shows: "⚠️ Facebook token expires in 8 days. Refresh it now."

**✅ Phase 8 Complete Checklist:**
- [ ] Facebook API test post works manually
- [ ] N8N Flow 3 posts to Facebook when enabled
- [ ] Multiple photos post as an album on Facebook
- [ ] Token expiry warning shows in dashboard settings
- [ ] Toggle Facebook on/off per flow works correctly

---

### Phase 9 — Testing & Hardening (Days 18–19)

**Goal:** The entire system runs reliably for 48 hours without manual intervention. All edge cases handled.

#### Step 9.1 — End-to-End Testing

Run the full system for 24 hours and monitor:
- Do posts arrive from all source channels?
- Do AI captions look correct?
- Do prices calculate correctly?
- Do PDFs generate at 8 AM?
- Does the review queue work smoothly?

#### Step 9.2 — Edge Case Handling

Test and verify each of these scenarios:

| Scenario | Expected Behavior |
|----------|------------------|
| Post with no photos | Skip (don't add to queue) |
| Post with no price | Add to queue, price = 0, Approve disabled |
| Gemini API timeout | Save with original caption, flag `ai_failed: true` |
| Telegram rate limit | Catch error, retry after 30 seconds |
| Duplicate post (same message_id seen twice) | Skip silently (deduplication check) |
| Convex write failure | Log error, retry up to 3 times |
| N8N crashes and restarts | PM2 restarts it, all flows resume automatically |
| Facebook token expired | Log error, skip Facebook, post to Telegram only |
| Target channel not found | Log error, mark post as `failed` in Convex |
| Very long caption from source | Truncate input to Gemini at 2000 chars |

#### Step 9.3 — Add Deduplication

In `telethon_scraper.py`, before adding a post to the output array:

```python
# Check if this message_id was already processed
# Query Convex: posts:existsBySourceMsgId
# If exists: skip
# If not: include in output
```

Create the Convex query:
```typescript
export const existsBySourceMsgId = query({
  args: { source_channel: v.string(), source_message_id: v.number() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("posts")
      .withIndex("by_source_msg", q =>
        q.eq("source_channel", args.source_channel)
         .eq("source_message_id", args.source_message_id)
      )
      .first();
    return existing !== null;
  }
});
```

#### Step 9.4 — Add Error Notifications

In N8N, add an error output to every node that can fail:
- If any node errors: send a Telegram message to yourself with the error details
- This way you know immediately if something breaks

In N8N: Settings → Workflow Settings → Error Workflow → Create an error notification workflow

**✅ Phase 9 Complete Checklist:**
- [ ] 24-hour test run completed without critical failures
- [ ] Deduplication working (same post never appears twice)
- [ ] All edge cases in the table above tested and handled
- [ ] Error notifications arrive in your Telegram when something fails
- [ ] N8N recovers automatically after machine restart (PM2 test)

---

### Phase 10 — Polish & Launch (Day 20)

**Goal:** The system looks clean, is easy to use, and is ready for daily use indefinitely.

#### Step 10.1 — Dashboard Visual Polish

- Review all pages for consistency in colors, spacing, typography
- Add loading states to all data-fetching operations
- Add empty state illustrations for empty pages
- Ensure the review queue works smoothly on different screen sizes

#### Step 10.2 — Keyboard Shortcuts in Review Queue

| Key | Action |
|-----|--------|
| `A` | Approve current post |
| `D` | Decline current post |
| `E` | Focus caption edit field |
| `→` | Next post (without acting) |
| `←` | Previous post |
| `Esc` | Cancel edit |

#### Step 10.3 — Create a Startup Script

Create `start.sh` (Mac/Linux) or `start.bat` (Windows):

```bash
#!/bin/bash
# start.sh — Start all services for the Wholesale Automator

echo "Starting Wholesale Catalog Automator..."

# Ensure N8N is running
pm2 start n8n --name "n8n" 2>/dev/null || pm2 restart n8n

# Start the dashboard
cd /path/to/wholesale-automator/dashboard
npm run dev &

echo "✅ N8N running at: http://localhost:5678"
echo "✅ Dashboard running at: http://localhost:3000"
echo ""
echo "All systems operational."
```

#### Step 10.4 — Write Your Daily Workflow

Document your own personal workflow for using the system:

```
Every morning:
1. Open http://localhost:3000
2. Check the Overview page — see how many posts are pending review
3. Go to Review Queue — work through all pending posts
   → Takes ~10 seconds per post
4. Check the Catalogs page — verify today's PDF was generated and sent
5. Done.
```

**✅ Phase 10 Complete Checklist:**
- [ ] All pages have consistent design and no broken states
- [ ] Keyboard shortcuts work in review queue
- [ ] Startup script works and starts everything cleanly
- [ ] System has been used for actual daily work without issues
- [ ] All N8N flows are active and running on schedule

---

### Phase 11 — Local Control Center (Post-Launch)

**Goal:** Move local operations into the dashboard so the operator can run, verify, and troubleshoot the whole system from one place instead of switching between terminal windows, N8N, and the dashboard.

This phase is intentionally separate from Phase 5. Phase 5 delivers the operator workflow for review and publish, but it does not turn the dashboard into the control plane for local services.

#### Step 11.1 — Add a Dashboard Control Center Page

Add a new dashboard route, for example `/control`, that becomes the single-screen local operations page.

Planned file locations:
- `dashboard/app/control/page.tsx`
- `dashboard/components/control-center.jsx`
- `dashboard/app/api/control/status/route.ts`
- `dashboard/app/api/control/<action>/route.ts` for action-specific endpoints

Planned read endpoint:
- `GET /api/control/status`
- response shape:
```json
{
  "success": true,
  "requestId": "req_123",
  "services": {
    "dashboard": { "status": "running" },
    "n8n": { "status": "running" },
    "convex": { "status": "connected" },
    "telegram": { "status": "ready" },
    "gemini": { "status": "ready" },
    "catalog": { "status": "ready" }
  },
  "timestamps": {
    "lastScrapeAt": 1712534400000,
    "lastPublishAt": 1712538000000,
    "lastCatalogAt": 1712541600000
  }
}
```

Planned error shape for all Phase 11 control endpoints:
```json
{
  "success": false,
  "requestId": "req_123",
  "error": "control_request_failed",
  "reason": "human_readable_reason"
}
```

Every endpoint must emit structured logs with:
- `timestamp`
- `requestId`
- `component`
- `event`
- `level`
- `action`
- `reason` on failure

It should show:
- dashboard runtime status
- N8N reachability and basic workflow status
- Convex connectivity and deployment info
- Telegram session health
- Gemini connectivity
- PDF/catalog pipeline readiness
- last successful scrape, publish, and catalog timestamps

#### Step 11.2 — Add Local Action Endpoints

Add dashboard-owned server actions or API routes for safe local operator actions such as:
- test Telegram auth/session
- run a manual scrape for one configured source
- trigger a manual publish dry run
- trigger a manual catalog generation test
- re-check env and local path readiness

Planned endpoint set:
- `POST /api/control/check-telegram-session`
- `POST /api/control/manual-scrape`
- `POST /api/control/publish-dry-run`
- `POST /api/control/generate-catalog-test`
- `POST /api/control/recheck-env`

Each action endpoint must define:
- request JSON schema
- success JSON schema
- failure JSON schema
- a clear ownership boundary to the underlying script/workflow it triggers

These actions must stay operator-safe:
- no silent background retries
- clear success/failure results
- structured logs for every action
- explicit separation between test actions and real publish actions
- same-origin enforcement
- operator authentication/authorization before execution
- CSRF or equivalent anti-forgery protection for state-changing actions
- per-operator and per-action rate limiting
- explicit confirmation or idempotency keys for scrape/publish-like actions
- clear audit fields in logs for every attempt

#### Step 11.3 — Add Service Visibility And Diagnostics

Expose recent structured logs and operator-facing diagnostics inside the dashboard for:
- Python script failures
- N8N webhook and workflow failures
- Convex mutation/query failures
- local media and path errors

The goal is to let the operator answer, from one page:
- Is the system up?
- What is broken?
- What should I retry?
- What needs manual intervention?

This step explicitly includes:
- recent diagnostics visibility in the UI
- structured logging exposure for critical local actions and failures
- clear error-code to operator-message mapping

#### Step 11.4 — Process Lifecycle Management Gate

Process lifecycle management is not part of the default Phase 11 scope.

It may only be implemented if all of these prerequisites are true:
- dashboard, N8N, and any managed local services are owned by PM2 with explicit process names
- no required service depends on manual shell-owned foreground processes
- process ownership is deterministic across shells and workstation restarts
- health checks exist for every managed process before restart actions are exposed

If those prerequisites are not met, Phase 11 must remain diagnostics-plus-test-actions only, and process lifecycle controls must be documented as deferred.

Only after the gate is satisfied may the dashboard expose start/restart actions for:
- dashboard dev/runtime process
- N8N
- Convex local dev process or deployment check

#### Step 11.5 — Define The Operator-First Acceptance Bar

The page is only complete when the operator can do these from the dashboard without switching tools:
1. confirm all local dependencies are healthy
2. run a scrape test
3. verify Telegram session readiness
4. verify Gemini readiness
5. verify catalog/PDF readiness
6. see recent critical failures

**✅ Phase 11 Complete Checklist:**
- [ ] Dashboard has a real Local Control Center page
- [ ] Operator can verify N8N, Convex, Telegram, Gemini, and PDF readiness from the dashboard
- [ ] All actions listed in Step 11.2 have corresponding dashboard endpoints
- [ ] Operator can trigger at least one safe manual test for scrape, publish boundary, and catalog boundary
- [ ] Structured logging exposure is implemented for Local Control Center actions
- [ ] Recent diagnostics visibility is implemented in the dashboard UI
- [ ] Process lifecycle management is explicitly implemented OR documented as deferred
- [ ] Recent critical structured logs are visible in the dashboard
- [ ] Operator can confirm all local dependencies are healthy without leaving the dashboard
- [ ] Operator can verify Telegram session, Gemini readiness, and catalog readiness without leaving the dashboard
- [ ] The operator no longer needs to use separate tools for normal daily health checks

---

## 13. File & Folder Structure

```
wholesale-automator/
│
├── .env                          ← All environment variables
├── .local/telegram/wholesale_session.session  ← Telegram auth session (keep safe!)
├── start.sh                      ← Startup script
│
├── scripts/
│   ├── telethon_auth.py          ← Run once to authenticate
│   ├── telethon_scraper.py       ← Called by N8N Flow 1
│   ├── telegram_post.py          ← Called by N8N Flow 3
│   └── generate_pdf.py           ← Called by N8N Flow 2
│
├── data/
│   ├── media/
│   │   ├── channel_name_1/
│   │   │   ├── 12345/
│   │   │   │   ├── photo_1.jpg
│   │   │   │   └── photo_2.jpg
│   │   │   └── 12346/
│   │   │       └── photo_1.jpg
│   │   └── channel_name_2/
│   │       └── ...
│   │
│   ├── catalogs/
│   │   ├── catalog_2026-04-08.pdf
│   │   ├── catalog_2026-04-09.pdf
│   │   └── ...
│   │
│   └── fonts/
│       └── Amiri-Regular.ttf     ← Arabic font for PDF
│
└── dashboard/
    ├── package.json
    ├── tailwind.config.ts
    ├── next.config.mjs
    ├── postcss.config.mjs
    ├── tsconfig.json
    ├── next-env.d.ts
    ├── .env.local                ← Dashboard-specific env vars
    │
    ├── convex/
    │   ├── schema.ts             ← Full database schema
    │   ├── posts.ts              ← Post mutations and queries
    │   ├── flows.ts              ← Flow config mutations and queries
    │   └── ...                   ← Future Phase 5-7 modules
    │
    ├── components/
    │   ├── app-shell.tsx         ← Shared dashboard shell
    │   ├── overview-dashboard.tsx← Overview page composition
    │   └── ...                   ← Shared UI primitives
    │
    ├── lib/
    │   ├── dashboard-logging.js  ← Structured dashboard logs
    │   ├── local-media.js        ← Safe local media path handling
    │   └── system-status.js      ← N8N status helper logic
    │
    └── app/
        ├── layout.tsx            ← Root layout with sidebar
        ├── page.tsx              ← Overview dashboard
        ├── api/
        │   ├── media/route.ts    ← Local media bridge for thumbnails
        │   └── system-status/route.ts ← Read-only N8N status probe
        ├── review/
        │   └── page.tsx          ← Phase 5 placeholder
        ├── posts/
        │   └── page.tsx          ← Phase 5 placeholder
        ├── channels/
        │   └── page.tsx          ← Phase 7 placeholder
        ├── catalogs/
        │   └── page.tsx          ← Phase 6 placeholder
        └── settings/
            └── page.tsx          ← Phase 7 placeholder
```

---

## 14. Environment Variables Reference

### Root `.env` (used by Python scripts)

| Variable | Description | Example |
|----------|-------------|---------|
| `TELEGRAM_API_ID` | From my.telegram.org/apps | `12345678` |
| `TELEGRAM_API_HASH` | From my.telegram.org/apps | `abc123def456...` |
| `TELEGRAM_SESSION_NAME` | Session file name (no extension) | `wholesale_session` |
| `TELEGRAM_BOT_TOKEN` | From @BotFather | `1234567890:ABCDEF...` |
| `TELEGRAM_NOTIFY_CHAT_ID` | Your personal Telegram chat ID | `987654321` |
| `CONVEX_URL` | Your Convex deployment URL | `https://xxx.convex.cloud` |
| `CONVEX_API_KEY` | Convex deploy key | `prod:xxx...` |
| `GEMINI_API_KEY` | From aistudio.google.com | `AIzaSy...` |
| `FACEBOOK_PAGE_ID` | Numeric page ID | `123456789012345` |
| `FACEBOOK_PAGE_TOKEN` | Long-lived page access token | `EAABx...` |
| `DEFAULT_MARGIN` | Default price markup in USD | `5` |
| `DEFAULT_MARGIN_TYPE` | fixed \| percentage \| same | `fixed` |
| `SCRIPTS_PATH` | Absolute path to scripts/ folder | `/home/user/wholesale-automator/scripts` |
| `DATA_PATH` | Absolute path to data/ folder | `/home/user/wholesale-automator/data` |

### Dashboard `.env.local`

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_CONVEX_URL` | Same as CONVEX_URL above |
| `N8N_PUBLISH_WEBHOOK` | Server-side publish webhook URL, e.g. `http://localhost:5678/webhook/publish-post` |
| `NEXT_PUBLIC_N8N_URL` | `http://localhost:5678` |
| `N8N_API_KEY` | N8N REST API key (from N8N Settings → API) |

In the shipped Phase 4 repo state, `next.config.mjs` will also expose `CONVEX_URL` as `NEXT_PUBLIC_CONVEX_URL` when the public variable is omitted locally.

### N8N Environment Variables (set in N8N Settings → Environments)

| Variable | Description |
|----------|-------------|
| `GEMINI_API_KEY` | Same as above |
| `CONVEX_URL` | Same as above |
| `CONVEX_API_KEY` | Same as above |
| `TELEGRAM_BOT_TOKEN` | Same as above |
| `FACEBOOK_PAGE_ID` | Same as above |
| `FACEBOOK_PAGE_TOKEN` | Same as above |
| `DEFAULT_MARGIN` | Default margin value |
| `DEFAULT_MARGIN_TYPE` | fixed \| percentage \| same |
| `SCRIPTS_PATH` | Same as above |
| `DATA_PATH` | Same as above |

---

## 15. Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| Telegram bans the userbot account | Medium | High | Use dedicated secondary account. Space polls to minimum 5-minute intervals. Never poll the same channel more than 4x/hour. |
| Source channel goes private or gets deleted | Medium | Medium | System fails gracefully — N8N catches the error, logs it, sends you a notification. Channel marked inactive in dashboard. |
| Gemini API rate limit hit (1500/day) | Low | Low | At 15-minute intervals across 3 channels, you use ~288 requests/day max. Far below the limit. Add error handler to use original caption if limit hit. |
| Facebook token expires | High (predictable) | Medium | Set a monthly calendar reminder on day 50 (10 days before 60-day expiry). Dashboard shows warning when < 10 days remain. |
| N8N crashes | Low | Medium | PM2 restarts it automatically. All flows resume. No data lost — Convex is the source of truth. |
| Machine goes offline | N/A | High | System only works when your machine is on. This is a known limitation of localhost hosting. Turn on auto-wake or schedule to avoid missing posts. |
| Convex free tier limits reached | Low | Medium | Free tier: 1GB storage, 1M rows. At 50 posts/day, you reach 1M rows in 55 years. Not a real risk. |
| Photo storage fills disk | Medium (long-term) | Low | Add a monthly cleanup job that deletes media older than 60 days. Files are already in Telegram — you don't need local copies indefinitely. |
| AI generates wrong language | Low | Low | Test your prompts carefully. Add explicit language instruction to every prompt. Review queue lets you catch and fix this before posting. |
| Duplicate posts in queue | Low | Low | Deduplication by `source_channel + source_message_id` is already implemented in Convex, with scraper-side precheck reducing unnecessary work before the authoritative insert. |

---

## 16. Quick Reference Cheatsheet

### Start Everything

```bash
pm2 start n8n             # Start N8N (or just: n8n start)
cd dashboard && npm run dev    # Start dashboard
```

### Key URLs

| Service | URL |
|---------|-----|
| N8N Automation | http://localhost:5678 |
| Dashboard | http://localhost:3000 |
| Convex Dashboard | https://dashboard.convex.dev |
| Gemini API Console | https://aistudio.google.com/app/apikey |
| Facebook Graph Explorer | https://developers.facebook.com/tools/explorer |

### Useful Commands

```bash
# Test scraper manually
python scripts/telethon_scraper.py --channel=@channel_name --since=1h

# Generate PDF manually
python scripts/generate_pdf.py --date=today --data='[...]'

# Post a test message manually
python scripts/telegram_post.py --channel=@my_channel --caption="Test" --photos='[]'

# Check N8N process status
pm2 status

# Restart N8N
pm2 restart n8n

# View N8N logs
pm2 logs n8n

# Re-authenticate Telegram (only if session expired)
python scripts/telethon_auth.py
```

### Post Status Reference

| Status | Meaning | Set By |
|--------|---------|--------|
| `scraped` | Photo downloaded, not yet processed by AI | telethon_scraper.py |
| `processing` | Gemini API call in progress | N8N Flow 1 |
| `pending_review` | Ready in your review queue | N8N Flow 1 (after AI done) |
| `approved` | You clicked Approve, posting in progress | Dashboard |
| `posted` | Live on Telegram and/or Facebook | N8N Flow 3 |
| `declined` | You rejected it | Dashboard |
| `failed` | Something went wrong during posting | N8N Flow 3 (error) |

### Category Reference

| Category | Caption Tone | Keywords |
|----------|-------------|---------|
| `casual` | Friendly, accessible | everyday, comfortable, sizes |
| `dress` | Elegant, aspirational | occasion, quality, cut |
| `home` | Cozy, family-friendly | soft, relaxed, home |

---

*Document last updated: 2026 — Wholesale Catalog Automator v1.0*
*All systems run on localhost. No cloud server costs. No coding required after setup.*
