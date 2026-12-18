// Behaviour check for the card / folder collapse helpers in static/app.js (run by test_fold.py).
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "static", "app.js"), "utf8");
const icons = fs.readFileSync(path.join(__dirname, "..", "static", "doo-icons.js"), "utf8");  // loaded before app.js by the pages
const start = src.indexOf("// ------------------------------------------------------------------ collapse / expand");
const end = src.indexOf("function cardHtml(it, draggable) {");
assert.ok(start > 0 && end > start, "collapse block found");
const statusSrc = src.slice(src.indexOf("function statusOf(it) {"), src.indexOf("function matchesKind("));

function load(stored) {
  const store = { "slothmore.collapsed": stored };
  const env = {
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: { querySelector: () => null, querySelectorAll: () => [] },
    CSS: { escape: (s) => s }, S: { sel: null, renaming: null }, renders: 0,
  };
  const fn = new Function("localStorage", "document", "CSS", "S", "env",
    'const esc = (s) => String(s).replace(/[&<>"\']/g, (c) => "&#" + c.charCodeAt(0) + ";");' +
    'const FOLDER = "<svg></svg>", PLAY = "<i-play>", STOP = "<i-stop>";' +
    "function render() { env.renders++; }\n" + icons + "\n" + statusSrc + src.slice(start, end) +
    "\nreturn { FOLD, isCardCollapsed, isFolderCollapsed, toggleCard, toggleFolder, setCardCollapsed, primaryActionHtml, collapsedCardHtml, foldBtn, clickTogglesCard };");
  return { api: fn(env.localStorage, env.document, env.CSS, env.S, env), store, env };
}

// defaults: nothing stored or garbage stored -> cards collapsed, folder sections expanded
for (const v of [undefined, "", "not json", "null", "[]", '{"cards":5}']) {
  const { api } = load(v);
  assert.strictEqual(api.isCardCollapsed("x"), true, "default collapsed for " + v);
  assert.strictEqual(api.isFolderCollapsed("pinned"), false);
}

// an explicit expand (0) persists; collapsing again drops back to the default
const { api, store, env } = load(undefined);
api.toggleCard("abc");
assert.strictEqual(api.isCardCollapsed("abc"), false);
assert.deepStrictEqual(JSON.parse(store["slothmore.collapsed"]).cards, { abc: 0 });
api.toggleFolder("watch:/p");
assert.strictEqual(api.isFolderCollapsed("watch:/p"), true);
assert.strictEqual(env.renders, 2);
const again = load(store["slothmore.collapsed"]).api;   // survives a reload
assert.strictEqual(again.isCardCollapsed("abc"), false);
assert.strictEqual(again.isCardCollapsed("other"), true);
assert.strictEqual(again.isFolderCollapsed("watch:/p"), true);
api.toggleCard("abc");
assert.strictEqual(api.isCardCollapsed("abc"), true);
assert.deepStrictEqual(JSON.parse(store["slothmore.collapsed"]).cards, {});

// older saves stored folded cards as 1; those stay collapsed, and a new card is collapsed too
const legacy = load(JSON.stringify({ cards: { old: 1 }, folders: {} })).api;
assert.strictEqual(legacy.isCardCollapsed("old"), true);
assert.strictEqual(legacy.isCardCollapsed("new"), true);
legacy.toggleCard("old");
assert.strictEqual(legacy.isCardCollapsed("old"), false);

// the folded card's one action
const base = { id: "i1", name: "app", path: "/p/app", startable: true };
assert.match(api.primaryActionHtml({ ...base, running: true }), /data-act="stop"/);
assert.match(api.primaryActionHtml({ ...base, deps_missing: true, install_cmd: "npm install" }), /data-install-run="i1"[^>]*>Install and run</);
assert.match(api.primaryActionHtml({ ...base, deps_missing: true, install_cmd: "npm install", install_missing_tool: "npm" }), / disabled/);
assert.match(api.primaryActionHtml({ ...base }), /data-act="start"[^>]*>.*Run</);
assert.match(api.primaryActionHtml({ ...base, web: true }), />.*Start</);
assert.strictEqual(api.primaryActionHtml({ ...base, startable: false }), "");

// folded card markup: name, running state, accessible toggle
const run = api.collapsedCardHtml({ ...base, name: "<b>x</b>", running: true, port: 8001 }, false);
assert.match(run, /class="card collapsed running/);
assert.match(run, /aria-expanded="false"/);
assert.match(run, /aria-label="Expand &#60;b&#62;x&#60;\/b&#62;"/);
assert.ok(!run.includes("<b>x</b>"), "name is escaped");
assert.match(run, /Running · :8001/);
const stopped = api.collapsedCardHtml({ ...base }, true);
assert.match(stopped, /draggable="true"/);
assert.match(stopped, /Stopped/);
assert.match(api.collapsedCardHtml({ ...base, startable: false }, false), /Nothing to run/);
assert.match(api.foldBtn("folder", "pinned", true, "Pinned"), /data-fold-folder="pinned" aria-expanded="true" aria-label="Collapse Pinned"/);

// clicking the card surface toggles it; the start/stop button and other controls do not
function el(tag, parent) {
  const node = { tag, parent };
  node.closest = (sel) => {
    const tags = sel.split(",").map((s) => s.trim().split(/[.#[\s]/)[0]);
    let n = node;
    while (n) { if (tags.includes(n.tag)) return n; n = n.parent; }
    return null;
  };
  return node;
}
const card = el("article", null);
assert.strictEqual(api.clickTogglesCard(el("h3", card)), true);
assert.strictEqual(api.clickTogglesCard(el("div", card)), true);
assert.strictEqual(api.clickTogglesCard(el("span", card)), true);
assert.strictEqual(api.clickTogglesCard(el("button", card)), false);
assert.strictEqual(api.clickTogglesCard(el("a", card)), false);
assert.strictEqual(api.clickTogglesCard(el("input", card)), false);
assert.strictEqual(api.clickTogglesCard(el("select", card)), false);
assert.strictEqual(api.clickTogglesCard(el("textarea", card)), false);
assert.strictEqual(api.clickTogglesCard(el("label", card)), false);
assert.strictEqual(api.clickTogglesCard(el("h3", null)), false);
console.log("all fold checks passed");
