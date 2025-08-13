// Local storage keys
const STORAGE_KEY = "fs_dashboard_plan_v3";

// Estimate tasks per day based on hours (simple heuristic)
function estimateTasksPerDay(hours) {
  if (hours >= 5) return 6;
  if (hours >= 4) return 5;
  if (hours >= 3) return 4;
  if (hours >= 2) return 3;
  return 2;
}

// Generate a plan distributing tasks across days (6 study days/week, 1 rest day)
function generatePlan({ weeks, startDate, dailyHours }) {
  // Expect plan imported from generator for detailed steps/DoD.
  // This generator remains basic in case user doesn't import.
  const BASE_TOPICS = [
    {
      module: "Foundations",
      tasks: [
        { title: "HTML semantics, forms, inputs", tag: "HTML" },
        { title: "CSS layout (flex/grid), responsive", tag: "CSS" },
        { title: "JavaScript: types, functions, arrays", tag: "JS" },
        { title: "JavaScript: objects, modules, fetch, async", tag: "JS" },
        { title: "Git/GitHub: clone, branch, PR, issues", tag: "Git" },
        { title: "HTTP: methods, status codes, headers", tag: "HTTP" },
        { title: "Dev tools: VS Code, Node, pnpm", tag: "Tools" },
      ],
    },
    {
      module: "Next.js + UI",
      tasks: [
        { title: "Next.js App Router: pages/layouts/metadata", tag: "Next.js" },
        { title: "React basics: components, props, state", tag: "React" },
        { title: "Tailwind CSS setup and utility styling", tag: "Tailwind" },
        { title: "Forms: React Hook Form + Zod validation", tag: "Forms" },
        { title: "Accessibility: landmarks, aria, contrast", tag: "A11y" },
        { title: "SEO: titles, meta, sitemaps, OG tags", tag: "SEO" },
      ],
    },
  ];

  const tasks = [];
  BASE_TOPICS.forEach((topic) => {
    topic.tasks.forEach((t) => tasks.push({ ...t, module: topic.module }));
  });

  const tasksPerDay = estimateTasksPerDay(dailyHours);
  const start = new Date(startDate);
  if (Number.isNaN(start.getTime())) throw new Error("Invalid start date");

  const planDays = [];
  const totalDays = weeks * 7;
  for (let i = 0; i < totalDays; i++) {
    const dayOfBlock = (i + 1) % 7; // 1..6 study, 0 rest
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    if (dayOfBlock === 0) continue;
    planDays.push({ dateISO: date.toISOString().slice(0, 10), tasks: [] });
  }

  let ptr = 0;
  for (let i = 0; i < planDays.length && ptr < tasks.length; i++) {
    const dayTasks = [];
    for (let t = 0; t < tasksPerDay && ptr < tasks.length; t++) {
      dayTasks.push({ ...tasks[ptr], done: false, hint: "" });
      ptr++;
    }
    planDays[i].tasks = dayTasks;
  }

  return {
    meta: {
      weeks,
      dailyHours,
      generatedAt: new Date().toISOString(),
      version: 3,
    },
    days: planDays,
  };
}

function savePlan(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadPlan() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function formatDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function computeSummary(plan) {
  let total = 0,
    done = 0;
  for (const day of plan.days)
    for (const task of day.tasks) {
      total++;
      if (task.done) done++;
    }
  const percent = total ? Math.round((done / total) * 100) : 0;

  const todayISO = new Date().toISOString().slice(0, 10);
  const pastDays = plan.days.filter((d) => d.dateISO <= todayISO);
  let streak = 0;
  for (let i = pastDays.length - 1; i >= 0; i--) {
    const day = pastDays[i];
    const anyDone = day.tasks.some((t) => t.done);
    const isToday = day.dateISO === todayISO;
    if (day.dateISO > todayISO) continue;
    if (anyDone || isToday) streak++;
    else break;
  }
  return { total, done, percent, streak };
}

function escapeMD(s) {
  return String(s || "")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function buildPromptForDay(plan, dayIdx) {
  const day = plan.days[dayIdx];
  if (!day) return "No day found.";

  const weekNum = Math.floor(dayIdx / 6) + 1;
  const dayNum = (dayIdx % 6) + 1;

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
    if (t.hint && t.hint.trim()) {
      lines.push("  My hint/error notes:");
      t.hint.split(/\r?\n/).forEach((h) => lines.push(`  - ${h}`));
    }
  });

  lines.push("");
  lines.push(
    "If code context follows this prompt (from my local script), use it to reason precisely."
  );
  lines.push(
    "If information is missing, ask targeted questions. Prefer smallest-change fixes and explain why."
  );
  lines.push("");
  lines.push("Output format:");
  lines.push("- Root cause hypotheses (ranked, with evidence)");
  lines.push(
    "- Exact fixes (diffs or code blocks), tests to add/update, and validation steps"
  );
  lines.push("- Risks/alternatives if relevant");
  return lines.join("\n");
}

function render(plan) {
  const { total, done, percent, streak } = computeSummary(plan);
  document.getElementById("totalCount").textContent = total;
  document.getElementById("completedCount").textContent = done;
  document.getElementById("percentComplete").textContent = percent;
  document.getElementById("streakDays").textContent = streak;

  // Today section
  const todayISO = new Date().toISOString().slice(0, 10);
  const todayIdx = plan.days.findIndex((d) => d.dateISO === todayISO);
  const today = todayIdx >= 0 ? plan.days[todayIdx] : plan.days[0];

  const todayTasksEl = document.getElementById("todayTasks");
  todayTasksEl.innerHTML = "";
  (today?.tasks || []).forEach((task, idx) => {
    const li = document.createElement("li");
    li.className = "task";
    li.innerHTML = `
      <input type="checkbox" ${
        task.done ? "checked" : ""
      } data-scope="today" data-index="${idx}" />
      <div class="title">${task.title}</div>
      <div class="tag">${task.tag}</div>
      <div class="task-details">
        <details>
          <summary>Details (Steps & DoD, plus your Hint)</summary>
          ${
            Array.isArray(task.steps)
              ? `<div class="steps"><strong>Steps</strong><ul>${task.steps
                  .map((s) => `<li>${escapeMD(s)}</li>`)
                  .join("")}</ul></div>`
              : ""
          }
          ${
            Array.isArray(task.definitionOfDone)
              ? `<div class="dod"><strong>Definition of Done</strong><ul>${task.definitionOfDone
                  .map((s) => `<li>${escapeMD(s)}</li>`)
                  .join("")}</ul></div>`
              : ""
          }
          <div class="hint-label">Hint / error / problem notes (used in AI prompt)</div>
          <textarea class="hint" data-scope="today" data-index="${idx}" placeholder="Paste errors, stack traces, symptoms, what you tried...">${
      task.hint || ""
    }</textarea>
        </details>
      </div>
    `;
    todayTasksEl.appendChild(li);
  });

  // Plan grid
  const container = document.getElementById("planContainer");
  container.innerHTML = "";
  plan.days.forEach((day, dayIdx) => {
    const completed = day.tasks.filter((t) => t.done).length;
    const percentage = day.tasks.length
      ? Math.round((completed / day.tasks.length) * 100)
      : 0;

    const card = document.createElement("div");
    card.className = "day-card";
    card.innerHTML = `
      <div class="day-header">
        <div class="day-title">Day ${dayIdx + 1}</div>
        <div class="day-date">${formatDate(day.dateISO)}</div>
        <div class="day-actions">
          <button class="copyPromptDay" data-day="${dayIdx}">Copy AI Prompt</button>
        </div>
      </div>
      <div class="day-progress"><div style="width:${percentage}%"></div></div>
      <ul class="tasks" id="tasks-${dayIdx}"></ul>
    `;
    const ul = card.querySelector(`#tasks-${dayIdx}`);
    day.tasks.forEach((task, taskIdx) => {
      const li = document.createElement("li");
      li.className = "task";
      li.innerHTML = `
        <input type="checkbox" ${
          task.done ? "checked" : ""
        } data-scope="plan" data-day="${dayIdx}" data-index="${taskIdx}" />
        <div class="title">${task.title}</div>
        <div class="tag">${task.tag}</div>
        <div class="task-details">
          <details>
            <summary>Details (Steps & DoD, plus your Hint)</summary>
            ${
              Array.isArray(task.steps)
                ? `<div class="steps"><strong>Steps</strong><ul>${task.steps
                    .map((s) => `<li>${escapeMD(s)}</li>`)
                    .join("")}</ul></div>`
                : ""
            }
            ${
              Array.isArray(task.definitionOfDone)
                ? `<div class="dod"><strong>Definition of Done</strong><ul>${task.definitionOfDone
                    .map((s) => `<li>${escapeMD(s)}</li>`)
                    .join("")}</ul></div>`
                : ""
            }
            <div class="hint-label">Hint / error / problem notes (used in AI prompt)</div>
            <textarea class="hint" data-scope="plan" data-day="${dayIdx}" data-index="${taskIdx}" placeholder="Paste errors, stack traces, symptoms, what you tried...">${
        task.hint || ""
      }</textarea>
          </details>
        </div>
      `;
      ul.appendChild(li);
    });
    container.appendChild(card);
  });
}

function attachEvents(stateRef) {
  // Toggle checkboxes
  document.body.addEventListener("change", (e) => {
    if (e.target.matches('input[type="checkbox"][data-scope="today"]')) {
      const idx = Number(e.target.getAttribute("data-index"));
      const todayISO = new Date().toISOString().slice(0, 10);
      const dayIdx = stateRef.plan.days.findIndex(
        (d) => d.dateISO === todayISO
      );
      const day =
        dayIdx >= 0 ? stateRef.plan.days[dayIdx] : stateRef.plan.days[0];
      if (!day) return;
      day.tasks[idx].done = e.target.checked;
      savePlan(stateRef.plan);
      render(stateRef.plan);
    }
    if (e.target.matches('input[type="checkbox"][data-scope="plan"]')) {
      const dayIdx = Number(e.target.getAttribute("data-day"));
      const idx = Number(e.target.getAttribute("data-index"));
      stateRef.plan.days[dayIdx].tasks[idx].done = e.target.checked;
      savePlan(stateRef.plan);
      render(stateRef.plan);
    }
  });

  // Hint textarea
  document.body.addEventListener("input", (e) => {
    if (e.target.matches('textarea.hint[data-scope="today"]')) {
      const idx = Number(e.target.getAttribute("data-index"));
      const todayISO = new Date().toISOString().slice(0, 10);
      const dayIdx = stateRef.plan.days.findIndex(
        (d) => d.dateISO === todayISO
      );
      const day =
        dayIdx >= 0 ? stateRef.plan.days[dayIdx] : stateRef.plan.days[0];
      if (!day) return;
      day.tasks[idx].hint = e.target.value;
      savePlan(stateRef.plan);
    }
    if (e.target.matches('textarea.hint[data-scope="plan"]')) {
      const dayIdx = Number(e.target.getAttribute("data-day"));
      const idx = Number(e.target.getAttribute("data-index"));
      stateRef.plan.days[dayIdx].tasks[idx].hint = e.target.value;
      savePlan(stateRef.plan);
    }
  });

  // Generate plan
  document.getElementById("generatePlan").addEventListener("click", () => {
    const weeks = Number(document.getElementById("duration").value);
    const startDate = document.getElementById("startDate").value;
    const dailyHours = Number(document.getElementById("dailyHours").value);
    try {
      const plan = generatePlan({ weeks, startDate, dailyHours });
      stateRef.plan = plan;
      savePlan(stateRef.plan);
      render(stateRef.plan);
    } catch (err) {
      alert(err.message || "Failed to generate plan");
    }
  });

  // Save
  document.getElementById("savePlan").addEventListener("click", () => {
    savePlan(stateRef.plan);
    alert("Saved!");
  });

  // Reset
  document.getElementById("resetPlan").addEventListener("click", () => {
    if (confirm("This will clear your plan and progress. Continue?")) {
      localStorage.removeItem(STORAGE_KEY);
      stateRef.plan = { meta: {}, days: [] };
      render(stateRef.plan);
    }
  });

  // Export
  document.getElementById("exportPlan").addEventListener("click", () => {
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(stateRef.plan, null, 2));
    const a = document.createElement("a");
    a.href = dataStr;
    a.download = `study-plan-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  });

  // Import
  document
    .getElementById("importPlan")
    .addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const json = JSON.parse(text);
        if (!Array.isArray(json.days))
          throw new Error("Invalid plan format: missing days");
        // Ensure hints field exists
        json.days.forEach((d) =>
          d.tasks.forEach((t) => {
            if (typeof t.hint !== "string") t.hint = "";
          })
        );
        stateRef.plan = json;
        savePlan(stateRef.plan);
        render(stateRef.plan);
      } catch (err) {
        alert("Import failed: " + (err.message || "Unknown error"));
      } finally {
        e.target.value = "";
      }
    });

  // Copy AI prompt (Today)
  document.getElementById("copyTodayPrompt").addEventListener("click", () => {
    const todayISO = new Date().toISOString().slice(0, 10);
    const dayIdx = stateRef.plan.days.findIndex((d) => d.dateISO === todayISO);
    const idx = dayIdx >= 0 ? dayIdx : 0;
    const prompt = buildPromptForDay(stateRef.plan, idx);
    copyToClipboard(prompt);
    alert(
      "AI prompt for Today copied to clipboard. Paste it into your chat, then run the local script to append code context if needed."
    );
  });

  // Copy AI prompt (per day card)
  document.body.addEventListener("click", (e) => {
    const btn = e.target.closest(".copyPromptDay");
    if (!btn) return;
    const dayIdx = Number(btn.getAttribute("data-day"));
    const prompt = buildPromptForDay(stateRef.plan, dayIdx);
    copyToClipboard(prompt);
    alert(`AI prompt for Day ${dayIdx + 1} copied to clipboard.`);
  });

  // Timer
  setupTimer();
}

function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text);
  } else {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  }
}

// Pomodoro timer (25 min)
function setupTimer() {
  const display = document.getElementById("timerDisplay");
  const startBtn = document.getElementById("startTimer");
  const pauseBtn = document.getElementById("pauseTimer");
  const resetBtn = document.getElementById("resetTimer");

  let duration = 25 * 60;
  let remaining = duration;
  let timer = null;

  function renderTime() {
    const m = String(Math.floor(remaining / 60)).padStart(2, "0");
    const s = String(remaining % 60).padStart(2, "0");
    display.textContent = `${m}:${s}`;
  }

  function tick() {
    remaining--;
    renderTime();
    if (remaining <= 0) {
      clearInterval(timer);
      timer = null;
      alert("Time! Take a short break.");
      remaining = 5 * 60;
      renderTime();
    }
  }

  startBtn.onclick = () => {
    if (!timer) timer = setInterval(tick, 1000);
  };
  pauseBtn.onclick = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };
  resetBtn.onclick = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    remaining = duration;
    renderTime();
  };

  renderTime();
}

// Bootstrap
(function init() {
  const today = new Date();
  const startDateInput = document.getElementById("startDate");
  startDateInput.value = today.toISOString().slice(0, 10);

  const stateRef = { plan: loadPlan() || { meta: {}, days: [] } };
  // Ensure hints field exists
  stateRef.plan.days?.forEach((d) =>
    d.tasks?.forEach((t) => {
      if (typeof t.hint !== "string") t.hint = "";
    })
  );
  attachEvents(stateRef);
  render(stateRef.plan);
})();
