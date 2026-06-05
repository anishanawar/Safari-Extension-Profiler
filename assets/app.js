const state = {
  sessions: [],
  thresholds: {
    injectionMs: 50,
    memoryMb: 15,
    mutationCount: 500,
    apiCalls: 120,
  },
};

const sampleSessions = [
  { url: "https://store.example.com/", injectionMs: 24, memoryMb: 4.2, mutationCount: 86, apiCalls: 18, durationSec: 40, capturedAt: "2026-06-04T09:15:00.000Z" },
  { url: "https://news.example.com/article", injectionMs: 61, memoryMb: 11.7, mutationCount: 340, apiCalls: 76, durationSec: 55, capturedAt: "2026-06-04T09:24:00.000Z" },
  { url: "https://app.example.com/dashboard", injectionMs: 88, memoryMb: 18.9, mutationCount: 720, apiCalls: 168, durationSec: 80, capturedAt: "2026-06-04T09:38:00.000Z" },
  { url: "https://docs.example.com/editor", injectionMs: 43, memoryMb: 9.8, mutationCount: 292, apiCalls: 49, durationSec: 65, capturedAt: "2026-06-04T09:52:00.000Z" },
];

const snippet = `import { SafariExtensionProfiler } from "./profiler.js";

const profiler = new SafariExtensionProfiler({
  extensionName: "Your Safari Extension",
  sampleMemory: true,
});

profiler.start();

// Wrap extension API calls that can affect page responsiveness.
await profiler.trackApiCall("browser.runtime.sendMessage", () =>
  browser.runtime.sendMessage({ type: "hydrate" })
);

// Export this object into your logs, devtools, or extension page.
console.table(profiler.stop());`;

const $ = (selector) => document.querySelector(selector);

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + Number(value || 0), 0) / values.length;
}

function apiCallsPerMinute(session) {
  return (Number(session.apiCalls || 0) / Math.max(Number(session.durationSec || 1), 1)) * 60;
}

function issueCount(session) {
  const apiThresholdPerMinute = state.thresholds.apiCalls;
  return [
    session.injectionMs > state.thresholds.injectionMs,
    session.memoryMb > state.thresholds.memoryMb,
    session.mutationCount > state.thresholds.mutationCount,
    apiCallsPerMinute(session) > apiThresholdPerMinute,
  ].filter(Boolean).length;
}

function sessionStatus(session) {
  const count = issueCount(session);
  if (count >= 3) return { label: "Critical", tone: "danger" };
  if (count >= 1) return { label: "Watch", tone: "warn" };
  return { label: "Good", tone: "good" };
}

function healthScore() {
  if (!state.sessions.length) return 0;
  const penalties = state.sessions.map((session) => {
    const injectionPenalty = Math.min(session.injectionMs / state.thresholds.injectionMs, 2) * 13;
    const memoryPenalty = Math.min(session.memoryMb / state.thresholds.memoryMb, 2) * 12;
    const mutationPenalty = Math.min(session.mutationCount / state.thresholds.mutationCount, 2) * 10;
    const apiPenalty = Math.min(apiCallsPerMinute(session) / state.thresholds.apiCalls, 2) * 10;
    return injectionPenalty + memoryPenalty + mutationPenalty + apiPenalty;
  });
  return Math.max(0, Math.round(100 - average(penalties)));
}

function formatNumber(value, digits = 0) {
  return Number(value || 0).toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  });
}

function updateThresholds() {
  state.thresholds = {
    injectionMs: Number($("#thresholdInjection").value || 50),
    memoryMb: Number($("#thresholdMemory").value || 15),
    mutationCount: Number($("#thresholdMutations").value || 500),
    apiCalls: Number($("#thresholdApi").value || 120),
  };
}

function updateMetrics() {
  const sessions = state.sessions;
  const score = healthScore();
  const avgInjection = average(sessions.map((item) => item.injectionMs));
  const avgMemory = average(sessions.map((item) => item.memoryMb));
  const avgApiRate = average(sessions.map(apiCallsPerMinute));

  $("#healthScore").textContent = score;
  $("#healthLabel").textContent = sessions.length ? (score >= 82 ? "Healthy" : score >= 65 ? "Needs attention" : "High impact") : "No data loaded";
  $("#avgInjection").textContent = `${formatNumber(avgInjection)} ms`;
  $("#avgMemory").textContent = `${formatNumber(avgMemory, 1)} MB`;
  $("#apiRate").textContent = `${formatNumber(avgApiRate)} / min`;

  $("#injectionTrend").textContent = avgInjection > state.thresholds.injectionMs ? "Above target" : "Within target";
  $("#memoryTrend").textContent = avgMemory > state.thresholds.memoryMb ? "Memory pressure detected" : "Memory impact controlled";
  $("#apiTrend").textContent = avgApiRate > state.thresholds.apiCalls ? "High call frequency" : "Call frequency normal";
}

function renderRows() {
  const rows = $("#sessionRows");
  rows.innerHTML = "";

  if (!state.sessions.length) {
    rows.innerHTML = `<tr><td colspan="7">No sessions yet. Load sample data or add your first capture.</td></tr>`;
    return;
  }

  state.sessions.forEach((session) => {
    const status = sessionStatus(session);
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${escapeHtml(session.url)}</td>
      <td>${formatNumber(session.injectionMs)} ms</td>
      <td>${formatNumber(session.memoryMb, 1)} MB</td>
      <td>${formatNumber(session.mutationCount)}</td>
      <td>${formatNumber(session.apiCalls)} <small>(${formatNumber(apiCallsPerMinute(session))}/min)</small></td>
      <td>${formatNumber(session.durationSec)} sec</td>
      <td><span class="status ${status.tone}">${status.label}</span></td>
    `;
    rows.appendChild(row);
  });
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;",
  }[char]));
}

function renderFindings() {
  const container = $("#findings");
  container.innerHTML = "";

  if (!state.sessions.length) {
    container.className = "findings empty";
    container.textContent = "Load or add sessions to generate findings.";
    return;
  }

  container.className = "findings";
  const findings = [];
  const avgInjection = average(state.sessions.map((item) => item.injectionMs));
  const avgMemory = average(state.sessions.map((item) => item.memoryMb));
  const avgMutations = average(state.sessions.map((item) => item.mutationCount));
  const avgApiRate = average(state.sessions.map(apiCallsPerMinute));

  if (avgInjection > state.thresholds.injectionMs) {
    findings.push(["danger", "Script injection is delaying page readiness", `Average injection is ${formatNumber(avgInjection)} ms against a ${state.thresholds.injectionMs} ms threshold.`]);
  }
  if (avgMemory > state.thresholds.memoryMb) {
    findings.push(["warn", "Extension state is increasing memory pressure", `Average memory delta is ${formatNumber(avgMemory, 1)} MB. Audit retained DOM references and caches.`]);
  }
  if (avgMutations > state.thresholds.mutationCount) {
    findings.push(["warn", "DOM mutation volume is high", `Average mutation count is ${formatNumber(avgMutations)}. Batch writes and narrow observers.`]);
  }
  if (avgApiRate > state.thresholds.apiCalls) {
    findings.push(["danger", "Extension API calls are too frequent", `Average call rate is ${formatNumber(avgApiRate)} per minute. Debounce messaging and cache responses.`]);
  }
  if (!findings.length) {
    findings.push(["", "No priority regressions detected", "Current captures are within configured thresholds. Keep profiling high-traffic pages."]);
  }

  findings.forEach(([tone, title, body]) => {
    const item = document.createElement("div");
    item.className = `finding ${tone}`.trim();
    item.innerHTML = `<strong>${title}</strong><span>${body}</span>`;
    container.appendChild(item);
  });
}

function drawChart() {
  const canvas = $("#trendChart");
  const ctx = canvas.getContext("2d");
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * dpr));
  canvas.height = Math.max(1, Math.floor(300 * dpr));
  ctx.scale(dpr, dpr);

  const width = rect.width;
  const height = 300;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  const padding = { top: 18, right: 28, bottom: 34, left: 44 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const sessions = state.sessions;

  ctx.strokeStyle = "#dfe5df";
  ctx.lineWidth = 1;
  for (let index = 0; index <= 4; index += 1) {
    const y = padding.top + (chartHeight / 4) * index;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(width - padding.right, y);
    ctx.stroke();
  }

  if (!sessions.length) {
    ctx.fillStyle = "#63706a";
    ctx.font = "14px system-ui";
    ctx.fillText("Load sample data or add sessions to see trend lines.", padding.left, 150);
    return;
  }

  const maxValue = Math.max(
    100,
    ...sessions.map((item) => item.injectionMs),
    ...sessions.map((item) => item.memoryMb * 5),
    ...sessions.map((item) => item.mutationCount / 5),
  );

  const xFor = (index) => padding.left + (sessions.length === 1 ? chartWidth / 2 : (chartWidth / (sessions.length - 1)) * index);
  const yFor = (value) => padding.top + chartHeight - (value / maxValue) * chartHeight;

  drawSeries(ctx, sessions.map((item) => item.injectionMs), "#146c63", xFor, yFor);
  drawSeries(ctx, sessions.map((item) => item.memoryMb * 5), "#cc5a2c", xFor, yFor);
  drawSeries(ctx, sessions.map((item) => item.mutationCount / 5), "#5967d8", xFor, yFor);

  ctx.fillStyle = "#63706a";
  ctx.font = "12px system-ui";
  sessions.forEach((_, index) => {
    ctx.fillText(String(index + 1), xFor(index) - 3, height - 12);
  });
}

function drawSeries(ctx, values, color, xFor, yFor) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  values.forEach((value, index) => {
    const x = xFor(index);
    const y = yFor(value);
    if (index === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  values.forEach((value, index) => {
    ctx.beginPath();
    ctx.arc(xFor(index), yFor(value), 4, 0, Math.PI * 2);
    ctx.fill();
  });
}

function reportMarkdown() {
  if (!state.sessions.length) return "No performance sessions loaded.";
  const score = healthScore();
  const worst = [...state.sessions].sort((a, b) => issueCount(b) - issueCount(a) || b.injectionMs - a.injectionMs)[0];
  return `# Safari Extension Performance Report

Generated: ${new Date().toLocaleString()}
Sessions analyzed: ${state.sessions.length}
Health score: ${score}/100

## Summary
- Average injection time: ${formatNumber(average(state.sessions.map((item) => item.injectionMs)))} ms
- Average memory impact: ${formatNumber(average(state.sessions.map((item) => item.memoryMb)), 1)} MB
- Average DOM mutations: ${formatNumber(average(state.sessions.map((item) => item.mutationCount)))}
- Average API calls: ${formatNumber(average(state.sessions.map(apiCallsPerMinute)))} per minute

## Highest-risk page
${worst.url}

- Injection: ${formatNumber(worst.injectionMs)} ms
- Memory delta: ${formatNumber(worst.memoryMb, 1)} MB
- DOM mutations: ${formatNumber(worst.mutationCount)}
- API calls: ${formatNumber(worst.apiCalls)} over ${formatNumber(worst.durationSec)} seconds

## Recommendations
- Defer noncritical content-script work until after first paint or idle time.
- Batch DOM writes and disconnect observers when profiling is complete.
- Debounce extension messaging and cache repeated API responses.
- Re-run the profile on heavy pages before each release.`;
}

function renderReport() {
  $("#reportText").value = reportMarkdown();
}

function render() {
  updateThresholds();
  updateMetrics();
  renderRows();
  renderFindings();
  drawChart();
  renderReport();
  localStorage.setItem("safari-profiler-sessions", JSON.stringify(state.sessions));
}

function normalizeSessions(payload) {
  const records = Array.isArray(payload) ? payload : payload.sessions;
  if (!Array.isArray(records)) throw new Error("JSON must be an array or an object with a sessions array.");
  return records.map((item) => ({
    url: String(item.url || item.pageUrl || "Unknown page"),
    injectionMs: Number(item.injectionMs || item.injectionTimeMs || 0),
    memoryMb: Number(item.memoryMb || item.memoryDeltaMb || 0),
    mutationCount: Number(item.mutationCount || item.domMutations || 0),
    apiCalls: Number(item.apiCalls || item.apiCallCount || 0),
    durationSec: Number(item.durationSec || item.durationSeconds || 60),
    capturedAt: item.capturedAt || new Date().toISOString(),
  }));
}

function download(filename, content) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function bindEvents() {
  $("#sampleBtn").addEventListener("click", () => {
    state.sessions = [...sampleSessions];
    render();
  });

  $("#clearBtn").addEventListener("click", () => {
    state.sessions = [];
    render();
  });

  $("#exportBtn").addEventListener("click", () => {
    download("safari-extension-performance-sessions.json", JSON.stringify({ sessions: state.sessions }, null, 2));
  });

  $("#copyReportBtn").addEventListener("click", async () => {
    await navigator.clipboard.writeText($("#reportText").value);
    $("#copyReportBtn").textContent = "Copied";
    setTimeout(() => { $("#copyReportBtn").textContent = "Copy report"; }, 1100);
  });

  $("#copySnippetBtn").addEventListener("click", async () => {
    await navigator.clipboard.writeText(snippet);
    $("#copySnippetBtn").textContent = "Copied";
    setTimeout(() => { $("#copySnippetBtn").textContent = "Copy"; }, 1100);
  });

  $("#importFile").addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const text = await file.text();
    state.sessions = normalizeSessions(JSON.parse(text));
    render();
  });

  $("#sessionForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    state.sessions.push({
      url: data.get("url"),
      injectionMs: Number(data.get("injectionMs")),
      memoryMb: Number(data.get("memoryMb")),
      mutationCount: Number(data.get("mutationCount")),
      apiCalls: Number(data.get("apiCalls")),
      durationSec: Number(data.get("durationSec")),
      capturedAt: new Date().toISOString(),
    });
    render();
  });

  ["#thresholdInjection", "#thresholdMemory", "#thresholdMutations", "#thresholdApi"].forEach((selector) => {
    $(selector).addEventListener("input", render);
  });

  window.addEventListener("resize", drawChart);
}

function init() {
  $("#snippet").textContent = snippet;
  try {
    state.sessions = JSON.parse(localStorage.getItem("safari-profiler-sessions") || "[]");
  } catch {
    state.sessions = [];
  }
  bindEvents();
  render();
}

init();
