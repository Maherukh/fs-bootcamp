#!/usr/bin/env node
/**
 * Enrich a generated plan by attaching detailed steps and a definition of done (DoD) to each task.
 * - Looks up tasks by exact title in task-library.json
 * - Falls back to tag-level templates if title not found
 * - Special handling for DSA/System Design tasks
 *
 * Usage:
 *   node scripts/enrich-plan.mjs --in study-plan-2025-08-14.json --library scripts/task-library.json --out study-plan-2025-08-14-detailed.json
 */

import { readFileSync, writeFileSync } from "node:fs";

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
  if (!args.in) throw new Error("Missing --in path to plan JSON");
  if (!args.library)
    throw new Error("Missing --library path to task library JSON");
  if (!args.out) throw new Error("Missing --out output path");
  return args;
}

// Strip // and /* */ comments from JSON while preserving content inside strings
function stripJsonComments(input) {
  let out = "";
  let inStr = false;
  let strChar = "";
  let escaped = false;
  let inLine = false;
  let inBlock = false;

  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    const n = input[i + 1];

    if (inLine) {
      if (c === "\n") {
        inLine = false;
        out += c;
      }
      continue;
    }
    if (inBlock) {
      if (c === "*" && n === "/") {
        inBlock = false;
        i++;
      }
      continue;
    }
    if (inStr) {
      out += c;
      if (!escaped && c === strChar) {
        inStr = false;
        strChar = "";
      }
      escaped = !escaped && c === "\\";
      if (escaped && c !== "\\") escaped = false;
      continue;
    }

    // Not in string/comment
    if (c === '"' || c === "'") {
      inStr = true;
      strChar = c;
      out += c;
      continue;
    }
    if (c === "/" && n === "/") {
      inLine = true;
      i++;
      continue;
    }
    if (c === "/" && n === "*") {
      inBlock = true;
      i++;
      continue;
    }

    out += c;
  }
  return out;
}

function loadLibrary(path) {
  const raw = readFileSync(path, "utf8");
  // Accept JSON with comments
  const clean = stripJsonComments(raw);
  const lib = JSON.parse(clean);
  const byTitle = new Map(lib.tasks.map((t) => [t.title, t]));
  const byTag = lib.byTag || {};
  return { byTitle, byTag };
}

function enrichTask(task, lib) {
  const t = { ...task };
  const titleHit = lib.byTitle.get(t.title);
  if (titleHit) {
    t.steps = titleHit.steps;
    t.definitionOfDone = titleHit.definitionOfDone;
    return t;
  }
  if (t.title.startsWith("DSA practice:")) {
    const tpl = lib.byTag["DSA"];
    t.steps = tpl?.steps || [
      "Solve 2 easy + 1 medium on topic",
      "Write notes on patterns",
      "Refactor one solution",
    ];
    t.definitionOfDone = tpl?.definitionOfDone || [
      "All solutions pass",
      "Notes updated",
      "One solution reviewed next day",
    ];
    return t;
  }
  if (t.title.startsWith("System design study:")) {
    const tpl = lib.byTag["Design"];
    t.steps = tpl?.steps || [
      "Read one reference",
      "Draw a simple diagram",
      "Write trade-offs and Qs",
    ];
    t.definitionOfDone = tpl?.definitionOfDone || [
      "Notes include diagram",
      "Interview Qs prepared",
      "5-min explanation rehearsed",
    ];
    return t;
  }
  const tagTpl = lib.byTag[t.tag];
  if (tagTpl) {
    t.steps = tagTpl.steps;
    t.definitionOfDone = tagTpl.definitionOfDone;
    return t;
  }
  t.steps = [
    "Define scope and expected output",
    "Implement and test locally",
    "Commit with a clear message",
  ];
  t.definitionOfDone = [
    "Feature works as specified",
    "Basic test added",
    "Committed and pushed",
  ];
  return t;
}

(function main() {
  const args = parseArgs();
  const plan = JSON.parse(readFileSync(args.in, "utf8"));
  const lib = loadLibrary(args.library);

  // Ensure hint fields persist if present
  const out = {
    meta: {
      ...plan.meta,
      enrichedAt: new Date().toISOString(),
      version: (plan.meta?.version ?? 1) + 0.1,
    },
    days: plan.days.map((day) => ({
      dateISO: day.dateISO,
      tasks: day.tasks.map((t) => {
        const enriched = enrichTask(t, lib);
        if (typeof t.hint === "string") enriched.hint = t.hint;
        return enriched;
      }),
    })),
  };

  writeFileSync(args.out, JSON.stringify(out, null, 2), "utf8");
  console.log(`Wrote ${args.out}`);
})();
