"""Collapsible cards and watched-folder sections in the main window (static UI + helper behaviour)."""
import shutil
import subprocess
import unittest
from pathlib import Path

from support import LiveServer, server

HERE = Path(__file__).resolve().parent


@unittest.skipUnless(shutil.which("node"), "node not installed")
class FoldBehaviourTests(unittest.TestCase):
    def test_helpers(self):
        out = subprocess.run(["node", str(HERE / "fold_check.js")], capture_output=True, text=True, timeout=60)
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        self.assertIn("all fold checks passed", out.stdout)


class FoldStaticTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.js = (server.STATIC / "app.js").read_text()
        cls.css = (server.STATIC / "app.css").read_text()
        cls.html = (server.STATIC / "index.html").read_text()

    def test_fold_all_control_next_to_filters(self):
        bar = self.html.split('<div class="chips-bar">')[1].split('<div id="sections"')[0]
        self.assertIn('id="chips"', bar)
        self.assertIn('id="foldAll"', bar)
        self.assertIn('id="showIdle"', bar)
        self.assertIn('type="button"', self.html.split('id="foldAll"')[0].rsplit("<button", 1)[1])
        self.assertIn("Cards start collapsed", self.js)

    def test_state_saved_in_local_storage(self):
        self.assertIn('const FOLD_KEY = "slothmore.collapsed"', self.js)
        self.assertIn("localStorage.setItem(FOLD_KEY", self.js)
        self.assertIn("return v !== 0 && v !== false", self.js)
        self.assertIn("clickTogglesCard(e.target)", self.js)

    def test_toggles_are_accessible_buttons(self):
        self.assertIn('class="fold-btn" data-fold-', self.js)
        self.assertIn('aria-expanded="\' + open + \'"', self.js)
        for attr in ("data-fold-card", "data-fold-folder", "data-fold-head"):
            self.assertIn(attr, self.js)
        self.assertIn('foldBtn("folder", "pinned"', self.js)
        self.assertIn('"watch:" + w.raw', self.js)

    def test_folded_card_keeps_name_state_and_action(self):
        self.assertIn("function collapsedCardHtml", self.js)
        self.assertIn("primaryActionHtml(it)", self.js)
        self.assertIn(".card.collapsed.running h3{color:var(--run)}", self.css)

    def test_motion_is_subtle_and_optional(self):
        self.assertIn("@keyframes fold-in", self.css)
        reduced = self.css.split("@media (prefers-reduced-motion:reduce){")[1].split("\n}")[0]
        self.assertIn("animation:none", reduced)
        self.assertIn("transition:none", reduced)
        self.assertNotRegex(self.css, r"font-style\s*:\s*(italic|oblique)")


class FoldServedTests(unittest.TestCase):
    def test_dashboard_serves_fold_ui(self):
        srv = LiveServer()
        try:
            code, _, body = srv.request("/", auth="cookie")
            self.assertEqual(code, 200)
            self.assertIn(b'id="foldAll"', body)
        finally:
            srv.close()
