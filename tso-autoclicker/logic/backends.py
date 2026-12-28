import base64
import ctypes
import glob
import json
import os
import shutil
import subprocess
import threading
import time
import urllib.error
import urllib.request

import cv2
import numpy as np
import pyautogui
from websockets.sync.client import connect as ws_connect


DEFAULT_TSO_URL = "https://www.thesettlersonline.pl/pl/strona-g%C5%82%C3%B3wna"
PINKY_EXT_ID = "eijmklfnehnnkbfcoabieogaomookbna"
PINKY_STORE_URL = f"https://chromewebstore.google.com/detail/pinky/{PINKY_EXT_ID}"

# --- DirectInput Win32 structures for reliable key presses in Unity WebGL (Desktop mode) ---
_PUL = ctypes.POINTER(ctypes.c_ulong)


class _KeyBdInput(ctypes.Structure):
    _fields_ = [
        ("wVk", ctypes.c_ushort),
        ("wScan", ctypes.c_ushort),
        ("dwFlags", ctypes.c_ulong),
        ("time", ctypes.c_ulong),
        ("dwExtraInfo", _PUL),
    ]


class _HardwareInput(ctypes.Structure):
    _fields_ = [
        ("uMsg", ctypes.c_ulong),
        ("wParamL", ctypes.c_short),
        ("wParamH", ctypes.c_ushort),
    ]


class _MouseInput(ctypes.Structure):
    _fields_ = [
        ("dx", ctypes.c_long),
        ("dy", ctypes.c_long),
        ("mouseData", ctypes.c_ulong),
        ("dwFlags", ctypes.c_ulong),
        ("time", ctypes.c_ulong),
        ("dwExtraInfo", _PUL),
    ]


class _InputI(ctypes.Union):
    _fields_ = [("ki", _KeyBdInput), ("mi", _MouseInput), ("hi", _HardwareInput)]


class _Input(ctypes.Structure):
    _fields_ = [("type", ctypes.c_ulong), ("ii", _InputI)]


_DIGIT_SCAN_CODES = {
    "1": 0x02, "2": 0x03, "3": 0x04, "4": 0x05, "5": 0x06,
    "6": 0x07, "7": 0x08, "8": 0x09, "9": 0x0A, "0": 0x0B,
}


def _send_direct_key(scan_code, key_up=False):
    extra = ctypes.c_ulong(0)
    flags = 0x0008 | (0x0002 if key_up else 0x0000)
    ii = _InputI()
    ii.ki = _KeyBdInput(0, scan_code, flags, 0, ctypes.pointer(extra))
    inp = _Input(ctypes.c_ulong(1), ii)
    ctypes.windll.user32.SendInput(1, ctypes.pointer(inp), ctypes.sizeof(inp))


def _get_physical_screen_size():
    """Returns true physical primary monitor resolution even when the Python process is DPI-unaware."""
    try:
        hdc = ctypes.windll.user32.GetDC(0)
        if hdc:
            try:
                w = int(ctypes.windll.gdi32.GetDeviceCaps(hdc, 118))  # DESKTOPHORZRES
                h = int(ctypes.windll.gdi32.GetDeviceCaps(hdc, 117))  # DESKTOPVERTRES
                if w >= 640 and h >= 480:
                    return w, h
            finally:
                ctypes.windll.user32.ReleaseDC(0, hdc)
    except Exception:
        pass
    try:
        w, h = pyautogui.size()
        return int(w), int(h)
    except Exception:
        return 1920, 1080


class DesktopBackend:
    """Standard screen/mouse backend using PyAutoGUI (requires game visible on screen)."""

    name = "desktop"

    def __init__(self):
        self._last_img_size = None

    def size(self):
        if self._last_img_size:
            return self._last_img_size
        sw, sh = pyautogui.size()
        return int(sw), int(sh)

    def _to_logical(self, x, y):
        """Maps screenshot pixel coords to PyAutoGUI logical coords if DPI scaling caused any mismatch."""
        sw, sh = pyautogui.size()
        if self._last_img_size:
            iw, ih = self._last_img_size
            if iw > 0 and ih > 0 and (iw != sw or ih != sh):
                return int(round(float(x) * sw / iw)), int(round(float(y) * sh / ih))
        return int(round(x)), int(round(y))

    def screenshot_bgr(self, region=None, lossless=False):
        if region:
            rx, ry, rw, rh = [int(v) for v in region]
            lx, ly = self._to_logical(rx, ry)
            lw, lh = self._to_logical(rw, rh)
            img = pyautogui.screenshot(region=(lx, ly, max(1, lw), max(1, lh)))
        else:
            img = pyautogui.screenshot()
        arr = cv2.cvtColor(np.array(img), cv2.COLOR_RGB2BGR)
        if not region:
            self._last_img_size = (arr.shape[1], arr.shape[0])
        return arr

    def move_to(self, x, y, duration=0.02):
        lx, ly = self._to_logical(x, y)
        pyautogui.moveTo(lx, ly, duration=duration)

    def move_rel(self, dx, dy, duration=0.02):
        sw, sh = pyautogui.size()
        if self._last_img_size and self._last_img_size[0] > 0 and self._last_img_size[1] > 0:
            dx = int(round(float(dx) * sw / self._last_img_size[0]))
            dy = int(round(float(dy) * sh / self._last_img_size[1]))
        pyautogui.moveRel(int(dx), int(dy), duration=duration)

    def mouse_down(self, x, y):
        lx, ly = self._to_logical(x, y)
        pyautogui.mouseDown(x=lx, y=ly)

    def mouse_up(self, x, y):
        lx, ly = self._to_logical(x, y)
        pyautogui.mouseUp(x=lx, y=ly)

    def scroll(self, delta):
        pyautogui.scroll(int(delta))

    def focus_game_canvas(self):
        return False

    def press_key(self, key_char, hold=0.08):
        """Sends a hardware DirectInput keypress (reliable for TSO sector keys 1-9)."""
        key_str = str(key_char)
        if key_str in _DIGIT_SCAN_CODES:
            code = _DIGIT_SCAN_CODES[key_str]
            _send_direct_key(code, key_up=False)
            time.sleep(hold)
            _send_direct_key(code, key_up=True)
        else:
            pyautogui.press(key_str)

    def close(self):
        pass


class CDPBrowserBackend:
    """
    Background browser backend using native Chrome DevTools Protocol (CDP) over WebSockets.
    Captures screenshots and dispatches mouse/wheel events directly to a dedicated Chrome tab
    completely in the background — never touching the user's physical mouse or screen!
    """

    name = "cdp"

    def __init__(self, profile_dir, port=9222, default_url=DEFAULT_TSO_URL, assets_dir=None):
        self.profile_dir = profile_dir
        self.port = int(port)
        self.default_url = default_url
        self.assets_dir = assets_dir

        self._lock = threading.Lock()
        self._ws = None
        self._msg_id = 0
        self._proc = None
        self._target_id = None
        self._tab_title = ""
        self._tab_url = ""
        self._cur_x = 100
        self._cur_y = 100
        self._css_viewport = (1904, 960)
        self._img_size = (1904, 960)
        self._viewport = (1904, 960)
        self._dpr = 1.0
        self._hidden = False
        self._autoplay_token = 0

    @staticmethod
    def _target_window_bounds():
        """Computes safe on-screen window bounds (at 1:1 DPI) that fit any monitor (1366x768 .. 4K)."""
        mon_w, mon_h = _get_physical_screen_size()
        win_w = min(1920, max(1024, mon_w))
        win_h = min(1080, max(700, mon_h - 40 if mon_h <= 1080 else 1080))
        left = 0 if mon_w <= 1920 else 30
        top = 0 if mon_h <= 1080 else 20
        return left, top, win_w, win_h

    # ------------------------------------------------------------------
    # Browser process & tab discovery
    # ------------------------------------------------------------------

    @staticmethod
    def find_browser_executable():
        candidates = [
            os.path.expandvars(r"%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%LocalAppData%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
            os.path.expandvars(r"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"),
        ]
        for path in candidates:
            if path and os.path.exists(path):
                return path
        return None

    def _http_json(self, path, timeout=2.0):
        url = f"http://127.0.0.1:{self.port}{path}"
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))

    def is_browser_running(self):
        try:
            self._http_json("/json/version", timeout=1.0)
            return True
        except Exception:
            return False

    def is_pinky_installed(self):
        """Checks whether the Pinky extension is installed inside our dedicated persistent profile."""
        pattern = os.path.join(self.profile_dir, "*", "Extensions", PINKY_EXT_ID, "*", "manifest.json")
        return len(glob.glob(pattern)) > 0

    def _prepare_sideload_pinky(self):
        """Finds Pinky in the user's main Chrome/Edge profile and prepares a clean copy for --load-extension."""
        roots = [
            os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\User Data"),
            os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\Edge\User Data"),
        ]
        found_versions = []
        for root in roots:
            pattern = os.path.join(root, "*", "Extensions", PINKY_EXT_ID, "*", "manifest.json")
            for mf in glob.glob(pattern):
                found_versions.append(os.path.dirname(mf))
        if not found_versions:
            return None

        src_dir = sorted(found_versions)[-1]
        dst_dir = os.path.join(self.profile_dir, "_sideload_pinky")
        try:
            if os.path.exists(dst_dir):
                shutil.rmtree(dst_dir, ignore_errors=True)
            shutil.copytree(src_dir, dst_dir, ignore=shutil.ignore_patterns("_metadata"))
            if os.path.exists(os.path.join(dst_dir, "manifest.json")):
                return dst_dir
        except Exception:
            pass
        return None

    def launch_browser(self, url=None, hidden=False, auto_play=False, on_status=None):
        """Launches (or reuses) a dedicated Chrome window with background WebGL rendering enabled."""
        target_url = url or self.default_url

        if self.is_browser_running():
            ok, msg = self.connect()
            if ok:
                # Always ensure the window is rescued onto the visible screen if user clicked "Open/Reconnect"
                self.set_window_hidden(bool(hidden))
                if auto_play and not self._is_in_game_url(self._tab_url):
                    self._start_autoplay_async(on_status=on_status)
                    return ok, "Połączono z oknem gry. Szukam przycisku GRAJ (Auto-Graj)..."
            return ok, ("Połączono z otwartym oknem gry." if ok else msg)

        exe = self.find_browser_executable()
        if not exe:
            return False, "Nie znaleziono przeglądarki Chrome ani Edge na komputerze."

        os.makedirs(self.profile_dir, exist_ok=True)

        left, top, win_w, win_h = self._target_window_bounds()
        args = [
            exe,
            f"--remote-debugging-port={self.port}",
            f"--user-data-dir={self.profile_dir}",
            "--force-device-scale-factor=1",
            f"--window-size={win_w},{win_h}",
            f"--window-position={left},{top}",
            "--disable-background-timer-throttling",
            "--disable-backgrounding-occluded-windows",
            "--disable-renderer-backgrounding",
            "--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling",
            "--no-first-run",
            "--no-default-browser-check",
        ]

        # If Pinky isn't installed in the dedicated profile yet, also try side-loading from main profile
        if not self.is_pinky_installed():
            sideload_dir = self._prepare_sideload_pinky()
            if sideload_dir:
                args.append(f"--load-extension={sideload_dir}")

        args.extend(["--new-window", target_url])

        try:
            self._proc = subprocess.Popen(
                args,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        except Exception as e:
            return False, f"Nie udało się uruchomić przeglądarki: {e}"

        self._hidden = bool(hidden)

        # Wait up to 10s for CDP HTTP endpoint to come up
        deadline = time.time() + 10.0
        while time.time() < deadline:
            if self.is_browser_running():
                break
            time.sleep(0.2)
        else:
            return False, "Przeglądarka uruchomiła się, ale port debugowania CDP nie odpowiada."

        ok, msg = self.connect()
        if not ok:
            return False, msg

        # Rescue window onto visible monitor (overrides any stale off-screen coordinates saved in Chrome Preferences!)
        self.set_window_hidden(bool(hidden))
        if auto_play:
            self._start_autoplay_async(on_status=on_status)
            return True, "Uruchomiono okno gry. Sprawdzam zapamiętane logowanie i przycisk GRAJ..."
        return True, "Uruchomiono dedykowane okno gry. Zaloguj się w TSO, a potem możesz je schować pod innymi oknami."

    @staticmethod
    def _is_in_game_url(url):
        u = (url or "").lower()
        return ("thesettlersonline" in u or "diesiedleronline" in u) and ("/gra" in u or "/play" in u)

    def _start_autoplay_async(self, on_status=None, timeout=22.0):
        self._autoplay_token += 1
        my_token = self._autoplay_token

        def worker():
            try:
                self.auto_click_play_button(timeout=timeout, on_status=on_status, token=my_token)
            except Exception:
                pass

        threading.Thread(target=worker, daemon=True).start()

    def _find_graj_template(self, img_bgr, confidence=0.78):
        """Matches web/assets/Graj.png on the homepage screenshot (with multi-scale fallback)."""
        if not self.assets_dir:
            return None, 0.0
        tpl_path = os.path.join(self.assets_dir, "Graj.png")
        if not os.path.exists(tpl_path):
            return None, 0.0
        base = cv2.imread(tpl_path, cv2.IMREAD_COLOR)
        if base is None:
            return None, 0.0

        hh, hw = img_bgr.shape[:2]
        bh, bw = base.shape[:2]

        def try_scale(sc):
            tw = max(16, int(round(bw * sc)))
            th = max(16, int(round(bh * sc)))
            if hh < th or hw < tw:
                return None, 0.0
            tpl = base if abs(sc - 1.0) < 0.005 else cv2.resize(
                base, (tw, th), interpolation=cv2.INTER_AREA if sc < 1.0 else cv2.INTER_CUBIC
            )
            res = cv2.matchTemplate(img_bgr, tpl, cv2.TM_CCOEFF_NORMED)
            _, mv, _, ml = cv2.minMaxLoc(res)
            return (int(ml[0] + tw // 2), int(ml[1] + th // 2)), float(mv)

        pt, sc = try_scale(1.0)
        if pt and sc >= confidence:
            return pt, sc

        best_pt, best_sc = pt, sc
        for s in (0.80, 0.90, 1.10, 1.25, 1.50, 0.75):
            p2, s2 = try_scale(s)
            if p2 and s2 > best_sc:
                best_pt, best_sc = p2, s2
        if best_pt and best_sc >= confidence:
            return best_pt, best_sc
        return None, best_sc

    def _probe_homepage_play_dom(self):
        """Inspects TSO homepage DOM to detect remembered login and locate the 'GRAJ'/'Play' button."""
        js = r"""
        (() => {
            const url = String(location.href || '');
            const ready = document.readyState || '';
            const norm = s => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
            const isVis = el => {
                if (!el) return false;
                const st = getComputedStyle(el);
                if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) return false;
                const r = el.getBoundingClientRect();
                return r.width >= 20 && r.height >= 16 && r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
            };
            const allClickable = Array.from(document.querySelectorAll('a, button, input[type="button"], input[type="submit"], [role="button"]'));
            let hasLogout = false;
            let hasLoginBtn = false;
            let playEl = null;

            for (const el of allClickable) {
                const href = norm(el.getAttribute('href') || '');
                const txt = norm(el.innerText || el.textContent || el.getAttribute('title') || el.getAttribute('alt') || el.value || '');
                const idCls = norm((el.id || '') + ' ' + (typeof el.className === 'string' ? el.className : ''));
                if (href.includes('wyloguj') || href.includes('logout') || href.includes('abmelden') || txt === 'wyloguj' || txt === 'wyloguj się' || txt === 'logout' || txt === 'log out') {
                    if (isVis(el)) hasLogout = true;
                }
                if (txt === 'zaloguj' || txt === 'zaloguj się' || txt === 'log in' || txt === 'login' || txt === 'anmelden') {
                    if (isVis(el)) hasLoginBtn = true;
                }
                if (!playEl && isVis(el)) {
                    const isPlayHref = href.includes('/graj') || href.includes('/play') || href.includes('/spielen');
                    const isPlayTxt = txt === 'graj' || txt === 'graj teraz' || txt === 'play' || txt === 'play now' || txt === 'spielen';
                    const isPlayId = idCls.includes('playnow') || idCls.includes('play-now') || idCls.includes('play_now') || idCls.includes('btn-play');
                    if (isPlayHref || isPlayTxt || isPlayId) {
                        const r = el.getBoundingClientRect();
                        if (r.width >= 40 && r.height >= 26) {
                            playEl = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, href, txt };
                        }
                    }
                }
            }
            // Fallback: check images with alt/src containing graj/play inside visible links
            if (!playEl) {
                for (const img of document.querySelectorAll('a img, button img')) {
                    if (!isVis(img)) continue;
                    const parent = img.closest('a, button');
                    const href = norm(parent ? (parent.getAttribute('href') || '') : '');
                    const alt = norm((img.getAttribute('alt') || '') + ' ' + (img.getAttribute('src') || ''));
                    if (href.includes('/graj') || href.includes('/play') || alt.includes('graj') || alt.includes('play')) {
                        const r = img.getBoundingClientRect();
                        if (r.width >= 40 && r.height >= 26) {
                            playEl = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, href, txt: alt };
                            break;
                        }
                    }
                }
            }
            return JSON.stringify({
                url,
                ready,
                loggedIn: hasLogout || (playEl && (playEl.href.includes('/graj') || playEl.href.includes('/play'))),
                loggedOut: hasLoginBtn && !hasLogout && !(playEl && (playEl.href.includes('/graj') || playEl.href.includes('/play'))),
                playRect: playEl,
            });
        })()
        """
        try:
            res = self._cdp("Runtime.evaluate", {"expression": js, "returnByValue": True})
            val = res.get("result", {}).get("value")
            if val:
                return json.loads(val)
        except Exception:
            pass
        return {}

    def _dispatch_css_click(self, css_x, css_y):
        cx, cy = round(float(css_x), 2), round(float(css_y), 2)
        self._cdp("Input.dispatchMouseEvent", {"type": "mouseMoved", "x": cx, "y": cy, "button": "none", "buttons": 0})
        time.sleep(0.04)
        self._cdp("Input.dispatchMouseEvent", {"type": "mousePressed", "x": cx, "y": cy, "button": "left", "buttons": 1, "clickCount": 1})
        time.sleep(0.04)
        self._cdp("Input.dispatchMouseEvent", {"type": "mouseReleased", "x": cx, "y": cy, "button": "left", "buttons": 0, "clickCount": 1})

    def auto_click_play_button(self, timeout=22.0, on_status=None, token=None):
        """
        Waits for the TSO homepage to finish loading after browser launch and automatically clicks
        the 'GRAJ' button if the user's login session is remembered (checks DOM + Graj.png template).
        """
        start = time.time()
        logged_out_since = None
        clicked_once = False

        while time.time() - start < timeout:
            if token is not None and token != self._autoplay_token:
                return False
            if not self.is_browser_running():
                return False

            ok, _ = self.ensure_connected()
            if not ok:
                time.sleep(0.4)
                continue

            if self._is_in_game_url(self._tab_url):
                if on_status:
                    on_status("🟢 Gra TSO uruchomiona automatycznie (Auto-Graj)!")
                return True

            probe = self._probe_homepage_play_dom()
            ready = probe.get("ready", "")
            logged_in = bool(probe.get("loggedIn"))
            logged_out = bool(probe.get("loggedOut"))
            play_rect = probe.get("playRect")

            # Wait at least 3s on loggedOut state so Ubisoft SSO auto-login redirect can complete
            if ready == "complete" and logged_out and not clicked_once:
                if logged_out_since is None:
                    logged_out_since = time.time()
                elif time.time() - logged_out_since >= 3.0:
                    if on_status:
                        on_status("🟡 Logowanie nie jest zapamiętane — zaloguj się ręcznie w oknie gry.")
                    return False
            else:
                logged_out_since = None

            if not clicked_once and ready in ("interactive", "complete"):
                # Method 1: DOM Play/Graj button (when logged in or direct /graj link)
                if play_rect and (logged_in or "/gra" in play_rect.get("href", "") or "/play" in play_rect.get("href", "")):
                    if on_status:
                        on_status("🎮 Wykryto zapamiętaną sesję — klikam przycisk GRAJ...")
                    self._dispatch_css_click(play_rect["x"], play_rect["y"])
                    clicked_once = True
                    time.sleep(1.2)
                    continue

                # Method 2: OpenCV template match using Graj.png (exact button graphic)
                if not logged_out:
                    try:
                        shot = self.screenshot_bgr()
                        pt, sc = self._find_graj_template(shot, confidence=0.78)
                        if pt:
                            if on_status:
                                on_status(f"🎮 Wykryto przycisk GRAJ ({int(sc * 100)}%) — uruchamiam grę...")
                            self.move_to(pt[0], pt[1])
                            time.sleep(0.04)
                            self.mouse_down(pt[0], pt[1])
                            time.sleep(0.04)
                            self.mouse_up(pt[0], pt[1])
                            clicked_once = True
                            time.sleep(1.2)
                            continue
                    except Exception:
                        pass

            time.sleep(0.5)

        if clicked_once and self._is_in_game_url(self._tab_url):
            if on_status:
                on_status("🟢 Gra TSO uruchomiona automatycznie (Auto-Graj)!")
            return True
        return False

    def _pick_game_tab(self):
        tabs = self._http_json("/json/list", timeout=2.0)
        page_tabs = [
            t for t in tabs
            if t.get("type") == "page"
            and t.get("webSocketDebuggerUrl")
            and not t.get("url", "").startswith(("devtools://", "chrome://", "chrome-extension://", "edge://"))
        ]
        if not page_tabs:
            return None

        # Priority 1: actual active TSO game tab (/gra, /graj, or /play)
        for t in page_tabs:
            u = (t.get("url") or "").lower()
            if ("thesettlersonline" in u or "diesiedleronline" in u) and ("/gra" in u or "/play" in u):
                return t
        # Priority 2: any TSO tab (homepage / login)
        for t in page_tabs:
            u = (t.get("url") or "").lower()
            title = (t.get("title") or "").lower()
            if "thesettlersonline" in u or "diesiedleronline" in u or "settlers" in title or "siedler" in title:
                return t
        # Fallback: first regular page tab
        return page_tabs[0]

    def connect(self):
        """Connects (or reconnects) the CDP WebSocket to the TSO game tab."""
        with self._lock:
            self._close_ws_unlocked()
            try:
                tab = self._pick_game_tab()
            except Exception as e:
                return False, f"Brak połączenia z oknem gry (port {self.port}): {e}"

            if not tab:
                return False, "Nie znaleziono otwartej karty w oknie gry."

            ws_url = tab["webSocketDebuggerUrl"]
            try:
                # Disable RFC6455 keepalive pings on local 127.0.0.1 CDP socket:
                # Chrome DevTools often ignores pings during heavy WebGL frames, causing 1011 disconnects!
                self._ws = ws_connect(
                    ws_url,
                    max_size=50 * 1024 * 1024,
                    open_timeout=5.0,
                    close_timeout=2.0,
                    ping_interval=None,
                    ping_timeout=None,
                )
                self._target_id = tab.get("id")
                self._tab_title = tab.get("title", "")
                self._tab_url = tab.get("url", "")
            except Exception as e:
                self._ws = None
                return False, f"Błąd połączenia WebSocket CDP: {e}"

        # Keep Unity WebGL active as if focused even when covered or off-screen!
        try:
            self._cdp("Emulation.setFocusEmulationEnabled", {"enabled": True})
        except Exception:
            pass
        self._refresh_viewport()
        return True, f"Połączono z kartą: {self._tab_title or self._tab_url}"

    def ensure_connected(self):
        """Ensures we are attached to the latest TSO game tab (handles navigation from login -> /gra)."""
        if not self.is_browser_running():
            return False, "Okno gry w tle nie jest uruchomione. Kliknij 'Otwórz grę w tle'."

        try:
            best_tab = self._pick_game_tab()
        except Exception as e:
            return False, f"Błąd odczytu kart przeglądarki: {e}"

        if not best_tab:
            return False, "Brak otwartej karty gry."

        # Reconnect if disconnected OR if user opened/switched to the actual /gra tab
        if self._ws is None or best_tab.get("id") != self._target_id:
            return self.connect()

        self._tab_title = best_tab.get("title", self._tab_title)
        self._tab_url = best_tab.get("url", self._tab_url)
        self._refresh_viewport()
        return True, "Połączono"

    def _close_ws_unlocked(self):
        if self._ws is not None:
            try:
                self._ws.close()
            except Exception:
                pass
            self._ws = None

    def close(self):
        with self._lock:
            self._close_ws_unlocked()

    def _cdp_once(self, method, params=None):
        """Sends one synchronous CDP command over the active WebSocket."""
        with self._lock:
            if self._ws is None:
                raise RuntimeError("CDP WebSocket nie jest połączony.")
            self._msg_id += 1
            call_id = self._msg_id
            payload = {"id": call_id, "method": method}
            if params:
                payload["params"] = params

            self._ws.send(json.dumps(payload))
            while True:
                raw = self._ws.recv(timeout=10.0)
                data = json.loads(raw)
                if data.get("id") == call_id:
                    if "error" in data:
                        raise RuntimeError(f"CDP {method} error: {data['error']}")
                    return data.get("result", {})

    def _cdp(self, method, params=None):
        """Sends a synchronous CDP command with transparent 1-retry reconnect if the socket ever drops."""
        try:
            return self._cdp_once(method, params)
        except Exception as first_err:
            # Never auto-retry if it was a logical CDP protocol error rather than a dropped socket
            if str(first_err).startswith(f"CDP {method} error:"):
                raise
            ok, _ = self.connect()
            if not ok:
                raise first_err
            return self._cdp_once(method, params)

    def _browser_cdp(self, method, params=None):
        """Executes a browser-level CDP command (e.g. Browser.setWindowBounds) on /json/version WS."""
        info = self._http_json("/json/version", timeout=2.0)
        bws_url = info.get("webSocketDebuggerUrl")
        if not bws_url:
            raise RuntimeError("Brak browser-level webSocketDebuggerUrl")
        with ws_connect(bws_url, open_timeout=3.0, close_timeout=1.0, ping_interval=None, ping_timeout=None) as bws:
            payload = {"id": 1, "method": method}
            if params:
                payload["params"] = params
            bws.send(json.dumps(payload))
            while True:
                data = json.loads(bws.recv(timeout=5.0))
                if data.get("id") == 1:
                    if "error" in data:
                        raise RuntimeError(f"Browser CDP {method} error: {data['error']}")
                    return data.get("result", {})

    def _refresh_viewport(self, sync_img_size=True):
        try:
            res = self._cdp(
                "Runtime.evaluate",
                {
                    "expression": "JSON.stringify({w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1})",
                    "returnByValue": True,
                },
            )
            val = res.get("result", {}).get("value")
            if val:
                dims = json.loads(val)
                w, h = int(dims.get("w", 0)), int(dims.get("h", 0))
                dpr = float(dims.get("dpr", 1.0) or 1.0)
                if w >= 200 and h >= 200:
                    self._css_viewport = (w, h)
                    self._dpr = dpr if 0.25 <= dpr <= 4.0 else 1.0
                    if sync_img_size:
                        self._img_size = (int(round(w * self._dpr)), int(round(h * self._dpr)))
                    self._viewport = self._img_size
        except Exception:
            pass

    def _to_css(self, x, y):
        """
        Converts screenshot pixel coordinates (used by OpenCV/BotEngine) into CSS viewport
        coordinates (required by CDP Input.dispatchMouseEvent). Fixes 125%/150%/200% DPI & zoom offsets!
        """
        css_w, css_h = self._css_viewport
        img_w, img_h = self._img_size
        if img_w > 0 and img_h > 0 and css_w > 0 and css_h > 0:
            cx = round(float(x) * css_w / img_w, 2)
            cy = round(float(y) * css_h / img_h, 2)
            return cx, cy
        return float(x), float(y)

    # ------------------------------------------------------------------
    # Window visibility control (off-screen hide — NEVER minimizes!)
    # ------------------------------------------------------------------

    def _find_chrome_hwnd(self):
        """Finds the Win32 HWND of our dedicated Chrome window by tab title (best-effort)."""
        try:
            import win32gui
        except Exception:
            return None
        title_needle = (self._tab_title or "").strip().lower()
        matches = []

        def cb(hwnd, _):
            if not win32gui.IsWindowVisible(hwnd):
                return
            cls = win32gui.GetClassName(hwnd)
            if cls != "Chrome_WidgetWin_1":
                return
            txt = (win32gui.GetWindowText(hwnd) or "").lower()
            if not txt:
                return
            if title_needle and title_needle in txt:
                matches.insert(0, hwnd)
            elif "settlers" in txt:
                matches.append(hwnd)

        try:
            win32gui.EnumWindows(cb, None)
        except Exception:
            return None
        return matches[0] if matches else None

    def set_window_hidden(self, hidden):
        """
        Places the dedicated Chrome window on the visible monitor (always reachable from taskbar!):
        - hidden=True: sends it behind all other windows (HWND_BOTTOM) without minimizing (WebGL stays 100% active!).
        - hidden=False: restores to normal state at (30, 20) and brings it to front.
        Uses two-step CDP setWindowBounds so maximized/minimized states never throw CDP errors.
        """
        ok, msg = self.ensure_connected()
        if not ok:
            return False, msg

        try:
            win_info = self._browser_cdp("Browser.getWindowForTarget", {"targetId": self._target_id})
            win_id = win_info["windowId"]

            left, top, win_w, win_h = self._target_window_bounds()
            # Step 1: Always normalize first (CDP forbids setting left/top/width/height while maximized/minimized)
            self._browser_cdp("Browser.setWindowBounds", {"windowId": win_id, "bounds": {"windowState": "normal"}})
            # Step 2: Always keep bounds ON-SCREEN so clicking the taskbar icon ALWAYS shows the window!
            self._browser_cdp(
                "Browser.setWindowBounds",
                {"windowId": win_id, "bounds": {"left": left, "top": top, "width": win_w, "height": win_h}},
            )

            if hidden:
                # Push behind all other windows (HWND_BOTTOM) without minimizing or hiding off-screen!
                hwnd = self._find_chrome_hwnd()
                if hwnd:
                    try:
                        import win32con
                        import win32gui
                        win32gui.SetWindowPos(
                            hwnd,
                            win32con.HWND_BOTTOM,
                            left, top, win_w, win_h,
                            win32con.SWP_NOACTIVATE | win32con.SWP_NOSIZE | win32con.SWP_NOMOVE,
                        )
                    except Exception:
                        pass
                self._hidden = True
                return True, "Okno gry schowane pod innymi oknami (działa w tle; kliknięcie na pasku zadań zawsze je pokaże)."
            else:
                try:
                    self._cdp("Page.bringToFront")
                except Exception:
                    pass
                hwnd = self._find_chrome_hwnd()
                if hwnd:
                    try:
                        import win32con
                        import win32gui
                        if win32gui.IsIconic(hwnd):
                            win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
                        win32gui.SetWindowPos(
                            hwnd,
                            win32con.HWND_TOP,
                            left, top, win_w, win_h,
                            win32con.SWP_SHOWWINDOW,
                        )
                        win32gui.SetForegroundWindow(hwnd)
                    except Exception:
                        pass
                self._hidden = False
                return True, "Okno gry przywrócone na wierzch ekranu."
        except Exception as e:
            return False, f"Nie udało się zmienić widoczności okna: {e}"

    def open_pinky_store_page(self):
        """Opens the Pinky Chrome Web Store page in a new tab of the dedicated window and brings it to front."""
        if not self.is_browser_running():
            ok, msg = self.launch_browser(url=self.default_url, hidden=False)
            if not ok:
                return False, msg

        self.set_window_hidden(False)
        try:
            self._browser_cdp("Target.createTarget", {"url": PINKY_STORE_URL})
            return True, "Otwarto stronę Pinky w Chrome Web Store. Kliknij 'Dodaj do Chrome', a potem 'Wyczyść cache i odśwież'."
        except Exception as e:
            return False, f"Nie udało się otworzyć strony Pinky: {e}"

    def clear_cache_and_reload(self):
        """Clears browser HTTP cache + CacheStorage via CDP (keeping login cookies!) and hard-reloads TSO."""
        ok, msg = self.ensure_connected()
        if not ok:
            return False, msg
        try:
            self._cdp("Network.enable")
            self._cdp("Network.clearBrowserCache")
            # Also clear CacheStorage (preserving cookies/session!) for TSO + Ubisoft CDN so Pinky textures load fresh
            origins = ["https://ubistatic-a.akamaihd.net"]
            if self._tab_url and self._tab_url.startswith("http"):
                parts = self._tab_url.split("/")
                if len(parts) >= 3:
                    origins.insert(0, f"{parts[0]}//{parts[2]}")
            for origin in origins:
                try:
                    self._cdp("Storage.clearDataForOrigin", {"origin": origin, "storageTypes": "cache_storage"})
                except Exception:
                    pass
            self._cdp("Page.reload", {"ignoreCache": True})
            return True, "Wyczyszczono cache (HTTP + CacheStorage) i odświeżono kartę TSO — znajdki Pinky powinny być teraz różowe!"
        except Exception as e:
            return False, f"Nie udało się wyczyścić cache: {e}"

    def get_status(self):
        running = self.is_browser_running()
        connected = False
        if running:
            try:
                tab = self._pick_game_tab()
                if tab:
                    self._tab_title = tab.get("title", "")
                    self._tab_url = tab.get("url", "")
                    connected = True
            except Exception:
                pass
        return {
            "running": running,
            "connected": connected,
            "hidden": self._hidden,
            "tab_title": self._tab_title if running else "",
            "tab_url": self._tab_url if running else "",
            "viewport": list(self._img_size),
            "css_viewport": list(self._css_viewport),
            "dpr": self._dpr,
            "pinky_installed": self.is_pinky_installed(),
        }

    # ------------------------------------------------------------------
    # BotEngine backend interface (100% background, zero physical mouse!)
    # ------------------------------------------------------------------

    def size(self):
        return self._img_size

    def focus_game_canvas(self):
        """Focuses the Unity WebGL <canvas> via JS without clicking any building on the map."""
        try:
            res = self._cdp(
                "Runtime.evaluate",
                {
                    "expression": (
                        "(() => {"
                        " if (document.activeElement && document.activeElement.tagName !== 'CANVAS' && document.activeElement.blur) {"
                        "   document.activeElement.blur();"
                        " }"
                        " const c = document.querySelector('#unity-canvas, canvas');"
                        " if (c) { if (!c.hasAttribute('tabindex')) c.setAttribute('tabindex', '-1'); c.focus(); return true; }"
                        " return false;"
                        "})()"
                    ),
                    "returnByValue": True,
                },
            )
            return bool(res.get("result", {}).get("value", False))
        except Exception:
            return False

    def screenshot_bgr(self, region=None, lossless=False):
        # IMPORTANT: Do NOT pass CDP `clip` to Page.captureScreenshot — Chromium temporarily
        # resizes the compositor viewport when `clip` is set, causing severe visible screen flickering!
        # Use fast JPEG (q=92) for UI template matching (~5x faster, avoids stalling Unity WebGL),
        # and lossless PNG only when pixel-exact #FF00FF color detection (Pinky) requests lossless=True.
        if lossless:
            params = {"format": "png", "fromSurface": True, "optimizeForSpeed": True}
        else:
            params = {"format": "jpeg", "quality": 92, "fromSurface": True}

        try:
            res = self._cdp("Page.captureScreenshot", params)
        except Exception:
            # One transparent reconnect attempt if tab reloaded
            ok, _ = self.connect()
            if not ok:
                raise
            res = self._cdp("Page.captureScreenshot", params)

        raw = base64.b64decode(res["data"])
        arr = np.frombuffer(raw, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            raise RuntimeError("Nie udało się zdekodować zrzutu CDP.")

        ih, iw = img.shape[:2]
        if (iw, ih) != self._img_size:
            self._img_size = (iw, ih)
            self._viewport = (iw, ih)
            self._refresh_viewport(sync_img_size=False)

        if region:
            rx, ry, rw, rh = [int(v) for v in region]
            rx = max(0, min(rx, max(0, iw - 1)))
            ry = max(0, min(ry, max(0, ih - 1)))
            rw = max(1, min(rw, max(1, iw - rx)))
            rh = max(1, min(rh, max(1, ih - ry)))
            return img[ry:ry + rh, rx:rx + rw].copy()
        return img

    def move_to(self, x, y, duration=0.02):
        self._cur_x = int(round(x))
        self._cur_y = int(round(y))
        cx, cy = self._to_css(self._cur_x, self._cur_y)
        self._cdp(
            "Input.dispatchMouseEvent",
            {"type": "mouseMoved", "x": cx, "y": cy, "button": "none", "buttons": 0, "pointerType": "mouse"},
        )

    def move_rel(self, dx, dy, duration=0.02):
        self.move_to(self._cur_x + int(round(dx)), self._cur_y + int(round(dy)), duration=duration)

    def mouse_down(self, x, y):
        self._cur_x = int(round(x))
        self._cur_y = int(round(y))
        cx, cy = self._to_css(self._cur_x, self._cur_y)
        self._cdp(
            "Input.dispatchMouseEvent",
            {
                "type": "mousePressed",
                "x": cx,
                "y": cy,
                "button": "left",
                "buttons": 1,
                "clickCount": 1,
                "pointerType": "mouse",
            },
        )

    def mouse_up(self, x, y):
        self._cur_x = int(round(x))
        self._cur_y = int(round(y))
        cx, cy = self._to_css(self._cur_x, self._cur_y)
        self._cdp(
            "Input.dispatchMouseEvent",
            {
                "type": "mouseReleased",
                "x": cx,
                "y": cy,
                "button": "left",
                "buttons": 0,
                "clickCount": 1,
                "pointerType": "mouse",
            },
        )

    def scroll(self, delta):
        # CDP mouseWheel uses deltaY > 0 to scroll DOWN, opposite to pyautogui.scroll (negative = down)
        cx, cy = self._to_css(self._cur_x, self._cur_y)
        self._cdp(
            "Input.dispatchMouseEvent",
            {
                "type": "mouseWheel",
                "x": cx,
                "y": cy,
                "deltaX": 0,
                "deltaY": -int(delta),
            },
        )

    def press_key(self, key_char, hold=0.08):
        """Dispatches a keyboard event (e.g. '1'-'9') directly to the background Chrome tab via CDP."""
        key_str = str(key_char)
        vk = ord(key_str.upper()) if len(key_str) == 1 else 0
        code = f"Digit{key_str}" if key_str.isdigit() else (f"Key{key_str.upper()}" if len(key_str) == 1 and key_str.isalpha() else key_str)

        self._cdp(
            "Input.dispatchKeyEvent",
            {
                "type": "rawKeyDown",
                "key": key_str,
                "code": code,
                "windowsVirtualKeyCode": vk,
                "nativeVirtualKeyCode": vk,
            },
        )
        if len(key_str) == 1:
            self._cdp(
                "Input.dispatchKeyEvent",
                {
                    "type": "char",
                    "text": key_str,
                    "unmodifiedText": key_str,
                    "key": key_str,
                    "code": code,
                    "windowsVirtualKeyCode": vk,
                },
            )
        time.sleep(hold)
        self._cdp(
            "Input.dispatchKeyEvent",
            {
                "type": "keyUp",
                "key": key_str,
                "code": code,
                "windowsVirtualKeyCode": vk,
                "nativeVirtualKeyCode": vk,
            },
        )
