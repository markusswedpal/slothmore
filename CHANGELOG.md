# Changelog

## 0.2.10 (2026-12-18)

### Changed
- **Menu bar performance.** On the **All** tab, the performance card is now one compact row: CPU with a short sparkline, memory and the Healthy / Busy / Caution pill. Click it, or select **Perf**, to see the per-server details, which now live only on the **Perf** tab. If performance can't be loaded, the row says so instead of showing old numbers.
- **Menu bar actions stay visible.** Project actions load as soon as the project list arrives, without waiting for port and model discovery, and the tabs, rows and footer no longer get rebuilt on every poll, so focus and scroll position stay put. The footer wraps and, in narrow panels, drops keyboard hints and icons so the buttons stay on screen. Pressing Enter on a focused button activates that button. Lighter muted text, a visible keyboard focus outline, and tabs that scroll sideways.
- **Dashboard refreshes.** Only the section on screen is redrawn, and hidden tabs and background windows are skipped. Overview panels, charts and tables are only replaced when their content changes, so focus and scrolled tables are kept.
- **Dashboard tabs.** Sections in the main area no longer shrink, so the tab row and panels keep their height instead of being squeezed.
- **Search.** Typing in **Search projects** shows the filtered list in Projects, from any section.
- **Narrow windows.** Below 760 px the sidebar becomes one row of sections that scrolls sideways, and the current section is scrolled into view. Chart tooltips on the first and last days stay inside the chart. Overview stat cards are real buttons and can be reached with the keyboard.

## 0.2.9 (2026-12-18)

### Changed
- **Runnable folders by default.** The Projects view hides folders with no detected run command (the cards that say "No run command found"). **Show folders with no run command**, next to the type filters, reveals them and shows how many are hidden. The switch is remembered in the browser and stays as you set it when the list refreshes. Folders with a picker or a missing tool stay visible. Pins whose path is gone stay visible so they can be removed.
- **Cards start collapsed.** A project card opens as one row: the name (green when running), the status, and Stop, Install and run, Start or Run. Click the card to expand it, and click it again to collapse it. The row’s button does not toggle the card. Expanded cards are remembered. **Expand all** opens the cards on screen.

### Added
- **Performance.** The dashboard has a Performance section, and the menu bar panel has a compact card (also on the Perf tab), for servers Slothmore is running: CPU, memory, a load bar, a sparkline of the last two minutes, a Healthy / Busy / Caution pill, port state and uptime. Samples are taken on the server every two seconds (`GET /api/perf`). When nothing is running, the card says so.

## 0.2.8 (2026-12-05)

### Changed
- **Sticky sidebar.** The full-window dashboard no longer scrolls as one page. The side navigation stays in place at full height, and only the main content area scrolls.
- **Fluid width.** The dashboard fills the window width, with no fixed or minimum width that causes a horizontal scrollbar. Cards, stat tiles and the overview grid reflow as the window gets narrower. Settings rows still use a comfortable maximum width for reading.

## 0.2.7 (2026-12-04)

### Added
- **Run with Slothmore in Finder.** A Finder Quick Action: right-click a folder or file, then **Quick Actions → Run with Slothmore**. Slothmore adds it to **Pinned** (unless a watched folder already lists it) and starts it the same way the card's **Run** button does. No browser tab opens. If the server isn't running, it is started in the background first. A notification confirms the start; if it's already running you're told so.
  - A folder runs as a project. `package.json`, `pyproject.toml`, `Makefile`, `Cargo.toml`, `go.mod` and similar files run their folder. A compose file runs **docker compose up**. Scripts and pages (`.py`, `.sh`, `.js`, `.mjs`, `.cjs`, `.html`) run on their own, except an `index.html` next to a `package.json`, which runs the project.
  - Anything else (a text file, a photo, an empty folder) gets a clear "Nothing to run here" alert and is not added.
  - Install it with `slothmore finder --install` or the switch in **Settings → General**; remove it with `slothmore finder --uninstall`; check with `slothmore finder --status`. `slothmore finder run PATH…` does the same from Terminal. The Quick Action is a small Automator workflow in `~/Library/Services` and calls the `slothmore` command, so nothing stays resident.
- **Dashboard layout.** The full window has a sidebar (Overview, Projects, Running, Groups, Ports, Models, Settings) with counts, and each section has tabs:
  - **Overview → Summary:** stat cards (projects, running now, runs this week against last week, failed runs), a 14-day runs chart from your real run history, **Running now** and recent runs.
  - **Overview → Activity:** every recent run with its project, trigger (manual, Finder, restart…), status, duration and port.
  - **Running:** Now and Output. **Ports:** All, Ours and Web. **Models:** Servers and Agents.
  - **Settings:** General (menu bar icon, Finder action, model servers, coding agents), Notifications, Shortcuts and About, with switches.
  - The chosen section and tab are remembered across reloads.
- **`GET /api/overview`** returns the numbers behind the Overview tab. **`/api/finder`** and **`/api/finder/run`** back the Finder action (token and same-origin required, like every other API).

### Changed
- **New icons.** Interface icons come from the dooicons set (stroke, 24 × 24, follow the text colour). They are bundled in the app (`static/doo-icons.js`, sources in `static/icons/doo/`), so nothing is loaded from the internet and the Content Security Policy is unchanged.
- **Menu bar quick panel.** Tabs at the top (All, Running, Projects, Ports) with live counts, section icons, icon buttons for Open and Restart, and a footer with icons. A tab other than All shows its full list. The chosen tab is remembered.
- Fonts and colours are unchanged from 0.2.6: system sans for text, JetBrains Mono for paths, commands and numbers, near-black background, white accents, green only for running, no italics.

## 0.2.6 (2026-11-29)

### Changed
- **Dark Scandinavian look.** The dashboard and the menu bar quick panel use a near-black background (#0B0B0C) with flat, slightly raised surfaces and thin dividers. Primary text is white and secondary text is grey. The cyan accents, glows, gradients, background grid and blur are gone; primary buttons are white with black text, and other buttons are quiet outlines.
- **Green means running.** Green (#3DDC84) is used only for things that are running: the name and status on a running card (which also gets a faint green border), names in **Running now**, the dots, running rows in the quick panel and the terminal's running state.
- **Calmer quick panel.** Taller rows with thin dividers, small grey section labels, a filled green dot for running and a grey ring for stopped, names aligned under each other, action buttons the same size and lined up on the right, and a footer that fits the 420 px panel.
- **One sans font.** Interface text uses the system font (SF Pro on macOS, Inter or another sans elsewhere) with fewer weights. JetBrains Mono is kept for paths, commands, ports and the terminal.
- **No italics.** Hints, status lines and descriptions are upright, the italic font file is removed, and `*emphasis*` in READMEs is shown upright.
- **Black-and-white icons.** The sloth mark, app icons and favicons inside the app are pure greyscale on #0B0B0C. The menu bar icon stays a template image, so macOS tints it for light and dark menu bars. The "server not running" screen in the quick panel uses the same colours.

### Added
- **Collapsible cards.** Each card has a chevron (or click the header) to fold it into one row: the folder icon, the name (green when running), its status and one button: **Stop** when running, **Install and run** when dependencies are missing, otherwise **Start** or **Run**. Expanded cards are unchanged.
- **Collapsible folders.** Each watched folder and **Pinned** can be folded into a single bar showing the number of projects and how many are running.
- **Collapse all / Expand all** next to the type filters. Collapse all folds the cards shown; Expand all opens every card and folder.
- What you fold is remembered in the browser across reloads. New cards start expanded. The toggles are buttons with `aria-expanded`, and the short animation is skipped when the system asks for reduced motion.

## 0.2.5 (2026-11-27)

### Added
- **Docker Compose projects.** A folder with `compose.yaml`, `compose.yml`, `docker-compose.yaml` or `docker-compose.yml` gets a **Compose** card. **Start** runs `docker compose up --remove-orphans` attached, so container logs stream into the output panel. **Stop** sends Ctrl+C so the containers stop gracefully, then runs `docker compose down --remove-orphans` so nothing keeps running (volumes are kept). **Restart** stops and starts without `down`.
- **Ports from the compose file.** The card lists the services and their published host ports (short and long syntax, `127.0.0.1:` and IPv6 bindings, ranges, `${VAR:-default}` with `.env`). **Open** uses the first web-looking port and skips database and cache ports; links for every published port show while it runs. All published ports are checked before Start.
- **Compose as a second choice.** When a folder has a compose file and a clear dev command (for example `npm run dev`, `make dev`, `python app.py`, `go run .`), that command stays the default and **docker compose up** is added to the card's picker. Compose now wins over the weaker fallbacks (shell scripts, entry files, static pages, loose `.py` files, script pickers).
- **Docker filter** in the dashboard's type chips.

### Changed
- **Clear message when Docker isn't there.** Start checks the daemon first and shows "Docker isn't running. Start Docker Desktop, OrbStack or Colima, then try again." instead of a failed run. A missing `docker` CLI shows "Docker isn't installed or isn't on PATH" on the card; the CLI is also found in the usual Docker Desktop, OrbStack, Homebrew and Rancher Desktop folders when the login item's PATH is shorter. Without the compose plugin, a standalone `docker-compose` is used.
- The compose file is no longer passed with `-f`, so `compose.override.yaml` is merged the same way as in Terminal.
- Compose runs with its interactive key menu and progress animations turned off, so the log stays readable.

### Fixed
- A second **Install and run** click that arrived while the first install was running could get "Stop it first, then install." instead of "Install and run is already in progress." (the flaky `test_duplicate_click_rejected`).

## 0.2.4 (2026-11-27)

### Added
- **Empty quick panel.** On a fresh install, with no watched or pinned folders, the menu bar panel no longer shows only "Nothing running" and an empty Quick start. It shows a short "No folders yet" message (with the sloth mark) and three buttons: **Add folder to watch** (a folder whose subfolders are projects), **Add single project** (one folder = one project), and **Open full window**.
- From the panel, the add buttons open a native macOS folder picker (NSOpenPanel). The panel stays open while you pick, then adds the folder through the same APIs as the full dashboard. In a browser tab at `/compact`, or if the picker isn't available, the buttons open the full window on its add-folder dialog (`/?add=watch` or `/?add=pin`).
- **Open full window** is a clearer button in the panel footer (still ⌘O), not only a small "Full view" label.

## 0.2.3 (2026-11-27)

### Added
- **Install and run.** When a Node or Python project is missing its dependencies, the card still has **Install**, and now also **Install and run**. That runs the same install as **Install** (output in the terminal and in history), and only if it exits 0 starts the project the same way **Start** would, including saved args, the chosen script, and the usual port check. If the install fails, the project is left stopped. The work happens on the server, so it still finishes if you close the browser. A second click while it is already in progress is rejected; the first one keeps going. The menu bar quick panel's **Quick start** uses the same chain when dependencies are missing.

## 0.2.2 (2026-11-26)

### Fixed
- **Menu bar helper crashed when the quick panel opened** (`OC_PythonException: cannot call block without a signature`, seen with Homebrew Python 3.15 and pyobjc 13.1). The panel called WebKit's navigation `decisionHandler` block from Python. The navigation policy now runs in `webView:didStartProvisionalNavigation:` and stops anything that isn't this Slothmore server (other http(s) pages still open in the browser), so Python never calls an Objective-C block. The "server is starting" retry uses `performSelector:afterDelay:` instead of a timer block.
- The `ObjCPointerWarning` about `CGColor` is gone. The window and web view are transparent and `compact.css` draws the rounded dark card and its border; the native side only clips the corners.
- Every callback from Cocoa into Python (web view and window delegates, the icon click, event monitors) catches errors. An error logs its traceback to `~/.slothmore/menubar.log`, turns the panel off for the session and gives the icon its classic menu back, with a notification, instead of terminating the helper.
- Optional AppKit/WebKit calls are checked with `respondsToSelector:` first; `NSApplication.activate` is used on macOS 14+.
- The quick panel module is loaded once per process, so its Objective-C classes are never defined twice.

### Added
- **Crash guard.** Before the panel is shown for the first time the helper writes `~/.slothmore/menubar.state`, and clears it once the first page has loaded. If the helper dies in between, the LaunchAgent restart starts with the classic menu instead of crash-looping. The panel stays off for that version until `slothmore menubar --reset-panel` (which also restarts the login item) or the next upgrade. `slothmore menubar --status` shows the panel state.
- `--classic` and `--hotkey` given together with `slothmore menubar --install-login` are now kept in the login item (`SLOTHMORE_MENUBAR_CLASSIC`, `SLOTHMORE_HOTKEY`).

## 0.2.1 (2026-11-26)

### Added
- **Custom icon.** The sloth mark is used for the web app (including a maskable icon), the favicon, the sidebar, the sign-in page, the README, and the macOS menu bar (a template image that follows light and dark appearance).
- **`slothmore menubar`** starts the macOS menu bar icon. It reads the port from `~/.slothmore/server.json` and the token from `~/.slothmore/token`. When the server is not running it shows "Slothmore is not running" with a **Start Slothmore** item.
- **`slothmore menubar --install-login` / `--uninstall-login` / `--status`** manage a LaunchAgent (`~/Library/LaunchAgents/com.slothmore.menubar.plist`) that starts the icon at login (log: `~/.slothmore/menubar.log`). The dashboard has a matching **Menu bar icon** button (`GET`/`POST /api/menubar`, authenticated; macOS only).
- If `rumps` is missing, the command prints how to fix it instead of a traceback.
- **Quick panel.** Clicking the menu bar icon opens a borderless, rounded, dark panel under the icon (420 pt wide, up to 600 pt tall) instead of a menu. It shows the new `/compact` page in a WKWebView: a search box that filters projects, running items and ports (Enter starts or opens the top match), **Running now** (open, restart, stop), **Quick start** (pinned and recently run first), **Ports** (process, PID, ports; multi-port processes expand; Stop asks first and uses the same safe stop as the Ports view), an **AI** summary (local model servers and agents), and **Refresh** (⌘R), **Full view** (⌘O), **Kill all mine** and **Quit** (⌘Q). Arrow keys move, Esc closes, and so do a click outside or a second click on the icon. Right-click (or control-click) the icon for the classic menu. `--classic` or `SLOTHMORE_MENUBAR_CLASSIC=1` keeps the menu on left click, and without `pyobjc-framework-WebKit` the helper falls back to the menu by itself. An optional global shortcut (`--hotkey alt+space` or `SLOTHMORE_HOTKEY`) is off by default.
- `/compact` also works in a normal browser tab. It needs the same sign-in as the dashboard and follows the same CSP (no inline script or style).
- `POST /api/runs/stop-all` with `{"confirm": true}` stops everything Slothmore started ("Kill all mine"). Other processes are never touched.
- **Homebrew formula** installs `rumps` and pyobjc (Cocoa and WebKit) into a private venv from pinned, hash-checked wheels (`macos/requirements-menubar.txt`, installed in `post_install`, macOS only). The `slothmore` wrapper uses that venv and falls back to Homebrew's Python if it is missing.

### Changed
- The formula depends on `python@3` (the current Homebrew Python) instead of `python@3.12`.
- CI runs Python 3.12, 3.13, 3.14 and 3.15 on Ubuntu and macOS (3.15 may fail without blocking).
- Tests resolve their temporary folders, which fixes four README-open tests on macOS where `/var` is a symlink to `/private/var`.

## 0.2.0

Security hardening after a code review.

### Added
- **Access token.** On first start Slothmore writes a random token to `~/.slothmore/token` (mode 0600). Opening `http://127.0.0.1:7777/?token=…` sets an HttpOnly, SameSite=Strict cookie and redirects to strip the token from the address bar. Every `/api/*` request, including the live output stream, needs the cookie or an `Authorization: Bearer <token>` header. The token survives restarts, so an installed web app stays signed in. The Host and Origin checks from 0.1.0 still apply.
- `slothmore open` opens a running dashboard signed in (for `brew services` users), and `slothmore url` prints the signed-in address. `slothmore --reset-token` makes a new token and signs out every browser.
- Starting `slothmore` while it is already running prints the signed-in address (and opens it) instead of failing with "Address already in use".
- A sign-in page for browsers without the cookie.
- **App log.** Events go to `~/.slothmore/slothmore.log` (rotating, 1 MB × 3, mode 0600) and to stderr when you run it in a terminal. `--log-level` and `SLOTHMORE_LOG_LEVEL` set the level (default `info`). The access token and stored env values are redacted. Unexpected errors return a generic `internal error` to the client; the traceback stays in the log. The launchd login item writes stdout/stderr to `~/.slothmore/service.log` so it does not share the app log file.
- **Ports view.** A sidebar entry lists every TCP port in LISTEN on the machine (process, PID, user, address, and the project folder when it can tell). Likely HTTP ports get an Open link. Stop appears only for processes you own, asks for confirmation, and re-checks PID, command and start time just before signalling. Slothmore's own port is marked and cannot be stopped from the list. The listing uses `lsof` or `ss`, never a shell.
- Tests: stdlib `unittest` with fixture folders for all 16 detection rules (plus AI projects), auth, env redaction, file permissions, request validation and CSP; Node checks for the README renderer. GitHub Actions runs them on Ubuntu and macOS with Python 3.12.
- `slothmore.json` remains the override file; `launcher.json` still works.

### Changed
- **Env values are no longer sent with the item list.** `/api/items` returns key names and a `has_value` flag. **Reveal & Edit** fetches values from `/api/items/<id>/env`. Saving keeps any value the browser never received (a bare `KEY` line or a `null` value means "keep").
- **Private files.** `~/.slothmore` is 0700; `config.json`, the token, run logs and history are 0600. Permissions of files from older versions are fixed at startup.
- **README viewer.** Remote images show a "Load image" button and are fetched only after a click (https only, no referrer). Rendering is capped at 200 KB with a notice, and blockquotes and lists at 8 levels of nesting. Inline parsing is now linear: 240 KB of repeated `![a` renders in about 30 ms instead of about 24 seconds.
- **Content-Security-Policy.** Inline JavaScript and CSS moved to `static/app.js` and `static/app.css`. Every response sends `script-src 'self'` (no inline scripts) and `frame-ancestors 'none'`; see the README for the full policy.
- A malformed `Content-Length` now returns 400 (was 500), and bodies over 1 MB return 413.
- Service logs no longer contain the token: when stdout is not a terminal, Slothmore prints the plain address and suggests `slothmore open`.
- Web app manifest colours match the dark UI (`#070B10`).
- **README Open.** On macOS, Open uses `open -t` so an extensionless executable README from an untrusted repo cannot launch in Terminal. On Linux, Open uses `xdg-open` only for known text extensions (`.md`, `.markdown`, `.rst`, `.txt`); otherwise it is refused. Show in folder opens the containing folder. The file path is never passed through a shell.
- **Stopping an AI model server.** Right before sending a stop signal (or running a CLI stop such as `lms server stop`), Slothmore re-probes the port, re-resolves the listening PID, and confirms it is the same process (command and start time). If the process has been replaced, it refuses and asks you to refresh.
- **Live output stream.** SSE socket writes (output chunks, pings and the exit event) happen after the run lock is released, so a slow client cannot stall other work on that run.

## 0.1.0

First public release.
