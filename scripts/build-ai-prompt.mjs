#!/usr/bin/env node
/**
 * Build a ready-to-paste AI prompt for a given day and save it to a date-named Markdown file by default.
 *
 * Ways to select the day (priority order):
 *   --day N                Absolute study day (1..plan.days.length)
 *   --week W --weekday D   Week number and day-of-week (D in 1..6, study days only)
 *   --date YYYY-MM-DD      Match plan day by dateISO
 *   [default] today        If none provided, uses local "today" date; sensible fallback if no exact match.
 *
 * Output behavior:
 *   - If --out is provided, writes exactly there.
 *   - Else writes to: --outdir (default: ./prompts)/prompt-YYYY-MM-DD-wW-dD.md
 *   - Also writes/updates: --outdir/prompt-latest.md (unless --no-latest)
 *   - If target exists and not --overwrite, appends -1, -2, ... to filename.
 */

import {
  readFileSync,
  writeFileSync,
  statSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { join, extname, dirname } from "node:path";
import { execSync } from "node:child_process";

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
  if (!args.plan) throw new Error("Missing --plan path to plan JSON");
  return args;
}

function readPlan(planPath) {
  const plan = JSON.parse(readFileSync(planPath, "utf8"));
  if (!Array.isArray(plan.days))
    throw new Error("Invalid plan JSON: days missing");
  return plan;
}

function localISODate(d = new Date()) {
  const tzOffset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - tzOffset * 60000);
  return local.toISOString().slice(0, 10);
}

function resolveDayNumber(args, plan) {
  // 1) Absolute day
  if (args.day) {
    const n = Number(args.day);
    if (!Number.isFinite(n) || n < 1 || n > plan.days.length) {
      throw new Error(`--day must be between 1 and ${plan.days.length}`);
    }
    return n;
  }

  // 2) Week + weekday
  const week = args.week ? Number(args.week) : undefined;
  const weekday =
    args.weekday ?? args.dow ? Number(args.weekday ?? args.dow) : undefined;
  if (Number.isFinite(week) && Number.isFinite(weekday)) {
    if (week < 1) throw new Error("--week must be >= 1");
    if (weekday < 1 || weekday > 6)
      throw new Error("--weekday must be 1..6 (study days only)");
    const idx0 = (week - 1) * 6 + (weekday - 1);
    if (idx0 < 0 || idx0 >= plan.days.length)
      throw new Error("Resolved day is out of range for this plan");
    return idx0 + 1;
  }

  // 3) Date
  if (args.date) {
    const wanted = String(args.date).replace(/\//g, "-").slice(0, 10);
    const idx0 = plan.days.findIndex((d) => d.dateISO === wanted);
    if (idx0 === -1) throw new Error(`No plan day found with date ${wanted}`);
    return idx0 + 1;
  }

  // 4) Default: "today" (local), with sensible fallback
  const today = localISODate();
  let idx0 = plan.days.findIndex((d) => d.dateISO === today);
  if (idx0 === -1) {
    // latest past day
    idx0 = -1;
    for (let i = plan.days.length - 1; i >= 0; i--) {
      if (plan.days[i].dateISO < today) {
        idx0 = i;
        break;
      }
    }
    if (idx0 === -1) {
      // first future or last
      idx0 = plan.days.findIndex((d) => d.dateISO > today);
      if (idx0 === -1) idx0 = plan.days.length - 1;
      console.warn(
        `[info] No exact or past match for ${today}. Defaulting to first future day: ${
          plan.days[idx0].dateISO
        } (study day ${idx0 + 1}).`
      );
    } else {
      console.warn(
        `[info] No exact match for ${today}. Defaulting to last past day: ${
          plan.days[idx0].dateISO
        } (study day ${idx0 + 1}).`
      );
    }
  } else {
    console.warn(
      `[info] Defaulting to today's study day: ${
        plan.days[idx0].dateISO
      } (study day ${idx0 + 1}).`
    );
  }
  return idx0 + 1;
}

function buildPromptFromPlan(plan, dayIndexZero) {
  const day = plan.days[dayIndexZero];
  if (!day) throw new Error(`No day at index ${dayIndexZero}`);
  const weekNum = Math.floor(dayIndexZero / 6) + 1;
  const dayNum = (dayIndexZero % 6) + 1;

  const lines = [];
  lines.push(
    `# Help me debug Day ${dayNum} of Week ${weekNum} (${day.dateISO})`
  );
  lines.push("");
  lines.push("Context:");
  lines.push(
    `- Duration: ${plan.meta?.weeks ?? "?"} weeks; Daily hours: ${
      plan.meta?.dailyHours ?? "?"
    }`
  );
  lines.push(
    "- Stack: Next.js 14 + TypeScript, Tailwind, Prisma + Postgres, Auth.js, Playwright/Vitest, Azure first"
  );
  lines.push(
    "- Goal: Resolve the issues blocking today's tasks and outline exact steps to fix, with minimal, correct code."
  );
  lines.push("");

  lines.push("Today's tasks:");
  day.tasks.forEach((t, i) => {
    lines.push(
      `- ${i + 1}. ${t.title} (${t.tag})${
        t.module ? ` — Module: ${t.module}` : ""
      }`
    );
    if (Array.isArray(t.steps) && t.steps.length) {
      lines.push("  Steps:");
      t.steps.forEach((s) => lines.push(`  - ${s}`));
    }
    if (Array.isArray(t.definitionOfDone) && t.definitionOfDone.length) {
      lines.push("  Definition of Done:");
      t.definitionOfDone.forEach((d) => lines.push(`  - ${d}`));
    }
    if (t.hint && String(t.hint).trim()) {
      lines.push("  My hint/error notes:");
      String(t.hint)
        .split(/\r?\n/)
        .forEach((h) => lines.push(`  - ${h}`));
    }
  });

  return { lines, dateISO: day.dateISO, weekNum, dayNum };
}

function gitSafe(cmd, cwd) {
  try {
    return execSync(cmd, { cwd, stdio: ["ignore", "pipe", "pipe"] }).toString(
      "utf8"
    );
  } catch {
    return "";
  }
}

function collectCodeContext(repoPath, maxBytes) {
  const ctx = [];
  const branch = gitSafe("git rev-parse --abbrev-ref HEAD", repoPath).trim();
  const lastCommit = gitSafe(
    "git log -1 --pretty=format:%h %ad %s --date=iso",
    repoPath
  ).trim();
  if (branch) ctx.push(`Repo branch: ${branch}`);
  if (lastCommit) ctx.push(`Last commit: ${lastCommit}`);
  ctx.push("");

  let files = gitSafe(
    `git log --since="30 days ago" --name-only --pretty=format:`,
    repoPath
  )
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (files.length === 0) {
    files = gitSafe("git ls-files", repoPath)
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  const seen = new Set();
  const allow = new Set([
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".json",
    ".yaml",
    ".yml",
    ".prisma",
    ".md",
    ".env",
  ]);
  const importantNames = new Set([
    "package.json",
    "tsconfig.json",
    "next.config.js",
    "next.config.mjs",
    "pnpm-lock.yaml",
    "yarn.lock",
    "prisma/schema.prisma",
    ".env.example",
  ]);

  const filtered = [];
  for (const f of files) {
    if (seen.has(f)) continue;
    seen.add(f);
    const ext = extname(f);
    const isImportant =
      importantNames.has(f) ||
      f.startsWith("src/") ||
      f.startsWith("app/") ||
      f.startsWith("pages/") ||
      f.startsWith("prisma/");
    if (isImportant || allow.has(ext)) filtered.push(f);
    if (filtered.length > 200) break;
  }

  let budget = maxBytes;
  for (const fp of filtered) {
    try {
      const full = join(repoPath, fp);
      const st = statSync(full);
      if (!st.isFile()) continue;

      let content = readFileSyncSafe(full);
      if (content == null) continue;

      if (content.length > 8000) {
        const lines = content.split(/\r?\n/);
        const head = lines.slice(0, 200).join("\n");
        const tail = lines.slice(-50).join("\n");
        content = `${head}\n...\n// [truncated]\n...\n${tail}\n`;
      }

      const block = [
        "```",
        `// FILE: ${fp}`,
        content.trimEnd(),
        "```",
        "",
      ].join("\n");
      if (block.length > budget) break;
      ctx.push(block);
      budget -= block.length;
      if (budget <= 0) break;
    } catch {
      /* ignore */
    }
  }

  return ctx.join("\n");
}

function readFileSyncSafe(p) {
  try {
    return readFileSync(p, "utf8");
  } catch {
    return null;
  }
}

function ensureDir(path) {
  mkdirSync(path, { recursive: true });
}

function uniquePathIfExists(path, allowOverwrite) {
  if (allowOverwrite || !existsSync(path)) return path;
  const dir = dirname(path);
  const base = path.slice(dir.length + 1);
  const dot = base.lastIndexOf(".");
  const name = dot === -1 ? base : base.slice(0, dot);
  const ext = dot === -1 ? "" : base.slice(dot);
  let i = 1;
  let candidate = join(dir, `${name}-${i}${ext}`);
  while (existsSync(candidate)) {
    i++;
    candidate = join(dir, `${name}-${i}${ext}`);
  }
  return candidate;
}

(function main() {
  const args = parseArgs();
  const plan = readPlan(args.plan);
  const day = resolveDayNumber(args, plan);
  const idx0 = day - 1;

  const { lines, dateISO, weekNum, dayNum } = buildPromptFromPlan(plan, idx0);

  if (args.error) {
    lines.push("");
    lines.push("Additional error context:");
    lines.push(args.error);
  }

  if (
    args.repo &&
    String(args.repo).trim() &&
    String(args.repo).toLowerCase() !== "false"
  ) {
    lines.push("");
    lines.push("---");
    lines.push("Code context (trimmed):");
    lines.push(
      collectCodeContext(
        args.repo,
        args["max-bytes"] ? Number(args["max-bytes"]) : 100000
      )
    );
    lines.push("");
    lines.push(
      "Please use the code context above with today's tasks/hints to identify root causes and correct fixes."
    );
  } else {
    lines.push("");
    lines.push(
      "(No repo path provided, so no code context attached. If needed, re-run with --repo <path>.)"
    );
  }

  const outText = lines.join("\n");

  if (args.out) {
    // Write exactly where requested
    ensureDir(dirname(args.out));
    writeFileSync(args.out, outText, "utf8");
    console.log(
      `Wrote ${args.out} (resolved to study day ${day} = ${dateISO}, Week ${weekNum}, Day ${dayNum})`
    );
  } else {
    // Default: prompts/prompt-YYYY-MM-DD-wW-dD.md and prompts/prompt-latest.md
    const outDir = args.outdir ? String(args.outdir) : "prompts";
    ensureDir(outDir);
    const baseName = `prompt-${dateISO}-w${weekNum}-d${dayNum}.md`;
    const datedPath = join(outDir, baseName);
    const targetPath = uniquePathIfExists(datedPath, !!args.overwrite);
    writeFileSync(targetPath, outText, "utf8");

    if (!args["no-latest"]) {
      const latestPath = join(outDir, "prompt-latest.md");
      writeFileSync(latestPath, outText, "utf8");
    }

    const msg = [`Wrote ${targetPath}`];
    if (targetPath !== datedPath)
      msg.push(`(existing file found, created unique name)`);
    if (!args["no-latest"])
      msg.push(`and updated ${join(outDir, "prompt-latest.md")}`);
    msg.push(
      `Resolved to study day ${day} = ${dateISO}, Week ${weekNum}, Day ${dayNum}`
    );
    console.log(msg.join(" — "));
  }
})();
