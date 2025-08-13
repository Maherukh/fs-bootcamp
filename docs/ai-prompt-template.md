# High‑signal AI Debugging Prompt Template

Use this template when asking for help. Paste it into any chat, then attach code context if available (log files, diffs, or run the local prompt builder to append repo context).

## Title
Help me debug [Feature/Task] on Day X, Week Y

## Context
- App/stack: Next.js 14 + TypeScript, Tailwind, Prisma + Postgres, Auth.js, Playwright/Vitest
- Environment: OS/Node version/DB (local vs cloud)
- Goal: What should work when fixed (1–2 sentences)
- Constraints: Keep changes minimal; explain trade-offs; maintain a11y/perf targets

## Today’s Tasks (from plan)
1) Task title (tag) — Module
   - Steps:
     - Step …
   - Definition of Done:
     - DoD …
   - My hint/error notes:
     - Error or stack trace …
     - What I tried …

## Error/Logs
- Paste the exact error messages and relevant logs
- Repro steps: numbered list (exact commands, routes, inputs)

## Code Context
- Paste small focused snippets or link files (or run local script to attach repo context)
- Note any recent changes (commit hash / PR)

## What I’ve Ruled Out
- Attempts and results (brief)

## Ask
- Identify likely root cause(s) with evidence
- Provide minimal, correct code changes (show diffs or code blocks)
- Tests to add/update and manual validation steps
- Call out risks and safer alternatives if any

## Output Format
- Root cause hypotheses (ranked)
- Fix steps + code
- Tests and validation
- Risks/alternatives

Tips
- Be specific (file names, line numbers, exact errors)
- Share only the necessary code; trim large files
- If unsure, ask the AI to request missing info before guessing