"""Runnable-only project list, and the switch that reveals folders with no run command."""
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from support import make_tree, server

HERE = Path(__file__).resolve().parent


@unittest.skipUnless(shutil.which("node"), "node not installed")
class RunnableFilterBehaviourTests(unittest.TestCase):
    def test_helpers(self):
        out = subprocess.run(["node", str(HERE / "visibility_check.js")], capture_output=True, text=True, timeout=60)
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        self.assertIn("all visibility checks passed", out.stdout)


class RunnableFilterStaticTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.js = (server.STATIC / "app.js").read_text()
        cls.html = (server.STATIC / "index.html").read_text()
        cls.dash = (server.STATIC / "dash.js").read_text()
        cls.css = (server.STATIC / "dash.css").read_text()

    def test_toggle_sits_with_the_project_filters(self):
        bar = self.html.split('<div class="chips-bar">')[1].split('<div id="sections"')[0]
        self.assertIn('id="showIdle"', bar)
        self.assertIn('id="showIdleCount"', bar)
        self.assertIn('aria-pressed="false"', bar)
        self.assertIn("Show folders with no run command", bar)
        self.assertLess(bar.index('id="showIdle"'), bar.index('id="foldAll"'))

    def test_choice_is_remembered_and_not_reset_on_refresh(self):
        self.assertIn('const SHOW_IDLE_KEY = "slothmore.showNonRunnable"', self.js)
        self.assertIn("localStorage.setItem(SHOW_IDLE_KEY", self.js)
        self.assertIn("function passesRunnableFilter", self.js)
        # applyListing replaces the items. It must not reload the switch.
        listing = self.js.split("function applyListing")[1].split("async function refresh")[0]
        self.assertNotIn("showNonRunnable", listing)
        self.assertIn("passesRunnableFilter(it, showNonRunnable)", self.js)
        self.assertIn('t.id === "showIdle"', self.js)

    def test_projects_are_a_single_column_of_rows(self):
        self.assertIn(".view[data-view=\"projects\"] .grid{grid-template-columns:minmax(0,1fr);gap:8px}", self.css)
        self.assertIn("Cards start collapsed", self.dash)


class DetectedFlagTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="vis-")).resolve()
        server.SCAN_CACHE.update(key=None, at=0, items=None)

    def test_watch_and_pins_report_detected(self):
        work = make_tree(self.tmp / "work", {
            "shop-web/package.json": json.dumps({"scripts": {"start": "node server.js"}}),
            "shop-web/server.js": "console.log(1)\n",
            "api/app.py": "from flask import Flask\napp = Flask(__name__)\n",
            "scratch/todo.txt": "not a project\n",
            "lint-only/package.json": json.dumps({"scripts": {"lint": "eslint ."}}),
        })
        notes = make_tree(self.tmp / "meeting-notes", {"notes.txt": "agenda\n"})
        gone = self.tmp / "missing-pin"
        cfg = {
            "watch": [str(work)],
            "pinned": [str(notes), str(gone)],
            "watch_opts": {},
            "prefs": {},
        }
        pubs = [server.public(it) for it in server.build_items(cfg)]
        by = {}
        for p in pubs:
            by.setdefault(p["folder"], []).append(p)

        self.assertTrue(by["shop-web"][0]["detected"])
        self.assertEqual(by["shop-web"][0]["source"], "watch")
        self.assertTrue(by["api"][0]["detected"])
        self.assertTrue(by["lint-only"][0]["detected"])
        self.assertTrue(by["lint-only"][0]["needs_choice"])

        scratch = by["scratch"][0]
        self.assertEqual(scratch["source"], "watch")
        self.assertFalse(scratch["detected"])
        self.assertIn("No run command found", scratch["error"])

        pinned = by["meeting-notes"][0]
        self.assertEqual(pinned["source"], "pinned")
        self.assertFalse(pinned["detected"])
        self.assertIn("No run command found", pinned["error"])

        missing = [p for p in pubs if p["kind"] == "Missing"]
        self.assertEqual(len(missing), 1)
        self.assertFalse(missing[0]["detected"])
        self.assertEqual(missing[0]["error"], "This path no longer exists.")
