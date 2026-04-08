

0. If the task touches Convex, first read `dashboard/AGENTS.md` and `dashboard/convex/_generated/ai/guidelines.md`. Treat them as implementation rules, not optional reference material.

1. Create a full implementation plan for "{PHASE_OR_TASK}" using @.cursor/Agents/Planner.md. Base it on `.TODO/Plan.md`, `.cursor/PROJECT_CONTEXT.md`, `.cursor/DESIGN_SYSTEM.md` when UI is involved, and the current repo state. Make the plan decision-complete and phase-aware.

2. Rewrite and tighten the plan using @.cursor/Agents/orchestrator.md. Pull in the relevant specialists for the scope:
   - @.cursor/Agents/ScraperOps.md for Telegram auth, scraping, posting scripts
   - @.cursor/Agents/FlowOps.md for N8N flows and webhooks
   - @.cursor/Agents/ConvexOps.md for schema, queries, mutations, indexes
   - @.cursor/Agents/DashboardOps.md for Next.js dashboard pages
   - @.cursor/Agents/Pixel.md for design system, layout, tokens, polish
   - @.cursor/Agents/CaptionOps.md for Gemini prompts and caption quality
   - @.cursor/Agents/CatalogOps.md for PDF catalog generation
   - @.cursor/Agents/LocalOps.md for env, paths, localhost setup, PM2
   Remove duplication, fill gaps, and make sure the plan matches the app.

3. Execute the updated plan using @.cursor/Agents/orchestrator.md and the relevant specialists above. Ensure you add structured logging for critical paths, including Python scripts, N8N boundaries, Convex mutations, and dashboard actions where relevant. Add tests for implemented logic and run the appropriate checks for everything touched.

4. Have all the plan implementations for this plan? been fully implemented? If not, implement them completely. After finishing, give me a checklist to test everything in the actual app, including Safari on the iPhone Simulator for dashboard flows and desktop/local checks for automation flows that cannot run inside the simulator.

5. Now review all your code using @.cursor/Agents/orchestrator.md and include the relevant specialists for the subsystems touched in this phase or task.

6. Fix any issues found in the report, then re-run the needed checks to confirm the fixes.

7. Please provide a comprehensive checklist for testing the actual app for "{PHASE_OR_TASK}". The checklist should cover all your work and coding and editing throughout this session, including any uncommitted files. Include:
   - dashboard testing in Safari on the iPhone Simulator
   - desktop-browser testing for operator workflows
   - local testing for scripts, N8N, Convex, Telegram, Gemini, and PDF generation where applicable

8. Now do a system-evolution pass using @.cursor/Agents/orchestrator.md. Identify any drift from `.TODO/Plan.md`, missing follow-up tasks, tech debt, design-system drift, logging gaps, test gaps, or documentation gaps related to "{PHASE_OR_TASK}".

9. Add everything into one final report and make sure there is no duplication. Group it clearly by implementation status, findings, fixes, remaining risks, and test checklist.

10. Document everything using @.cursor/Agents/DocsKeeper.md. Update all relevant docs and shared context, including `.TODO/Plan.md` alignment notes, `.cursor/PROJECT_CONTEXT.md`, `.cursor/DESIGN_SYSTEM.md` if UI changed, `.cursor/AGENTS.md` if routing changed, and any setup, interface, or testing notes introduced during this work.

11. If the task changes Convex setup, schema, or agent guidance, refresh the managed Convex AI files with `npx convex ai-files install` or `npx convex ai-files update`, then re-check `dashboard/AGENTS.md`, `dashboard/CLAUDE.md`, and `dashboard/convex/_generated/ai/guidelines.md`.
