"""0.2.7: Finder "Run with Slothmore" (target detection, API, Quick Action bundle), /api/overview and the dashboard shell."""
import json
import plistlib
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from support import LiveServer, TMP, make_tree, server


def fixtures():
    base = Path(tempfile.mkdtemp(prefix="finder-", dir=str(TMP)))
    make_tree(base / "site", {"index.html": "<h1>x</h1>"})
    make_tree(base / "vite", {"index.html": "<div id=app></div>", "package.json": json.dumps({"scripts": {"dev": "vite"}})})
    make_tree(base / "api", {"server.py": "print('hi')\n"})
    make_tree(base / "stack", {"docker-compose.yml": "services:\n  web:\n    image: nginx\n    ports:\n      - '8080:80'\n"})
    make_tree(base / "junk", {"notes.txt": "hello", "photo.jpg": "x"})
    make_tree(base / "empty", {})
    return base


class FakeRun:
    """Stands in for a live Run: alive, every other attribute empty."""
    alive = True

    def prompt(self):
        return None

    def __getattr__(self, name):
        return None


class FinderTargetTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = fixtures()

    def test_folder_is_its_own_target(self):
        self.assertEqual(server.finder_target(str(self.base / "site")), (self.base / "site", None))

    def test_entry_files_run_themselves(self):
        for rel in ("site/index.html", "api/server.py"):
            self.assertEqual(server.finder_target(str(self.base / rel)), (self.base / rel, None), rel)

    def test_index_html_in_a_node_project_runs_the_project(self):
        self.assertEqual(server.finder_target(str(self.base / "vite/index.html")), (self.base / "vite", None))

    def test_project_files_run_their_folder(self):
        self.assertEqual(server.finder_target(str(self.base / "vite/package.json")), (self.base / "vite", None))

    def test_compose_file_picks_compose(self):
        self.assertEqual(server.finder_target(str(self.base / "stack/docker-compose.yml")),
                         (self.base / "stack", server.COMPOSE_CHOICE))

    def test_random_file_is_nothing_to_run(self):
        for rel in ("junk/notes.txt", "junk/photo.jpg"):
            with self.assertRaises(server.ApiError) as cm:
                server.finder_target(str(self.base / rel))
            self.assertEqual(cm.exception.status, 422)
            self.assertEqual(cm.exception.payload["error"], "nothing_to_run")
            self.assertIn("Nothing to run here", cm.exception.payload["detail"])

    def test_bad_paths(self):
        for p, code in (("", 400), (str(self.base / "missing"), 404)):
            with self.assertRaises(server.ApiError) as cm:
                server.finder_target(p)
            self.assertEqual(cm.exception.status, code, p)


class FinderApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = fixtures()
        cls.srv = LiveServer()

    @classmethod
    def tearDownClass(cls):
        cls.srv.close()

    def run_path(self, p, **kw):
        code, _, body = self.srv.request("/api/finder/run", "POST", {"path": str(p)}, **kw)
        return code, json.loads(body or b"{}")

    def test_requires_token(self):
        code, _ = self.run_path(self.base / "site", auth=None)
        self.assertEqual(code, 401)

    def test_requires_same_origin(self):
        code, _, _ = self.srv.request("/api/finder/run", "POST", {"path": str(self.base / "site")},
                                      headers={"Origin": "http://evil.example"})
        self.assertEqual(code, 403)

    def test_nothing_to_run_is_422_and_not_pinned(self):
        for p in (self.base / "junk" / "notes.txt", self.base / "empty"):
            code, data = self.run_path(p)
            self.assertEqual(code, 422, p)
            self.assertEqual(data["error"], "nothing_to_run")
        pinned = server.load_config()["pinned"]
        self.assertNotIn(str(self.base / "empty"), pinned)
        self.assertNotIn(str(self.base / "junk" / "notes.txt"), pinned)

    def test_adds_and_starts_like_run_then_reports_already_running(self):
        target = self.base / "api" / "server.py"
        started = []

        def fake_start(it, body=None, **kw):
            started.append((it["id"], kw.get("trigger")))
            server.RUNS[it["id"]] = FakeRun()

        with mock.patch("server.start_run", side_effect=fake_start), mock.patch.dict(server.RUNS, {}, clear=True):
            code, data = self.run_path(target)
            self.assertEqual(code, 200, data)
            self.assertEqual(data["status"], "started")
            self.assertTrue(data["added"])
            self.assertEqual(started, [(server.item_id(str(target)), "finder")])
            self.assertIn(str(target), server.load_config()["pinned"])
            code, data = self.run_path(target)
            self.assertEqual(code, 200)
            self.assertEqual(data["status"], "already_running")
            self.assertEqual(len(started), 1)

    def test_status_endpoint(self):
        code, _, body = self.srv.request("/api/finder")
        self.assertEqual(code, 200)
        d = json.loads(body)
        self.assertEqual(d["name"], "Run with Slothmore")
        self.assertIn("installed", d)

    def test_toggle_needs_bool(self):
        code, _, _ = self.srv.request("/api/finder", "POST", {"enabled": "yes"})
        self.assertEqual(code, 400)


class WorkflowBundleTests(unittest.TestCase):
    def test_bundle_plists(self):
        files = server.finder_workflow_files(["/opt/homebrew/bin/slothmore"])
        info = plistlib.loads(files["Contents/Info.plist"])
        svc = info["NSServices"][0]
        self.assertEqual(svc["NSMenuItem"]["default"], "Run with Slothmore")
        self.assertEqual(svc["NSMessage"], "runWorkflowAsService")
        self.assertEqual(svc["NSSendFileTypes"], ["public.item"])
        self.assertEqual(svc["NSRequiredContext"]["NSApplicationIdentifier"], "com.apple.finder")
        wf = plistlib.loads(files["Contents/document.wflow"])
        meta = wf["workflowMetaData"]
        self.assertEqual(meta["workflowTypeIdentifier"], "com.apple.Automator.servicesMenu")
        self.assertEqual(meta["serviceInputTypeIdentifier"], "com.apple.Automator.fileSystemObject")
        params = wf["actions"][0]["action"]["ActionParameters"]
        self.assertEqual(params["inputMethod"], 1)  # selected items arrive as arguments
        self.assertIn("exec /opt/homebrew/bin/slothmore finder run --notify -- \"$@\"", params["COMMAND_STRING"])
        self.assertNotIn("--open", params["COMMAND_STRING"])  # same as the Run button: no browser tab

    def test_script_quotes_paths(self):
        script = server.finder_shell_script(["/Users/me/My Apps/slothmore"])
        self.assertIn("'/Users/me/My Apps/slothmore'", script)

    def test_install_and_uninstall_to_a_folder(self):
        dest = Path(tempfile.mkdtemp(dir=str(TMP)))
        s = server.install_finder_action(dest=str(dest), argv=["/bin/slothmore"])
        self.assertTrue(s["installed"])
        self.assertTrue((dest / "Run with Slothmore.workflow" / "Contents" / "document.wflow").is_file())
        self.assertFalse(server.uninstall_finder_action(dest=str(dest))["installed"])

    def test_install_without_macos_is_a_clear_error(self):
        with mock.patch.object(server, "IS_MAC", False):
            with self.assertRaises(server.ApiError) as cm:
                server.install_finder_action()
        self.assertEqual(cm.exception.status, 409)

    def test_cli_status_and_messages(self):
        self.assertEqual(server.finder_message({"name": "web", "status": "started", "added": True}, "http://localhost:3000"),
                         "Started web at http://localhost:3000. Added to Pinned.")
        self.assertIn("already running", server.finder_message({"name": "web", "status": "already_running"}))


class OverviewTests(unittest.TestCase):
    def test_counts_activity_and_recent_come_from_history(self):
        now = time.time()
        iid = "abcdef0123"
        hist = [
            {"run_id": "%d-1" % int((now - 3600) * 1000), "started": now - 3600, "ended": now - 3500, "duration": 100,
             "status": "finished", "exit_code": 0, "trigger": "manual", "port": 3000},
            {"run_id": "%d-2" % int((now - 60) * 1000), "started": now - 60, "ended": now - 50, "duration": 10,
             "status": "failed", "exit_code": 1, "trigger": "finder"},
            {"run_id": "%d-3" % int((now - 9 * 86400) * 1000), "started": now - 9 * 86400, "ended": now - 9 * 86400 + 5,
             "duration": 5, "status": "finished", "exit_code": 0, "trigger": "manual"},
        ]
        items = [{"id": iid, "name": "web", "kind": "Node", "startable": True, "running": False, "source": "pinned"}]
        with mock.patch("server.load_history", side_effect=lambda i: list(hist) if i == iid else []):
            d = server.overview_data(items=items, now=now)
        self.assertEqual(d["version"], server.__version__)
        self.assertEqual(d["counts"]["projects"], 1)
        self.assertEqual(len(d["activity"]["days"]), 14)
        self.assertEqual(sum(x["runs"] for x in d["activity"]["days"]), 3)
        self.assertEqual(d["activity"]["week"], 2)
        self.assertEqual(d["activity"]["prev_week"], 1)
        self.assertEqual([r["trigger"] for r in d["recent"]], ["finder", "manual", "manual"])
        self.assertEqual(d["recent"][0]["name"], "web")

    def test_endpoint_requires_token(self):
        srv = LiveServer()
        try:
            self.assertEqual(srv.request("/api/overview", auth=None)[0], 401)
            code, _, body = srv.request("/api/overview")
            self.assertEqual(code, 200)
            self.assertIn("activity", json.loads(body))
        finally:
            srv.close()


class DashboardShellTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = (server.STATIC / "index.html").read_text()
        cls.compact = (server.STATIC / "compact.html").read_text()

    def test_icons_load_before_app_scripts(self):
        self.assertLess(self.html.index('src="/doo-icons.js"'), self.html.index('src="/app.js"'))
        self.assertLess(self.html.index('src="/app.js"'), self.html.index('src="/dash.js"'))
        self.assertLess(self.compact.index('src="/doo-icons.js"'), self.compact.index('src="/compact.js"'))

    def test_icons_are_vendored_not_fetched(self):
        js = (server.STATIC / "doo-icons.js").read_text()
        for name in ("grid-dashboard-01", "folder-default", "play-small", "settings-01", "mac-finder"):
            self.assertIn('"%s"' % name, js)
        for f in ("doo-icons.js", "dash.js", "dash.css", "compact.js", "app.js"):
            self.assertNotIn("dooicons.vercel.app", (server.STATIC / f).read_text(), f)
        self.assertTrue((server.STATIC / "icons" / "doo" / "NOTES.md").is_file())

    def test_sidebar_sections_and_tabs(self):
        for view in ("overview", "projects", "running", "performance", "groups", "ports", "models", "settings"):
            self.assertIn('data-view="%s"' % view, self.html)
        dash = (server.STATIC / "dash.js").read_text()
        for tab in ('"summary"', '"activity"', '"general"', '"notifications"'):
            self.assertIn(tab, dash)
        self.assertIn('id="swFinder"', self.html)
        self.assertIn('/api/finder', dash)

    def test_existing_ids_kept(self):
        for i in ("nav", "groupNav", "sections", "chips", "foldAll", "term", "out", "runningList", "portsPanel",
                  "aiPanel", "notifBtn", "menubarBtn", "serverInfo", "q", "addBtn", "watchBtn", "drop"):
            self.assertIn('id="%s"' % i, self.html, i)

    def test_dash_css_keeps_palette(self):
        css = (server.STATIC / "dash.css").read_text()
        self.assertNotRegex(css, r"font-style\s*:\s*(italic|oblique)")
        self.assertIn("var(--run)", css)
        self.assertNotRegex(css, r"#(7b61ff|8b5cf6|6d28d9|f97316)", "no purple or orange from the concepts")


    def test_shell_keeps_the_sidebar_and_fills_the_window(self):
        css = (server.STATIC / "dash.css").read_text()
        self.assertIn("position:sticky", css)
        self.assertIn(".app{display:grid;grid-template-columns:240px minmax(0,1fr)", css)
        self.assertIn("height:100%", css)
        self.assertIn("overflow:hidden", css)
        self.assertRegex(css, r"\.main\{[^}]*overflow-y:\s*auto")
        self.assertRegex(css, r"\.main\{[^}]*width:\s*100%")
        self.assertNotIn("max-width:1500px", css)
        self.assertNotIn("min-height:100vh", css)
        # sidebar stays a column until a very narrow window; at 900px it is still sticky
        self.assertIn("@media (max-width:760px)", css)
        self.assertIn("@media (max-width:1100px)", css)



if __name__ == "__main__":
    unittest.main()
