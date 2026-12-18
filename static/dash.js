"use strict";
// Dashboard shell for the full window: sidebar sections, underline tabs, Overview (stats, 14-day chart,
// running now, recent runs) and Settings. Runs after app.js and reuses its state (S, Ports, AI, MB) and helpers.
// Everything shown comes from the local server: no sample or made-up numbers.

const VIEWS = {
  overview: { title: "Overview", sub: "What Slothmore is running and what ran lately.", tabs: [["summary", "Summary"], ["activity", "Activity"]] },
  projects: { title: "Projects", sub: "Cards start collapsed. Click a card to expand it. Start and Run stay on the row.", tabs: null },
  running: { title: "Running", sub: "Everything Slothmore started in this session.", tabs: [["now", "Running now"], ["output", "Output"]] },
  performance: { title: "Performance", sub: "CPU, memory and uptime for servers Slothmore is running.", tabs: null },
  groups: { title: "Groups", sub: "Start, stop or restart several projects together.", tabs: null },
  ports: { title: "Ports", sub: "Listening TCP ports on this machine.", tabs: [["all", "All ports"], ["ours", "Started by Slothmore"], ["web", "Web pages"]] },
  models: { title: "Models", sub: "Local model servers and coding agents. Detection only, on localhost.", tabs: [["servers", "Model servers"], ["agents", "Agents"]] },
  settings: { title: "Settings", sub: "Slothmore on this Mac.", tabs: [["general", "General"], ["notifications", "Notifications"], ["shortcuts", "Shortcuts"], ["about", "About"]] },
};
const D = { view: "overview", tab: {}, ov: null, finder: null, aiSettings: null };
try { const saved = JSON.parse(localStorage.getItem("slothmore.view") || "{}"); if (VIEWS[saved.view]) D.view = saved.view; D.tab = saved.tab || {}; } catch (_) {}

function curTab(view) {
  const v = VIEWS[view || D.view];
  if (!v.tabs) return null;
  const t = D.tab[view || D.view];
  return v.tabs.some((x) => x[0] === t) ? t : v.tabs[0][0];
}
function saveView() { try { localStorage.setItem("slothmore.view", JSON.stringify({ view: D.view, tab: D.tab })); } catch (_) {} }

function go(view, tab) {
  if (!VIEWS[view]) view = "overview";
  D.view = view;
  if (tab) D.tab[view] = tab;
  saveView();
  applyView();
}

$("#q").oninput = (e) => {
  S.q = e.target.value.trim();
  if (D.view === "projects") renderProjects();
  else if (S.q) go("projects");
};

function applyView() {
  const v = VIEWS[D.view], tab = curTab();
  document.querySelectorAll(".side-item").forEach((b) => b.setAttribute("aria-current", b.dataset.view === D.view ? "page" : "false"));
  if (matchMedia("(max-width:760px)").matches) {
    $('.side-item[aria-current="page"]').scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  document.querySelectorAll("section.view").forEach((s) => { s.hidden = s.dataset.view !== D.view; });
  $("#viewTitle").textContent = v.title;
  $("#viewSub").textContent = v.sub;
  const tabs = $("#viewTabs");
  tabs.hidden = !v.tabs;
  tabs.innerHTML = v.tabs ? v.tabs.map((t) => '<button type="button" role="tab" class="tab" data-tab-btn="' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + esc(t[1]) + "</button>").join("") : "";
  document.querySelectorAll('section.view[data-view="' + D.view + '"] [data-tab]').forEach((p) => { p.hidden = p.dataset.tab !== tab; });
  // One output panel: docked next to the cards on Projects, full width under Running > Output.
  const term = $("#term");
  const slot = D.view === "running" && tab === "output" ? $("#outputSlot") : $("#dockSlot");
  if (term && term.parentNode !== slot) slot.appendChild(term);
  // Ports and Models panels render only while open.
  const portsOpen = D.view === "ports";
  if (Ports.open !== portsOpen) { Ports.open = portsOpen; resetPortsTimer(); if (portsOpen) loadPorts(); }
  Ports.scope = portsOpen ? tab : "all";
  if (Ports.open || !$("#portsPanel").hidden) renderPorts();
  const aiOpen = D.view === "models";
  if (AI.open !== aiOpen) { AI.open = aiOpen; if (aiOpen) pollAI(true); }
  const aiPanel = $("#aiPanel");
  if (aiPanel) aiPanel.dataset.tab = aiOpen ? tab : "";
  renderAI();
  if (D.view === "overview") loadOverview();
  if (D.view === "settings") loadSettingsView();
  if (D.view === "performance") watchPerf(); else stopPerf();
  render();
}

// Hooks into app.js navigation helpers so the palette, cards and notices land on the right section.
const _openPorts = openPorts, _openAI = openAI, _showAiOutput = showAiOutput, _revealItem = revealItem;
openPorts = function () { go("ports"); };
hidePorts = function () { go("overview"); };
openAI = function (which) { go("models", which === "agents" ? "agents" : "servers"); };
showAiOutput = function (runId, name) { go("running", "output"); _showAiOutput(runId, name); };
revealItem = function (id) { go("projects"); _revealItem(id); };
void _openPorts; void _openAI;

document.addEventListener("click", (e) => {
  const side = e.target.closest(".side-item");
  if (side) { go(side.dataset.view); return; }
  const tb = e.target.closest("[data-tab-btn]");
  if (tb) { D.tab[D.view] = tb.dataset.tabBtn; saveView(); applyView(); return; }
  const g = e.target.closest("[data-go]");
  if (g) { go(g.dataset.go, g.dataset.goTab); return; }
  const hist = e.target.closest("[data-ov-history]");
  if (hist) { openHistory(hist.dataset.ovHistory); return; }
  const perfItem = e.target.closest("[data-perf-item]");
  if (perfItem) { revealItem(perfItem.dataset.perfItem); return; }
  // A row in Running now shows its output.
  if (D.view === "running" && curTab() === "now" && e.target.closest("[data-run-item]") && !e.target.closest("button, a")) {
    const r = e.target.closest("[data-run-item]");
    if (r.dataset.running === "1") setTimeout(() => go("running", "output"), 0);
  }
}, true);

// -------------------------------------------------------------- counts in the sidebar and stat cards
function dashCounts() {
  const running = S.items.filter((i) => i.running).length;
  const set = (id, v, live) => { const el = document.getElementById(id); if (el) { el.textContent = v; el.classList.toggle("live", !!live); } };
  set("sideCountProjects", typeof listedCount === "function" ? listedCount() : S.items.length);
  set("sideCountRunning", running, running > 0);
  set("sideCountPerf", running, running > 0);
  set("sideCountGroups", (S.groups || []).length);
  if (D.view === "overview") renderOverview();
}

const _render = render;
render = function () { _render(D.view); dashCounts(); };

// -------------------------------------------------------------- live performance
let perfTimer = null;
function stopPerf() {
  if (perfTimer) { clearInterval(perfTimer); perfTimer = null; }
}
async function loadPerf() {
  const el = document.getElementById("perfPanel");
  if (!el || typeof perfCardHtml !== "function") return;
  const r = await api("/api/perf");
  const data = r.ok ? r.data : { empty: true, servers: [], aggregate: { history: [], cpu: 0, rss: 0, pressure: "healthy", uptime: 0 } };
  el.innerHTML = perfCardHtml(data, "full");
  const n = (data.servers || []).length;
  const badge = document.getElementById("sideCountPerf");
  if (badge) { badge.textContent = n; badge.classList.toggle("live", n > 0); }
}
function watchPerf() {
  stopPerf();
  loadPerf();
  perfTimer = setInterval(() => { if (D.view === "performance" && !document.hidden) loadPerf(); }, 2000);
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && D.view === "performance") loadPerf(); });
const _renderPorts = renderPorts;
renderPorts = function () {
  const scope = Ports.scope || "all";
  if (scope === "all" || !Ports.data) { _renderPorts(); }
  else {
    const all = Ports.data;
    Ports.data = Object.assign({}, all, { ports: (all.ports || []).filter((p) => scope === "ours" ? (p.ours || p.item_name) : (p.http && p.url)) });
    _renderPorts();
    Ports.data = all;
  }
  const c = $("#portsCount");
  if (c && Ports.data) c.textContent = (Ports.data.ports || []).length;
  if (D.view === "overview") renderOverview();
};

// -------------------------------------------------------------- overview
let ovBusy = false;
async function loadOverview() {
  if (ovBusy) return;
  ovBusy = true;
  try {
    const r = await api("/api/overview");
    if (r.ok) { D.ov = r.data; renderOverview(); }
  } finally { ovBusy = false; }
}
setInterval(() => { if (D.view === "overview" && document.visibilityState === "visible") loadOverview(); }, 5000);

function statCard(icon, label, value, sub, opts) {
  return '<button type="button" class="stat' + (opts.live ? " live" : "") + '" data-go="' + opts.go + '">' +
    '<span class="stat-top"><span class="stat-ico">' + ico(icon, 16) + '</span><span class="stat-label">' + esc(label) + "</span></span>" +
    '<span class="stat-value">' + esc(String(value)) + "</span>" +
    '<span class="stat-sub">' + sub + "</span></button>";
}

function trendChip(week, prev) {
  if (!prev && !week) return "";
  if (!prev) return '<span class="chip-trend">new this week</span>';
  const pct = Math.round((week - prev) / prev * 100);
  const icon = pct >= 0 ? "arrow-up" : "arrow-down";
  return '<span class="chip-trend">' + ico(icon, 12) + (pct >= 0 ? "+" : "") + pct + "%</span>";
}

function chartHtml(days, title) {
  const max = Math.max(1, ...days.map((d) => d.runs));
  const step = max <= 4 ? 1 : Math.ceil(max / 4);
  const top = step * Math.ceil(max / step);
  const lines = [];
  for (let v = top; v >= 0; v -= step) lines.push(v);
  const today = days.length ? days[days.length - 1].date : "";
  const bars = days.map((d) => {
    const dt = new Date(d.date + "T12:00:00");
    const lab = dt.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2);
    const h = d.runs ? Math.max(4, Math.round(d.runs / top * 100)) : 0;
    const tip = dt.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + ": " + d.runs + " run" + (d.runs === 1 ? "" : "s") + (d.failed ? ", " + d.failed + " failed" : "");
    return '<div class="bar-col' + (d.date === today ? " today" : "") + '" title="' + esc(tip) + '"><div class="bar-track"><div class="cbar" style="height:' + h + '%">' +
      (d.failed ? '<div class="bar-fail" style="height:' + Math.round(d.failed / d.runs * 100) + '%"></div>' : "") +
      '</div><span class="bar-tip">' + esc(tip) + '</span></div><span class="bar-lab">' + esc(lab) + "</span></div>";
  }).join("");
  const total = days.reduce((a, d) => a + d.runs, 0);
  return '<div class="panel-head"><h2>' + esc(title) + '</h2><span class="panel-meta">Last 14 days · ' + total + " run" + (total === 1 ? "" : "s") + "</span></div>" +
    (total ? '<div class="chart"><div class="chart-y">' + lines.map((v) => "<span>" + v + "</span>").join("") + '</div><div class="chart-plot"><div class="chart-grid">' +
      lines.map(() => "<span></span>").join("") + '</div><div class="chart-bars">' + bars + "</div></div></div>" +
      '<div class="chart-legend"><span><b class="lg run"></b>Runs</span><span><b class="lg fail"></b>Failed</span></div>'
      : '<p class="ov-empty">No runs in the last 14 days yet. Start a project and it shows up here.</p>');
}

const TRIGGERS = { manual: "Run button", finder: "Finder", "auto-restart": "Auto-restart", crash: "Auto-restart", watch: "File change", group: "Group", "install-run": "Install and run", install: "Install", palette: "Palette", menubar: "Menu bar" };
function recentTable(rows, limit) {
  const list = rows.slice(0, limit);
  if (!list.length) return '<p class="ov-empty">Nothing has run yet.</p>';
  const live = new Set(S.items.filter((i) => i.running).map((i) => i.id));
  return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Project</th><th>Status</th><th>Started</th><th>Duration</th><th>Port</th><th>Started from</th><th></th></tr></thead><tbody>' +
    list.map((r) => {
      const running = r.status === "running" && live.has(r.item_id);
      const st = running ? "running" : (r.status === "running" ? "interrupted" : (r.status || "—"));
      const dur = running ? fmtDur(Date.now() / 1000 - r.started) : (r.duration != null ? fmtDur(r.duration) : "—");
      return '<tr class="' + (running ? "running" : "") + '"><td class="t-name">' + esc(r.name) + '</td><td><span class="st-pill ' + esc(st) + '">' + esc(st.charAt(0).toUpperCase() + st.slice(1)) + "</span></td>" +
        '<td class="t-mono" title="' + esc(fmtWhen(r.started)) + '">' + esc(fmtAgo(r.started)) + '</td><td class="t-mono">' + esc(dur) + '</td><td class="t-mono">' + (r.port ? ":" + esc(String(r.port)) : "—") + "</td>" +
        "<td>" + esc(TRIGGERS[r.trigger] || (String(r.trigger || "").indexOf("group") === 0 ? "Group" : r.trigger) || "—") + '</td><td class="t-act"><button type="button" class="btn xs ghost" data-ov-history="' + esc(r.item_id) + '">History</button></td></tr>';
    }).join("") + "</tbody></table></div>";
}

function runningCard() {
  const running = S.items.filter((i) => i.running);
  let html = '<div class="panel-head"><h2>Running now</h2><button type="button" class="btn xs ghost" data-go="running">View all</button></div>';
  if (!running.length) return html + '<p class="ov-empty">Nothing running. Start a project under Projects.</p>';
  return html + '<div class="ov-run">' + running.slice(0, 6).map((i) =>
    '<div class="ov-run-row"><span class="dot" aria-hidden="true"></span><div class="ov-run-text"><span class="ov-run-name">' + esc(i.name) + '</span><span class="ov-run-sub">' +
    esc(i.url ? i.url.replace(/^https?:\/\//, "") : (i.started_at ? "for " + fmtDur(Date.now() / 1000 - i.started_at) : "running")) + "</span></div>" +
    (i.url ? '<a class="btn xs" href="' + esc(i.url) + '" target="_blank" rel="noopener">Open ' + OPEN + "</a>" : "") +
    '<button type="button" class="btn xs" data-stop="' + esc(i.id) + '" aria-label="Stop ' + esc(i.name) + '">Stop</button></div>').join("") + "</div>";
}

// Avoid replacing focused controls and resetting scrolled tables on an unchanged poll.
const overviewHtml = new Map();
function updateOverview(id, html) {
  if (overviewHtml.get(id) === html) return;
  document.getElementById(id).innerHTML = html;
  overviewHtml.set(id, html);
}
function renderSummary() {
  const running = S.items.filter((i) => i.running).length;
  const startable = S.items.filter((i) => i.startable).length;
  const listed = typeof listedCount === "function" ? listedCount() : S.items.length;
  const ports = Ports.data ? (Ports.data.ports || []) : null;
  const ours = ports ? ports.filter((p) => p.ours || p.item_name).length : 0;
  updateOverview("ovStats",
    statCard("folder-default", "Projects", listed, esc(startable + " ready to start"), { go: "projects" }) +
    statCard("play-circle", "Running now", running, running ? esc("of " + listed + " projects") : "Nothing running", { live: running > 0, go: "running" }) +
    statCard("globe-network", "Ports in use", ports ? ports.length : "–", ports ? esc(ours + " from your projects") : "Checking…", { go: "ports" }) +
    statCard("folder-open", "Folders watched", S.watch.length, esc(S.pinned + " pinned"), { go: "projects" }));
  updateOverview("ovRunning", runningCard());
}

const chartKeys = new Map();
function renderOverview() {
  if (D.view !== "overview") return;
  const ov = D.ov, summary = curTab() === "summary";
  if (summary) renderSummary();
  if (!ov) return;
  const a = ov.activity;
  const chart = summary ? $("#ovChart") : $("#ovChartAll");
  const key = JSON.stringify(a);
  if (chartKeys.get(chart) !== key) {
    chart.innerHTML = summary ? chartHtml(a.days, "Runs per day").replace("</h2>", "</h2>" + '<span class="ov-week">' + a.week + " this week " + trendChip(a.week, a.prev_week) + "</span>") : chartHtml(a.days, "Activity");
    chartKeys.set(chart, key);
  }
  if (summary) {
    updateOverview("ovRecent", '<div class="panel-head"><h2>Recent runs</h2><button type="button" class="btn xs ghost" data-go="overview" data-go-tab="activity">View all</button></div>' + recentTable(ov.recent, 6));
  } else {
    updateOverview("ovRecentAll", '<div class="panel-head"><h2>All recent runs</h2><span class="panel-meta">From stored run history (last ' + a.keep_per_project + " runs per project)</span></div>" + recentTable(ov.recent, 60));
  }
}

// -------------------------------------------------------------- settings
function setSwitch(el, on, disabled) {
  if (!el) return;
  el.setAttribute("aria-checked", on ? "true" : "false");
  el.disabled = !!disabled;
}
function dashSettingsSync() {
  const n = (S.settings && S.settings.notify) || {};
  document.querySelectorAll('.set-pane[data-tab="notifications"] .switch[data-key]').forEach((sw) => setSwitch(sw, !!n[sw.dataset.key], sw.dataset.key !== "enabled" && !n.enabled));
  const macSw = document.querySelector('.switch[data-key="macos"]');
  if (macSw && S.settings && !S.settings.macos_notifications) macSw.disabled = true;
}
async function loadSettingsView() {
  const [f, a] = await Promise.all([api("/api/finder"), api("/api/ai")]);
  if (f.ok) D.finder = f.data;
  if (a.ok) D.aiSettings = a.data.settings || null;
  if (!MB.data) await loadMenubar();
  renderSettingsView();
}
function renderSettingsView() {
  const mb = MB.data;
  setSwitch($("#swMenubar"), mb && mb.installed, !(mb && mb.supported));
  $("#setMenubarNote").textContent = mb && !mb.supported ? "Only on macOS." : "";
  const f = D.finder;
  setSwitch($("#swFinder"), f && f.installed, !(f && f.supported));
  $("#setFinderNote").textContent = f ? (f.supported ? (f.installed ? f.path : "Or run: slothmore finder --install") : "Only on macOS. On a Mac: slothmore finder --install") : "";
  const s = D.aiSettings || {};
  setSwitch($("#swAiServers"), s.enabled !== false);
  setSwitch($("#swAiAgents"), s.agents !== false);
  dashSettingsSync();
  const port = S.port || location.port;
  const rows = [
    ["Version", "Slothmore " + ((D.ov && D.ov.version) || "")],
    ["Address", "127.0.0.1:" + port + " · local only, signed in with your access token"],
    ["Data", "~/.slothmore (settings, token, run history and logs)"],
    ["Icons", "dooicons, stroke style, bundled with the app"],
    ["Fonts", "System font for the interface, JetBrains Mono (SIL OFL) for code and numbers"],
  ];
  $("#setAbout").innerHTML = rows.map((r) => '<div class="set-row"><div><h3>' + esc(r[0]) + '</h3></div><span class="set-val mono">' + esc(r[1]) + "</span></div>").join("");
}
document.addEventListener("click", async (e) => {
  const sw = e.target.closest(".switch");
  if (!sw || sw.disabled) return;
  const on = sw.getAttribute("aria-checked") !== "true";
  if (sw.id === "swMenubar") { $("#menubarBtn").click(); setTimeout(renderSettingsView, 800); return; }
  if (sw.id === "swFinder") {
    const r = await api("/api/finder", "POST", { enabled: on });
    if (!r.ok) { notify((r.data && r.data.error) || "Could not change the Finder Quick Action."); return; }
    D.finder = r.data; renderSettingsView();
    notify(on ? "Run with Slothmore added to Finder. Right-click a project folder and look under Quick Actions." : "Run with Slothmore removed from Finder.");
    return;
  }
  if (sw.id === "swAiServers" || sw.id === "swAiAgents") {
    const r = await api("/api/ai/settings", "POST", sw.id === "swAiServers" ? { enabled: on } : { agents: on });
    if (r.ok) { D.aiSettings = r.data; renderSettingsView(); pollAI(true); }
    return;
  }
  if (sw.dataset.key) {
    const n = Object.assign({}, (S.settings && S.settings.notify) || {});
    n[sw.dataset.key] = on;
    const r = await api("/api/settings", "POST", { notify: n });
    if (r.ok) { S.settings = r.data; renderNotifBtn(); }
    else notify((r.data && r.data.error) || "Could not save.");
  }
});
$("#setAiPorts").onclick = () => openAiSettings();

applyView();
