# Wholesale Catalog Automator Design System

## Purpose

- Define a consistent UI language for the operator dashboard in `Plan.md`.
- Keep future design work aligned across overview, review, posts, channels, catalogs, and settings.
- Favor speed, trust, legibility, and keyboard-driven review over decorative SaaS styling.

## Sources Of Truth

- `.TODO/Plan.md`
- `.cursor/PROJECT_CONTEXT.md`
- `.cursor/AGENTS.md`

## Product Context

- Single-user operator dashboard used many times per day.
- Image-heavy workflow with source photos, source captions, generated captions, prices, and status changes.
- UI language is English, while reviewed content may include Turkish and Arabic.
- The review queue is the highest-priority experience.

## Design Principles

1. Operator-first clarity: the next decision should always be obvious.
2. Dense but breathable: fit a lot of information without turning the app into a spreadsheet.
3. Source vs generated contrast: original content and editable content must feel distinct at a glance.
4. Commerce warmth: use warm neutrals and confident accents instead of cold generic admin styling.
5. Keyboard-first flow: approval work should be fast without relying on a mouse.

## Visual Direction

- Light-first control-desk aesthetic.
- Backgrounds should feel like warm paper and soft stone, not stark white.
- Panels should have clear borders, shallow depth, and stable spacing.
- Avoid purple, neon gradients, glassmorphism, or marketing-page theatrics.
- Use color primarily for state, emphasis, and category cues.

## Core Tokens

### Color Roles

- `--bg-app`: warm canvas
- `--bg-panel`: elevated panel background
- `--bg-muted`: subdued surfaces for source-side areas
- `--text-strong`: primary text
- `--text-muted`: metadata and helper text
- `--border-soft`: standard panel and input borders
- `--accent-primary`: primary interactive accent
- `--accent-pending`: pending review emphasis
- `--accent-success`: posted / healthy system state
- `--accent-danger`: failed / decline / destructive actions
- `--accent-info`: neutral information and charts

### Suggested Palette

- Canvas: `#F5F0E8`
- Panel: `#FCFAF6`
- Muted panel: `#EEE6D8`
- Strong text: `#1F2933`
- Muted text: `#667085`
- Border: `#D8CFBE`
- Primary: `#0F766E`
- Pending: `#C58B11`
- Success: `#2F855A`
- Danger: `#B5475B`
- Info: `#2563EB`

### Typography

- Primary UI font: `Manrope`
- Numeric / dense metadata fallback: `IBM Plex Sans`
- Arabic content preview font: `IBM Plex Sans Arabic` or `Noto Sans Arabic`
- Use tabular numerals for prices, counts, dates, and stats.
- Keep headings compact and functional, not editorial.

### Spacing And Shape

- Spacing scale: `4 / 8 / 12 / 16 / 20 / 24 / 32`
- Border radius: `12 / 16 / 20`
- Use shallow shadows and strong borders rather than heavy blur.
- Panels should feel stable and boxy enough for dense information.

## Components

### App Shell

- Left sidebar with clear route hierarchy and current-page emphasis.
- Top bar reserved for queue count, last sync, and quick system health.

### Stat Cards

- One strong number, one label, one micro-context line.
- Pending counts use the pending accent immediately.

### Status Pills And Badges

- Status must never rely on color alone.
- Pair color with label and, where useful, an icon.
- Operational health states may include a healthy-but-protected state for local services such as N8N when auth is enabled. That state should read as informative, not failed.

### Review Panels

- Desktop: two equal panels.
- Mobile or narrow widths: stacked layout with actions pinned near the editable panel.
- Source panel uses more muted styling.
- Generated panel uses stronger contrast and clearer action affordances.

### Photo Strip

- Preserve image aspect ratio.
- Keep gallery controls visually quiet.
- The selected image should be obvious without overpowering metadata.

### Forms And Editors

- Labels stay visible above inputs.
- Textareas prioritize legibility and edit speed.
- Show character counts and validation in muted utility styling.

### Data Table

- Favor sticky headers, stable row height, and compact filters.
- Thumbnail, status, price, and date columns should scan quickly.

### Charts

- Use restrained fills and thin gridlines.
- Do not overload dashboards with chart chrome.
- Category colors should remain consistent across charts and badges.

## Interaction Rules

- Motion should be functional and short: 160-220ms.
- Use transform and opacity for transitions.
- Reserve noticeable motion for queue advancement, modal entry, and success feedback.
- Keyboard shortcuts must be discoverable on the review page.
- Approval state must show a clear in-progress state and clear success or failure feedback.

## Page Notes

### Overview

- Emphasize system health, pending queue pressure, and recent activity.
- Keep charts secondary to operational status.

### Review

- This is the hero workflow.
- The approve action should always be the most visually confident action.
- Save and decline must remain obvious but secondary.

### Posts

- Optimize for filtering, status scanning, and re-queue workflows.

### Channels

- Flow cards should feel configurable and operational, not like marketing cards.
- Pricing examples should stand out as practical guidance.

### Catalogs

- Treat PDFs as generated operational assets.
- Preview and regenerate controls should be straightforward and low-friction.

### Settings

- Group settings by risk and frequency.
- Keep the danger zone visually separated and unmistakable.

## Accessibility

- Maintain visible focus rings on all interactive controls.
- Meet WCAG AA contrast in all normal text and status states.
- Do not communicate state by color alone.
- Keep touch targets usable even though the primary user is desktop-first.
- Respect reduced motion preferences.

## Implementation Note

- Future UI work should use CSS variables or shared Tailwind tokens derived from this document.
- The shipped Phase 4 shell now implements these tokens through shared dashboard primitives such as `Panel` and `StatusPill`; later phases should extend those primitives instead of recreating page-local panel or badge styles.
- If the real UI evolves beyond these choices, update this file and the related AI config in the same session.
