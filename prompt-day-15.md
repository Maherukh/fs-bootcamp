# Help me debug Day 3 of Week 3 (2025-08-30)

Context:
- Duration: 36 weeks; Daily hours: 2
- Stack: Next.js 14 + TypeScript, Tailwind, Prisma + Postgres, Auth.js, Playwright/Vitest, Azure first
- Goal: Resolve the issues blocking today's tasks and outline exact steps to fix, with minimal, correct code.

Today's tasks:
- 1. Accessibility pass: landmarks/aria/contrast (A11y) — Module: Foundations + Next.js + TS
  Steps:
  - Add semantic landmarks: header/main/nav/footer
  - Ensure all interactive elements have accessible names
  - Run Lighthouse + axe; fix contrast and label issues
  Definition of Done:
  - No critical axe violations
  - Lighthouse a11y ≥ 95
  - Keyboard navigation workable end-to-end
- 2. SEO: titles/meta/sitemap/OG (SEO) — Module: Foundations + Next.js + TS
  Steps:
  - Ensure per-page titles/descriptions via Next metadata
  - Add open graph and twitter meta tags
  - Add robots.txt and sitemap generation
  Definition of Done:
  - Meta tags visible in page source
  - OG image shows in a preview checker
  - sitemap and robots served in dev

Additional error context:
Describe the error...

---
Code context (trimmed):


Please use the code context above with today's tasks/hints to identify root causes and correct fixes.