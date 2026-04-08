---
name: caption-prompt-tuning
description: Refine Gemini prompt behavior for short, sale-ready captions and reliable fallback handling.
user-invocable: true
---

# Caption Prompt Tuning

Use when the AI caption output or prompt contract needs work.

## Workflow

1. Read the caption section in `Plan.md` and `.cursor/PROJECT_CONTEXT.md`.
2. Lock the prompt inputs: original caption, original price, my price, category, and style prompt.
3. Keep output short, editable, and channel-ready.
4. Separate prompt style guidance from pricing calculation where possible.
5. Define fallback behavior for API failure and malformed responses.
