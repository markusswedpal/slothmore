"use strict";
// Live performance card for servers Slothmore is running. Shared by the dashboard and the menu bar panel.
// Numbers come from /api/perf. No italics. Green is the running / healthy colour; white is the CPU trace.

let _perfN = 0;

function perfEsc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
}

function perfBytes(n) {
  n = Number(n);
  if (!isFinite(n) || n < 0) return "–";
  if (n < 1024) return Math.round(n) + " B";
  if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + " KB";
  if (n < 1073741824) return (n / 1048576).toFixed(n < 10485760 ? 1 : 0) + " MB";
  return (n / 1073741824).toFixed(2) + " GB";
}

function perfUp(sec) {
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  if (sec < 60) return sec + "s";
  const m = Math.floor(sec / 60);
  const h = Math.floor(m / 60);
  const d = Math.floor(h / 24);
  if (d) return d + "d " + (h % 24) + "h";
  if (h) return h + "h " + (m % 60) + "m";
  return m + "m";
}

function perfLabel(level) {
  if (level === "caution") return "Caution";
  if (level === "busy") return "Busy";
  return "Healthy";
}

function perfPortLabel(s) {
  if (!s || !s.port) return s && s.port_state === "starting" ? "starting" : "no port";
  if (s.port_state === "listening") return ":" + s.port + " listening";
  if (s.port_state === "starting") return ":" + s.port + " starting";
  if (s.port_state === "down") return ":" + s.port + " not up";
  return ":" + s.port;
}

function perfBarPct(value, max) {
  value = Number(value) || 0;
  max = Number(max) || 0;
  if (max <= 0) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
}

// A sparkline with a faint fill under the line. Values are scaled to the recent peak so a quiet
// server still shows its shape; the number beside the chart is the real reading.
function perfSpark(series, key, tone) {
  const vals = (series || []).map((p) => Number(p && p[key]) || 0);
  const w = 320, h = 42, pad = 3;
  _perfN += 1;
  const gid = "pf" + _perfN + key;
  const stroke = tone === "mem" ? "#3DDC84" : "#FFFFFF";
  if (vals.length < 2) {
    const y = (h - pad).toFixed(1);
    return '<svg class="perf-svg" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" role="img" aria-label="Waiting for samples">' +
      '<line x1="0" y1="' + y + '" x2="' + w + '" y2="' + y + '" stroke="rgba(255,255,255,0.16)" stroke-width="1.2"/>' +
      "</svg>";
  }
  const peak = Math.max.apply(null, vals);
  const hi = Math.max(tone === "cpu" ? 8 : Math.max(peak, 1), peak * 1.25);
  const pts = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * w;
    const y = h - pad - (Math.max(0, Math.min(v, hi)) / hi) * (h - pad * 2);
    return x.toFixed(1) + "," + y.toFixed(1);
  });
  const line = pts.join(" ");
  const area = "0," + h + " " + line + " " + w + "," + h;
  return '<svg class="perf-svg" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" role="img" aria-label="' +
    (tone === "mem" ? "Memory" : "CPU") + ' over recent samples">' +
    '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="' + stroke + '" stop-opacity="0.30"/>' +
    '<stop offset="100%" stop-color="' + stroke + '" stop-opacity="0"/></linearGradient></defs>' +
    '<polygon points="' + area + '" fill="url(#' + gid + ')"/>' +
    '<polyline points="' + line + '" fill="none" stroke="' + stroke + '" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>' +
    "</svg>";
}

function perfMeter(pct, tone) {
  const n = Math.max(0, Math.min(100, Number(pct) || 0));
  return '<span class="perf-track' + (tone === "mem" ? " mem" : "") + '" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    n.toFixed(0) + '"><span style="width:' + n.toFixed(1) + '%"></span></span>';
}

function perfPill(level) {
  const lv = level === "busy" || level === "caution" ? level : "healthy";
  return '<span class="perf-pill ' + lv + '"><span class="perf-dot" aria-hidden="true"></span>' + perfLabel(lv) + "</span>";
}

function perfSummaryHtml(data) {
  const arrow = ico("chevron-right", 13);
  if (!data || !data.servers.length) {
    return ico("activity", 15) + '<span class="perf-idle">' + (data ? "No servers running" : "Loading performance…") + "</span>" + arrow;
  }
  const agg = data.aggregate;
  return '<span>CPU <b>' + (Number(agg.cpu) || 0).toFixed(1) + "%</b></span>" +
    perfSpark(agg.history, "cpu", "cpu") + '<span>Memory <b>' + perfBytes(agg.rss) + "</b></span>" +
    perfPill(agg.pressure) + arrow;
}

function perfCardHtml(data, mode) {
  data = data || {};
  const compact = mode === "compact";
  const agg = data.aggregate || {};
  const servers = data.servers || [];
  const memMax = Number(data.memory_total) || 0;
  const cpuPct = perfBarPct(agg.cpu, 100);
  const memPct = memMax ? perfBarPct(agg.rss, memMax) : perfBarPct(agg.rss, Math.max(agg.rss || 0, 512 * 1048576));
  const clock = (typeof ico === "function") ? ico("clock-default", 13) : "";
  if (data.empty || !servers.length) {
    return '<section class="perf' + (compact ? " perf-compact" : "") + ' perf-empty" aria-label="Performance">' +
      '<div class="perf-head"><h2>Performance</h2>' + perfPill("healthy") + "</div>" +
      '<p class="perf-empty-title">No servers running</p>' +
      '<p class="perf-empty-sub">Start a project and this chart fills in from live CPU and memory samples.</p>' +
      "</section>";
  }
  const hist = agg.history || [];
  let html = '<section class="perf' + (compact ? " perf-compact" : "") + '" aria-label="Performance">' +
    '<div class="perf-head"><h2>Performance</h2><span class="perf-count">' + servers.length +
    (servers.length === 1 ? " server" : " servers") + "</span>" + perfPill(agg.pressure) + "</div>" +
    '<div class="perf-tiles">' +
    '<div class="perf-tile"><span class="perf-k">CPU</span><span class="perf-v">' + (Number(agg.cpu) || 0).toFixed(1) + '%</span></div>' +
    '<div class="perf-tile"><span class="perf-k">Memory</span><span class="perf-vrow"><span class="perf-v">' + perfBytes(agg.rss) + "</span>" +
    (memMax ? '<span class="perf-of">/ ' + perfBytes(memMax) + "</span>" : "") + "</span></div></div>" +
    '<div class="perf-metric"><div class="perf-metric-top"><span>CPU</span>' + perfMeter(cpuPct, "cpu") +
    '<span class="perf-num">' + (Number(agg.cpu) || 0).toFixed(1) + "%</span></div>" + perfSpark(hist, "cpu", "cpu") + "</div>" +
    '<div class="perf-metric"><div class="perf-metric-top"><span>Memory</span>' + perfMeter(memPct, "mem") +
    '<span class="perf-num">' + perfBytes(agg.rss) + "</span></div>" + (compact ? "" : perfSpark(hist, "rss", "mem")) + "</div>";
  html += '<div class="perf-list">';
  servers.forEach((s) => {
    const sp = perfBarPct(s.cpu, 100);
    const nameEl = compact
      ? '<span class="perf-name">' + perfEsc(s.name) + "</span>"
      : '<button type="button" class="perf-name" data-perf-item="' + perfEsc(s.id) + '">' + perfEsc(s.name) + "</button>";
    html += '<div class="perf-srv">' +
      '<div class="perf-srv-top">' + nameEl +
      perfPill(s.pressure) +
      '<span class="perf-port">' + perfEsc(perfPortLabel(s)) + "</span>" +
      '<span class="perf-num">' + (Number(s.cpu) || 0).toFixed(1) + "%</span>" +
      '<span class="perf-num">' + perfBytes(s.rss) + "</span></div>" +
      perfMeter(sp, "cpu") +
      (compact ? "" : perfSpark(s.history, "cpu", "cpu")) +
      '<div class="perf-srv-meta">' + (s.procs ? s.procs + (s.procs === 1 ? " process" : " processes") + " · " : "") +
      "up " + perfUp(s.uptime) + (s.waiting ? " · waiting for input" : "") + "</div></div>";
  });
  html += "</div>";
  html += '<div class="perf-foot">' + clock + "<span>Up for " + perfUp(agg.uptime) + "</span></div></section>";
  return html;
}
