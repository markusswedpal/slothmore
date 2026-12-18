// Behaviour check for the runnable-only filter in static/app.js (run by test_visibility.py).
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "static", "app.js"), "utf8");
const start = src.indexOf("// --- runnable-filter:start");
const end = src.indexOf("// --- runnable-filter:end");
assert.ok(start > 0 && end > start, "runnable filter block found");
const block = src.slice(start, end);

function boot(stored) {
  const store = {};
  if (stored !== undefined) store["slothmore.showNonRunnable"] = stored;
  const localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
  const fn = new Function("localStorage", block + `
    return {
      get show() { return showNonRunnable; },
      setShow(v) { showNonRunnable = !!v; saveShowNonRunnable(); },
      hasRunCommand, passesRunnableFilter, SHOW_IDLE_KEY
    };
  `);
  return { api: fn(localStorage), store };
}

const none = {
  kind: "Other", detected: false, startable: false, running: false,
  error: "No run command found. Add a slothmore.json (or launcher.json).",
};
const runnable = { kind: "Node", detected: true, cmd: "npm start", startable: true };
const picker = { kind: "Node", detected: true, needs_choice: true, startable: false };
const missingTool = { kind: "Node", detected: true, missing_tool: "npm", startable: false, error: "npm isn't installed or isn't on PATH." };
const gone = { kind: "Missing", detected: false, error: "This path no longer exists." };
const runningOdd = { kind: "Other", detected: false, running: true };
const legacyErr = { kind: "Other", error: "No run command found. Add a slothmore.json (or launcher.json)." };
const unknownFile = { kind: "Other", error: "Don't know how to run this file type." };
const plain = { kind: "Script", cmd: "python main.py", startable: true };

const { api } = boot(undefined);
assert.strictEqual(api.show, false, "hidden until the switch is turned on");
assert.strictEqual(api.SHOW_IDLE_KEY, "slothmore.showNonRunnable");
assert.strictEqual(api.hasRunCommand(none), false);
assert.strictEqual(api.hasRunCommand(runnable), true);
assert.strictEqual(api.hasRunCommand(picker), true);
assert.strictEqual(api.hasRunCommand(missingTool), true);
assert.strictEqual(api.hasRunCommand(gone), true);
assert.strictEqual(api.hasRunCommand(runningOdd), true);
assert.strictEqual(api.hasRunCommand(legacyErr), false);
assert.strictEqual(api.hasRunCommand(unknownFile), false);
assert.strictEqual(api.hasRunCommand(plain), true);
assert.strictEqual(api.passesRunnableFilter(none, false), false);
assert.strictEqual(api.passesRunnableFilter(none, true), true);
assert.strictEqual(api.passesRunnableFilter(picker, false), true);
assert.strictEqual(api.passesRunnableFilter(gone, false), true);

// The switch is remembered across a reload, and a later data refresh does not re-read it.
const turned = boot(undefined);
turned.api.setShow(true);
assert.strictEqual(turned.store["slothmore.showNonRunnable"], "1");
assert.strictEqual(turned.api.show, true, "in-memory flag stays on without reloading");
const reloaded = boot(turned.store["slothmore.showNonRunnable"]);
assert.strictEqual(reloaded.api.show, true);
assert.strictEqual(boot("0").api.show, false);
assert.strictEqual(boot("").api.show, false);
assert.strictEqual(boot("nope").api.show, false);

console.log("all visibility checks passed");
