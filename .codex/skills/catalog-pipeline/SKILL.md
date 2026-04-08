---
name: catalog-pipeline
description: Implement or refine the daily catalog PDF pipeline and related browsing behavior.
---

# Catalog Pipeline

Use for `generate_pdf.py`, catalog records, and the catalog browser.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/AGENTS.md`.
2. Keep file output stable under `data/catalogs/`.
3. Preserve Arabic-capable rendering and category counts.
4. Mark posts as catalogued only after successful generation and send steps.
