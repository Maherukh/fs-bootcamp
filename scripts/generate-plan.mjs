#!/usr/bin/env node
/**
 * Generate a study plan JSON compatible with the Progress Dashboard.
 * - 6 study days/week (Day 7 is rest and omitted)
 * - Exactly 2 tasks/day:
 *    - Days 1–5: 10 tasks drawn from the week's theme (Mon–Fri)
 *    - Day 6: 2 tasks (DSA + System Design)
 *
 * Usage:
 *   node scripts/generate-plan.mjs --start 2025-08-14 --weeks 36 --tasks-per-day 2 --out study-plan-2025-08-14.json
 */

import { writeFileSync } from "node:fs";

function parseArgs() {
  const args = {};
  for (let i = 2; i < process.argv.length; i++) {
    const a = process.argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const val =
        process.argv[i + 1] && !process.argv[i + 1].startsWith("--")
          ? process.argv[++i]
          : true;
      args[key] = val;
    }
  }
  if (!args.start) throw new Error("Missing --start (YYYY-MM-DD)");
  if (!args.weeks) throw new Error("Missing --weeks (e.g., 36)");
  args.weeks = Number(args.weeks);
  args.tasksPerDay = Number(args["tasks-per-day"] ?? 2);
  if (args.tasksPerDay !== 2) {
    console.warn(
      "This generator is designed for exactly 2 tasks/day; overriding to 2."
    );
    args.tasksPerDay = 2;
  }
  return args;
}

function toISO(d) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
function addDays(iso, n) {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
function buildStudyDates(startISO, weeks) {
  const totalCalendarDays = weeks * 7;
  const dates = [];
  for (let i = 0; i < totalCalendarDays; i++) {
    const dayNumberInBlock = (i + 1) % 7; // 1..6 study; 0 rest
    const date = addDays(startISO, i);
    if (dayNumberInBlock !== 0) dates.push(date);
  }
  return dates; // weeks * 6
}

const PHASES = [
  {
    startWeek: 1,
    endWeek: 4,
    name: "Foundations + Next.js + TS",
    pool: [
      { title: "TS: types/interfaces/narrowing exercises", tag: "TS" },
      { title: "Next.js App Router: layouts/metadata", tag: "Next.js" },
      { title: "React: components, props, state", tag: "React" },
      { title: "Tailwind: setup + utility-first patterns", tag: "Tailwind" },
      { title: "Git workflow: branch/PR/README", tag: "Git" },
      { title: "HTTP basics: methods/status/headers", tag: "HTTP" },
      { title: "Accessibility pass: landmarks/aria/contrast", tag: "A11y" },
      { title: "SEO: titles/meta/sitemap/OG", tag: "SEO" },
      { title: "Env & scripts: pnpm, lint, format", tag: "Tools" },
      { title: "React forms: RHF + Zod basics", tag: "Forms" },
      { title: "Render model: server vs client components", tag: "Next.js" },
      { title: "State management patterns (lift/context)", tag: "React" },
    ],
  },
  {
    startWeek: 5,
    endWeek: 8,
    name: "CRUD + DB + Auth + Testing",
    pool: [
      { title: "Postgres: tables/keys/indexes overview", tag: "Postgres" },
      { title: "Prisma: schema + migrations + CRUD", tag: "Prisma" },
      { title: "API: Next Route Handlers + Zod", tag: "API" },
      { title: "Auth.js: sessions/OAuth; RBAC basics", tag: "Auth" },
      { title: "Server-side pagination/filtering/sorting", tag: "API" },
      { title: "File uploads: presigned URLs (Azure Blob)", tag: "Files" },
      { title: "Testing: Vitest/Jest unit tests", tag: "Testing" },
      { title: "Component tests: React Testing Library", tag: "Testing" },
      { title: "E2E: Playwright smoke flow", tag: "Testing" },
      { title: "Error handling: retries/timeouts", tag: "API" },
      { title: "Data validation: Zod schemas", tag: "Validation" },
      { title: "Seed script + fixtures", tag: "DB" },
    ],
  },
  {
    startWeek: 9,
    endWeek: 12,
    name: "Files + CI/CD + Performance",
    pool: [
      { title: "CI: GitHub Actions build/test", tag: "CI/CD" },
      { title: "Docs: README env/setup/scripts", tag: "Docs" },
      { title: "Performance: Lighthouse/CWV profiling", tag: "Perf" },
      { title: "Bundle analysis + code splitting", tag: "Perf" },
      { title: "Accessibility deep dive (forms/keyboard)", tag: "A11y" },
      { title: "Caching: headers, CDN basics", tag: "Perf" },
      { title: "Upload UX: progress/cancel/resume", tag: "Files" },
      { title: "Error monitoring: Sentry setup", tag: "Ops" },
      { title: "Logging strategy (structured logs)", tag: "Ops" },
      { title: "Security pass: input sanitization", tag: "Security" },
      { title: "Rate limiting middleware", tag: "Security" },
      { title: "SEO: performance + structured data", tag: "SEO" },
    ],
  },
  {
    startWeek: 13,
    endWeek: 16,
    name: "Realtime + Observability + Security",
    pool: [
      { title: "Realtime: Supabase Realtime/WebSocket", tag: "Realtime" },
      { title: "Presence/typing/unread counts", tag: "Realtime" },
      { title: "Metrics: counters/histograms", tag: "Ops" },
      { title: "Tracing: request spans", tag: "Ops" },
      { title: "Auth hardening: session rotation", tag: "Security" },
      { title: "OWASP Top 10 review", tag: "Security" },
      { title: "Audit log modeling", tag: "Design" },
      { title: "Activity feed design", tag: "Design" },
      { title: "Backpressure + throttling", tag: "Reliability" },
      { title: "Web socket reconnection strategies", tag: "Reliability" },
      { title: "Message ordering + idempotency", tag: "API" },
      { title: "Stress testing basics", tag: "Testing" },
    ],
  },
  {
    startWeek: 17,
    endWeek: 20,
    name: "Kanban + Background Jobs",
    pool: [
      { title: "Drag-and-drop with accessibility", tag: "UI" },
      { title: "Kanban model: columns/cards", tag: "Design" },
      { title: "Audit log + activity feed", tag: "Design" },
      { title: "Background jobs: Azure Queue/Scheduler", tag: "Ops" },
      { title: "Cron-like workflows", tag: "Ops" },
      { title: "Multitenancy basics", tag: "DB" },
      { title: "Feature flags + experiments", tag: "Quality" },
      { title: "Optimistic UI + conflict resolution", tag: "UI" },
      { title: "File attachments + virus scan stub", tag: "Files" },
      { title: "Error recovery playbook", tag: "Ops" },
      { title: "DB indexing review", tag: "DB" },
      { title: "Security headers (CSP, CORP)", tag: "Security" },
    ],
  },
  {
    startWeek: 21,
    endWeek: 24,
    name: "Payments + Advanced Testing + Docker",
    pool: [
      { title: "Stripe test checkout", tag: "Payments" },
      { title: "Webhook handling + signature verify", tag: "API" },
      { title: "Advanced tests: mocks/fixtures/coverage", tag: "Testing" },
      { title: "E2E flows: auth/cart/checkout", tag: "Testing" },
      { title: "Accessibility deep checks", tag: "A11y" },
      { title: "Dockerfile for Next.js", tag: "Docker" },
      { title: "Docker compose for DB + app", tag: "Docker" },
      { title: "Performance budgets + alerts", tag: "Perf" },
      { title: "PWA basics (optional)", tag: "Perf" },
      { title: "Security review (pay flows)", tag: "Security" },
      { title: "Queue for async webhook work", tag: "Ops" },
      { title: "Fraud/rate limiting around payments", tag: "Security" },
    ],
  },
  {
    startWeek: 25,
    endWeek: 28,
    name: "AWS + IaC",
    pool: [
      { title: "AWS IAM basics; least privilege", tag: "AWS" },
      { title: "S3 + CloudFront concepts", tag: "AWS" },
      { title: "RDS Postgres basics", tag: "AWS" },
      { title: "Lambda + API Gateway or ECS Fargate", tag: "AWS" },
      { title: "Terraform or SST: stacks/modules", tag: "IaC" },
      { title: "Secrets management", tag: "Security" },
      { title: "CloudWatch logs/metrics/alarms", tag: "Ops" },
      { title: "Blue/green or canary deploys", tag: "Reliability" },
      { title: "Health checks and autoscaling", tag: "Reliability" },
      { title: "Disaster recovery basics", tag: "Reliability" },
      { title: "WAF/bot protection", tag: "Security" },
      { title: "Cost monitoring (FinOps basics)", tag: "Ops" },
    ],
  },
  {
    startWeek: 29,
    endWeek: 32,
    name: "GCP + Performance & Reliability",
    pool: [
      { title: "GCP basics: Cloud Run + GCS", tag: "GCP" },
      { title: "Load testing + flamegraphs", tag: "Perf" },
      { title: "Caching tiers review", tag: "Perf" },
      { title: "SLOs/SLIs; error budgets", tag: "Reliability" },
      { title: "Chaos basics/failure injection", tag: "Reliability" },
      { title: "Circuit breakers + timeouts + retries", tag: "Reliability" },
      { title: "Search: indexing + ranking basics", tag: "Design" },
      { title: "Anti-patterns: hotspots/thundering herd", tag: "Reliability" },
      { title: "Queue depth and backpressure", tag: "Ops" },
      { title: "Cold starts optimization (serverless)", tag: "Perf" },
      { title: "CDN and edge compute patterns", tag: "Perf" },
      { title: "Telemetry sampling strategies", tag: "Ops" },
    ],
  },
  {
    startWeek: 33,
    endWeek: 36,
    name: "Capstone + Interview Polish",
    pool: [
      { title: "Capstone: auth/RBAC hardening", tag: "Capstone" },
      { title: "Capstone: file uploads + CDN", tag: "Capstone" },
      { title: "Capstone: caching + rate limits", tag: "Capstone" },
      { title: "Capstone: background jobs + queues", tag: "Capstone" },
      { title: "Capstone: observability end-to-end", tag: "Capstone" },
      { title: "Capstone: feature flags + migrations", tag: "Capstone" },
      { title: "Portfolio polish + Lighthouse targets", tag: "Portfolio" },
      { title: "Resume + projects readme cleanup", tag: "Portfolio" },
      { title: "Mock interviews (behavioral + tech)", tag: "Interview" },
      { title: "System design capstone notes", tag: "Design" },
      { title: "DSA review set", tag: "DSA" },
      { title: "Final deployment checklist", tag: "Deploy" },
    ],
  },
];

function getPhaseForWeek(weekNum) {
  return (
    PHASES.find((p) => weekNum >= p.startWeek && weekNum <= p.endWeek) ||
    PHASES[PHASES.length - 1]
  );
}

function buildTenTasksForMonToFri(weekNum) {
  const phase = getPhaseForWeek(weekNum);
  const pool = phase.pool;
  const startIdx = ((weekNum - phase.startWeek) * 7) % pool.length;
  const tasks = [];
  for (let i = 0; i < 10; i++) {
    const idx = (startIdx + i) % pool.length;
    tasks.push(pool[idx]);
  }
  return { phaseName: phase.name, tasks };
}

const DSA_TOPICS = [
  "Arrays/Strings basics",
  "Hash Maps/Sets",
  "Two Pointers",
  "Sliding Window",
  "Stacks/Queues",
  "Linked Lists",
  "Binary Trees basics",
  "BST operations",
  "Graphs BFS/DFS",
  "Topological Sort",
  "Heaps/Priority Queue",
  "Intervals",
  "Binary Search patterns",
  "Recursion basics",
  "Backtracking basics",
  "Bit Manipulation",
  "Greedy patterns",
  "Union-Find (Disjoint Set)",
  "Shortest Path (Dijkstra)",
  "Trie basics",
  "Dynamic Programming I (0/1 knapsack)",
  "Dynamic Programming II (unbounded)",
  "DP: LIS/LCS",
  "DP on grids",
  "Tree DP",
  "Graph DP",
  "Advanced backtracking",
  "Meet-in-the-middle",
  "Math/combinatorics",
  "Probability basics",
  "String algorithms (KMP/Trie)",
  "Suffix Array/Tree (intro)",
  "Geometry basics",
  "Randomized algos (reservoir)",
  "Caching/LRU LFU practice",
  "Review mixed set",
  "Mock coding interview",
];

const SD_TOPICS = [
  "HTTP basics; caching headers; CDN",
  "Load balancing (L4/L7)",
  "Databases 101 (SQL/NoSQL)",
  "Replication and consistency models",
  "Sharding/partitioning",
  "Queues and pub/sub",
  "Idempotency and deduplication",
  "Rate limiting strategies",
  "API Gateway patterns",
  "Microservices vs monolith",
  "Service discovery",
  "CAP theorem implications",
  "Read/write scaling",
  "Search indexing basics",
  "Payments flows end-to-end",
  "File storage + CDN + presigned URLs",
  "Background jobs + cron",
  "Monitoring: logs/metrics/tracing",
  "SLIs/SLOs/Error budgets",
  "Circuit breakers/retries/timeouts",
  "Caching tiers (client/CDN/server)",
  "Event sourcing + CQRS (intro)",
  "Distributed transactions (Sagas)",
  "Schema migrations",
  "Feature flags + canaries + blue/green",
  "Disaster recovery + RPO/RTO",
  "Security: authN/authZ/JWT",
  "Security: OWASP + headers + secrets",
  "Observability deep dive",
  "Cost awareness (FinOps)",
  "Cloud networking basics (VPC/VNet)",
  "Edge/CDN/compute at edge",
  "WebSockets/realtime at scale",
  "Storage choices (S3/GCS/Blob)",
  "Geo-replication/latency",
  "Mock system design interview",
];

function dsaTask(weekNum) {
  const topic = DSA_TOPICS[(weekNum - 1) % DSA_TOPICS.length];
  return { title: `DSA practice: ${topic}`, tag: "DSA" };
}
function sdTask(weekNum) {
  const topic = SD_TOPICS[(weekNum - 1) % SD_TOPICS.length];
  return { title: `System design study: ${topic}`, tag: "Design" };
}

function generatePlan({ startISO, weeks, tasksPerDay, dailyHours = 2 }) {
  const studyDates = buildStudyDates(startISO, weeks);
  const days = [];
  for (let w = 1; w <= weeks; w++) {
    const monToFri = buildTenTasksForMonToFri(w);
    const baseIdx = (w - 1) * 6;
    for (let d = 0; d < 5; d++) {
      const idx = baseIdx + d;
      const dateISO = studyDates[idx];
      const t1 = monToFri.tasks[d * 2];
      const t2 = monToFri.tasks[d * 2 + 1];
      days.push({
        dateISO,
        tasks: [
          { ...t1, module: monToFri.phaseName, done: false },
          { ...t2, module: monToFri.phaseName, done: false },
        ],
      });
    }
    const day6ISO = studyDates[baseIdx + 5];
    days.push({
      dateISO: day6ISO,
      tasks: [dsaTask(w), sdTask(w)].map((t) => ({
        ...t,
        module: "Interview Prep",
        done: false,
      })),
    });
  }
  return {
    meta: {
      weeks,
      dailyHours,
      generatedAt: new Date().toISOString(),
      version: 3,
    },
    days,
  };
}

(function main() {
  const args = parseArgs();
  const normalized = args.start.replace(/\//g, "-");
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime()))
    throw new Error(`Invalid --start date: ${args.start}`);
  const startISO = toISO(d);
  const plan = generatePlan({
    startISO,
    weeks: args.weeks,
    tasksPerDay: args.tasksPerDay,
    dailyHours: 2,
  });
  const json = JSON.stringify(plan, null, 2);
  if (args.out) {
    writeFileSync(args.out, json, "utf8");
    console.log(`Wrote ${args.out}`);
  } else {
    console.log(json);
  }
})();
