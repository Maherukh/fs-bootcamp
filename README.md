# FS Bootcamp Dashboard

A local, no-backend dashboard to plan and track your full-stack bootcamp. Open `index.html` directly in your browser.

Features
- Generate a 4, 8, 12, or 36-week plan
- Daily checklist with progress and streaks
- Pomodoro timer
- Export/Import plan JSON
- Auto-saves to LocalStorage
- Optional: Create GitHub milestones + daily issues from your plan using GitHub CLI

Quick start
1) Download or clone this repo.
2) Open `index.html` in your browser (no server required).
3) Choose 36 weeks, set start date, and set daily hours (1–2 for you).
4) Click Generate Plan. Your plan auto-saves.
5) Use Export to back up your plan JSON.

Creating GitHub milestones/issues from your plan (optional)
Requirements:
- Install GitHub CLI (gh) and authenticate: `gh auth login`
- Node 20+

Steps:
1) Export your plan as JSON (e.g., `study-plan.json`).
2) Run the script:
   ```bash
   node scripts/create-issues-from-plan.mjs --repo youruser/fs-bootcamp-dashboard --plan study-plan.json
   ```
   - This will:
     - Create 36 milestones (Week 1 … Week 36) with due dates based on your plan
     - Create one issue per study day with a checklist of tasks
     - Link issues to the appropriate milestone

Customization
- Edit `app.js` BASE_TOPICS and add/remove tasks.
- Re-generate your plan (it will overwrite the current plan; export first if you want a backup).

Stack recommendation (used across projects)
- Next.js 14 + TypeScript, Tailwind, React Hook Form + Zod, Prisma + Postgres (Neon/Supabase free tier), Auth.js, Playwright/Vitest, GitHub Actions, Azure (App Service + Blob) first, then AWS, then GCP.

License: MIT