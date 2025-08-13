#!/usr/bin/env node
/**
 * Create GitHub milestones and daily issues from an enriched plan.
 * - Supports nested step checklists and DoD per task
 *
 * Usage:
 *   node scripts/create-issues-from-plan.mjs --repo owner/repo --plan study-plan-detailed.json
 */

import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

function parseArgs() {
  const args = Object.fromEntries(
    process.argv
      .slice(2)
      .map((a, i, arr) => {
        if (!a.startsWith("--")) return [];
        const key = a.slice(2);
        const val = arr[i + 1]?.startsWith("--") ? true : arr[i + 1];
        return [key, val];
      })
      .filter(Boolean)
  );
  if (!args.repo || !args.plan) {
    console.error(
      "Usage: node scripts/create-issues-from-plan.mjs --repo owner/repo --plan path/to/plan.json"
    );
    process.exit(1);
  }
  return args;
}

function sh(cmd) {
  return execSync(cmd, { stdio: "inherit", encoding: "utf8" });
}

function main() {
  const { repo, plan: planPath } = parseArgs();
  const plan = JSON.parse(readFileSync(planPath, "utf8"));

  const weeks = Number(plan.meta?.weeks || 0);
  if (!weeks) {
    console.error("Plan meta.weeks is missing or zero.");
    process.exit(1);
  }

  // week map (6 study days each)
  const weeksMap = new Map();
  plan.days.forEach((d, idx) => {
    const weekIdx = Math.floor(idx / 6);
    const weekNum = weekIdx + 1;
    if (!weeksMap.has(weekNum)) weeksMap.set(weekNum, []);
    weeksMap.get(weekNum).push(d);
  });

  console.log(`Creating ${weeks} milestones in ${repo}...`);
  for (let w = 1; w <= weeks; w++) {
    const days = weeksMap.get(w) || [];
    const lastDay = days[days.length - 1]?.dateISO;
    const title = `Week ${w}`;
    const description = `Study week ${w} of ${weeks}. Auto-generated from plan.`;
    try {
      sh(
        `gh api repos/${repo}/milestones -f title='${title}' -f description='${description}' ${
          lastDay ? `-f due_on='${lastDay}T23:59:59Z'` : ""
        }`
      );
    } catch {
      console.warn(`Milestone ${title} may already exist or failed to create.`);
    }
  }

  console.log("Creating daily issues...");
  const milestonesJson = execSync(`gh api repos/${repo}/milestones`, {
    encoding: "utf8",
  });
  const milestones = JSON.parse(milestonesJson);
  const milestoneByTitle = new Map(milestones.map((m) => [m.title, m.number]));

  plan.days.forEach((day, idx) => {
    const weekNum = Math.floor(idx / 6) + 1;
    const title = `Week ${weekNum} - Day ${(idx % 6) + 1} (${day.dateISO})`;

    const lines = [];
    lines.push(`Plan date: ${day.dateISO}`);
    lines.push("");
    lines.push(`Tasks:`);
    day.tasks.forEach((t) => {
      lines.push(`- [ ] ${t.title} (${t.tag})`);
      if (Array.isArray(t.steps) && t.steps.length) {
        t.steps.forEach((step) => lines.push(`  - [ ] ${step}`));
      }
      if (Array.isArray(t.definitionOfDone) && t.definitionOfDone.length) {
        lines.push(`  - Definition of done:`);
        t.definitionOfDone.forEach((d) => lines.push(`    - [ ] ${d}`));
      }
      if (t.module) {
        lines.push(`  - Module: ${t.module}`);
      }
      lines.push("");
    });
    lines.push("Notes:");
    lines.push("- ");

    const milestone = milestoneByTitle.get(`Week ${weekNum}`);
    const cmd = [
      `gh issue create`,
      `--repo ${repo}`,
      `--title "${title}"`,
      `--body "${lines.join("\\n")}"`,
      milestone ? `--milestone ${milestone}` : "",
      `--label "study-plan"`,
    ]
      .filter(Boolean)
      .join(" ");
    try {
      sh(cmd);
    } catch {
      console.warn(`Issue creation failed for ${title}`);
    }
  });

  console.log("Done.");
}

main();
