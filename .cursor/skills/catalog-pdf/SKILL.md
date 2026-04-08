---
name: catalog-pdf
description: Build or refine the daily PDF catalog generation pipeline and related catalog records.
user-invocable: true
---

# Catalog PDF

Use for `generate_pdf.py`, catalog records, and catalog browser support.

## Workflow

1. Read `Plan.md`, `.cursor/PROJECT_CONTEXT.md`, and `.cursor/rules/catalog-pdf.mdc`.
2. Confirm the post selection window and uncatalogued filter.
3. Keep the file output deterministic under `data/catalogs/`.
4. Verify Arabic-capable font handling.
5. Ensure posts are marked catalogued only after generation and send success.
