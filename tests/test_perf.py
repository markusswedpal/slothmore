"""Live performance samples for servers Slothmore is running, and the card that draws them."""
import json
import os
import shutil
import subprocess
import tempfile
import time
import unittest
from pathlib import Path

from support import LiveServer, make_tree, server

HERE = Path(__file__).resolve().parent


class PressureTests(unittest.TestCase):
    def test_proc_stat_on_linux(self):
        if not os.path.exists("/proc/self/stat"):
            self.skipTest("no /proc")
        got = server._proc_cpu_rss(os.getpid())
        self.assertIsNotNone(got)
        cpu, rss = got
        self.assertGreaterEqual(cpu, 0)
        self.assertGreater(rss, 0)
    def test_levels(self):
        self.assertEqual(server.pressure_level(10, "listening", False), "healthy")
        self.assertEqual(server.pressure_level(44.9, "none", False), "healthy")
        self.assertEqual(server.pressure_level(45, "listening", False), "busy")
        self.assertEqual(server.pressure_level(79.9, "none", False), "busy")
        self.assertEqual(server.pressure_level(80, "listening", False), "caution")
        self.assertEqual(server.pressure_level(1, "down", False), "caution")
        self.assertEqual(server.pressure_level(1, "listening", True), "caution")
        self.assertEqual(server._worst_pressure(["healthy", "busy", "healthy"]), "busy")
        self.assertEqual(server._worst_pressure(["busy", "caution"]), "caution")
        self.assertEqual(server._worst_pressure([]), "healthy")


class HistoryTests(unittest.TestCase):
    def setUp(self):
        self._runs = dict(server.RUNS)
        server.RUNS.clear()
        server.PERF_SERIES.clear()
        server.PERF_AGG.clear()

    def tearDown(self):
        server.RUNS.clear()
        server.RUNS.update(self._runs)
        server.PERF_SERIES.clear()
        server.PERF_AGG.clear()

    def test_ring_and_snapshot(self):
        run = type("R", (), {})()
        run.item_id = "site1"
        run.name = "site"
        run.alive = True
        run.static = False
        run.detected_web = False
        run.detected_port = None
        run.port = None
        run.started_at = time.time() - 30
        run.health = {"cpu": 3.5, "rss": 4096, "procs": 1}
        run.prompt = lambda: None
        for i in range(server.PERF_KEEP + 5):
            run.health = {"cpu": float(i), "rss": 1000 + i, "procs": 1}
            server.record_perf_sample([run])
        self.assertEqual(len(server.PERF_SERIES["site1"]), server.PERF_KEEP)
        self.assertEqual(len(server.PERF_AGG), server.PERF_KEEP)
        self.assertEqual(server.PERF_SERIES["site1"][-1]["cpu"], float(server.PERF_KEEP + 4))
        server.RUNS[run.item_id] = run
        snap = server.perf_snapshot()
        self.assertFalse(snap["empty"])
        self.assertEqual(snap["servers"][0]["name"], "site")
        self.assertEqual(snap["servers"][0]["port_state"], "none")
        self.assertEqual(len(snap["servers"][0]["history"]), server.PERF_KEEP)
        self.assertEqual(snap["aggregate"]["servers"], 1)
        self.assertGreater(snap["servers"][0]["uptime"], 20)
        # A server that stops is dropped, and an empty machine reports empty.
        server.record_perf_sample([])
        self.assertEqual(server.PERF_SERIES, {})
        server.RUNS.clear()
        empty = server.perf_snapshot()
        self.assertTrue(empty["empty"])
        self.assertEqual(empty["servers"], [])
        self.assertEqual(empty["aggregate"]["history"], [])


class PerfApiTests(unittest.TestCase):
    def test_requires_auth_and_is_empty_without_runs(self):
        srv = LiveServer()
        try:
            self.assertEqual(srv.request("/api/perf", auth=None)[0], 401)
            code, _, body = srv.request("/api/perf")
            self.assertEqual(code, 200)
            data = json.loads(body)
            self.assertTrue(data["empty"])
            self.assertEqual(data["servers"], [])
            self.assertIn("memory_total", data)
        finally:
            srv.close()

    def test_a_running_script_is_sampled(self):
        srv = LiveServer()
        tmp = Path(tempfile.mkdtemp(prefix="perf-")).resolve()
        iid = None
        try:
            folder = make_tree(tmp / "nap", {"nap.py": "import time\nwhile True:\n    time.sleep(0.2)\n"})
            code, _, body = srv.request("/api/pin", "POST", {"path": str(folder)})
            self.assertEqual(code, 200, body)
            items = json.loads(srv.request("/api/items")[2])["items"]
            item = next(i for i in items if i["folder"] == "nap")
            iid = item["id"]
            code, _, body = srv.request("/api/items/%s/start" % iid, "POST", {})
            self.assertEqual(code, 200, body)
            time.sleep(0.3)
            server.sample_health()
            time.sleep(0.4)
            server.sample_health()
            data = json.loads(srv.request("/api/perf")[2])
            self.assertFalse(data["empty"])
            row = next(s for s in data["servers"] if s["id"] == iid)
            self.assertGreaterEqual(len(row["history"]), 2)
            self.assertIn(row["pressure"], ("healthy", "busy", "caution"))
            self.assertIn(row["port_state"], ("none", "starting", "listening", "down"))
            self.assertGreaterEqual(row["rss"], 0)
            self.assertIsInstance(data["aggregate"]["cpu"], (int, float))
        finally:
            if iid:
                srv.request("/api/items/%s/stop" % iid, "POST", {})
                srv.request("/api/unpin", "POST", {"id": iid})
            server.stop_all()
            srv.close()


@unittest.skipUnless(shutil.which("node"), "node not installed")
class PerfUiTests(unittest.TestCase):
    def test_card_markup(self):
        out = subprocess.run(["node", str(HERE / "perf_check.js")], capture_output=True, text=True, timeout=60)
        self.assertEqual(out.returncode, 0, out.stdout + out.stderr)
        self.assertIn("all perf ui checks passed", out.stdout)

    def test_both_views_load_the_card(self):
        html = (server.STATIC / "index.html").read_text()
        compact = (server.STATIC / "compact.html").read_text()
        dash = (server.STATIC / "dash.js").read_text()
        panel = (server.STATIC / "compact.js").read_text()
        self.assertIn('data-view="performance"', html)
        self.assertIn('id="perfPanel"', html)
        self.assertIn('src="/perf.js"', html)
        self.assertIn('href="/perf.css"', html)
        self.assertLess(html.index('src="/perf.js"'), html.index('src="/dash.js"'))
        self.assertIn('href="/perf.css"', compact)
        self.assertIn('src="/perf.js"', compact)
        self.assertLess(compact.index('src="/perf.js"'), compact.index('src="/compact.js"'))
        self.assertIn('"/api/perf"', dash)
        self.assertIn('"/api/perf"', panel)
        self.assertIn('["perf", "Perf"]', panel)
        self.assertIn("perfCardHtml", dash)
        self.assertIn("perfCardHtml", panel)
        css = (server.STATIC / "perf.css").read_text()
        self.assertNotRegex(css, r"font-style\s*:\s*(italic|oblique)")
        self.assertIn("#3DDC84", (server.STATIC / "perf.js").read_text())
