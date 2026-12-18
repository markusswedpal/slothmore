// UI check for the performance card in static/perf.js (run by test_perf.py).
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "static", "perf.js"), "utf8");
const fn = new Function("ico", src + "\nreturn { perfCardHtml, perfSummaryHtml, perfBytes, perfUp, perfSpark, perfLabel };");
const api = fn(() => "<svg class=\"ico\"></svg>");

assert.strictEqual(api.perfBytes(1536), "1.5 KB");
assert.strictEqual(api.perfBytes(20 * 1048576), "20 MB");
assert.strictEqual(api.perfUp(45), "45s");
assert.strictEqual(api.perfUp(125), "2m");
assert.strictEqual(api.perfUp(3700), "1h 1m");
assert.strictEqual(api.perfLabel("busy"), "Busy");
assert.strictEqual(api.perfLabel("caution"), "Caution");
assert.strictEqual(api.perfLabel("nope"), "Healthy");

const empty = api.perfCardHtml({ empty: true, servers: [] }, "full");
assert.match(empty, /No servers running/);
assert.match(empty, /perf-empty/);
assert.doesNotMatch(empty, /<polyline/);
assert.match(api.perfSummaryHtml(null), /Loading performance/);
assert.match(api.perfSummaryHtml({ servers: [] }), /No servers running/);

const hist = [];
for (let i = 0; i < 12; i++) hist.push({ t: i, cpu: 10 + Math.sin(i) * 4, rss: 1000000 + i * 50000 });
const data = {
  empty: false,
  memory_total: 8 * 1073741824,
  aggregate: { cpu: 22.5, rss: 40 * 1048576, servers: 2, pressure: "busy", uptime: 90, history: hist },
  servers: [
    { id: "a<b>", name: "site", cpu: 4.2, rss: 12 * 1048576, procs: 1, uptime: 90, port: 8001, port_state: "listening", pressure: "healthy", history: hist, waiting: false },
    { id: "c", name: "pulse", cpu: 60, rss: 28 * 1048576, procs: 1, uptime: 40, port: null, port_state: "none", pressure: "busy", history: hist, waiting: false },
  ],
};
const full = api.perfCardHtml(data, "full");
assert.match(full, /class="perf"/);
assert.match(full, /perf-pill busy/);
assert.match(full, /22\.5%/);
assert.match(full, /\/ 8.00 GB/);
assert.match(full, /<polyline /);
assert.match(full, /linearGradient/);
assert.match(full, /:8001 listening/);
assert.match(full, /data-perf-item="a&lt;b&gt;"/);
assert.ok(!full.includes("a<b>"), "name and id are escaped");
assert.match(full, /Up for 1m/);

const compact = api.perfCardHtml(data, "compact");
assert.match(compact, /perf-compact/);
assert.match(compact, /site/);
assert.doesNotMatch(compact, /data-perf-item=/);
const sparks = compact.match(/<svg /g) || [];
assert.ok(sparks.length >= 1 && sparks.length < (full.match(/<svg /g) || []).length, "compact chart is the short version");

// The All tab keeps the aggregate readings but never grows with the server list.
const summary = api.perfSummaryHtml(data);
assert.match(summary, /22\.5%/);
assert.match(summary, /40 MB/);
assert.match(summary, /Busy/);
assert.match(summary, /<polyline /);
assert.doesNotMatch(summary, /site|pulse|perf-srv/);

const waiting = api.perfSpark([{ cpu: 1 }], "cpu", "cpu");
assert.match(waiting, /Waiting for samples/);
assert.doesNotMatch(waiting, /<polyline /);

console.log("all perf ui checks passed");
