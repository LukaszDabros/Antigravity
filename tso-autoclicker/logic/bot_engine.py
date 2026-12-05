from collections import namedtuple
import pyautogui
import time
import os
import ctypes
import json
import cv2
import numpy as np
from logic.backends import DesktopBackend

Point = namedtuple('Point', ['x', 'y'])

class BotEngine:
    def __init__(self, script_dir, backend=None, log_dir=None):
        self.script_dir = script_dir
        self.backend = backend or DesktopBackend()
        self.confidence = 0.85
        self.action_delay = 0.4
        self.stop_requested = False
        
        # Calibration Offsets (Global)
        self.offset_x = 0
        self.offset_y = 0
        self.ignore_left = 0   # Default: no ignore zone (replaces hardcoded 260px which blocked Star Menu)
        self.lag_buffer = 0.2   # Configurable lag buffer (s) - fast thanks to click_history + active-color check
        
        # UI Elements
        self.UI_STAR = "gwiazda.png"
        self.UI_X = "ikona_x_zamknij.png"
        self.UI_PIN_OFF = "pinezka.png"
        self.UI_PIN_ON = "pinezka_on.png"
        self.UI_EKIPA = "ekipa.png"
        
        self.click_history = [] # List of (x, y, timestamp)
        self.blacklisted_coords = [] # Live scroll-shifted (x, y) coords already sent or failed on current pass (no short expiry!)
        self.pass_blacklist = [] # Scroll-indexed (scroll_step_idx, x, y) blacklist for units confirmed lacking skill
        self.scroll_step_idx = 0
        self.scroll_step_y = 140 # Exact measured 2-row shift (2 x 70px) in TSO 4x9 Star Menu for 2-notch scroll
        self.turbo_mode = False
        self.templates = {} # Cache: path -> dict(bgr, gray, h, w, mask, face_bgr_norm, sat, val)
        self.menu_roi = None # (x, y, w, h) bounding box of Star Menu scrollable grid
        self.park_pos = None # Neutral cursor position outside grid to prevent hover tooltips blocking scans
        self.star_menu_pin_pos = None # Star Menu's own pin position (to distinguish Star Menu X from specialist popup X)
        base_log_dir = log_dir if log_dir else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.log_path = os.path.join(base_log_dir, "bot_execution.log")

        # TSO-style "FailSafe": corner of the screen
        pyautogui.FAILSAFE = True
        pyautogui.PAUSE = 0.01 
        
        # DPI Awareness removed to align with Windows logical coordinates (fixing offset clicks)
        pass

    def set_backend(self, backend):
        """Switches between DesktopBackend (PyAutoGUI) and CDPBrowserBackend (Background Chrome)."""
        self.backend = backend or DesktopBackend()

    def set_offsets(self, x, y):
        """Updates global calibration offsets from UI."""
        self.offset_x = int(x)
        self.offset_y = int(y)

    def set_ignore_left(self, val):
        """Updates the left-side dead zone (to avoid notifications)."""
        self.ignore_left = int(val)

    def set_lag_buffer(self, val):
        """Updates the server lag buffer from UI."""
        self.lag_buffer = float(val)

    def set_turbo_mode(self, enabled):
        """Toggles Turbo Mode (batch dispatch without lag wait)."""
        self.turbo_mode = bool(enabled)
        if not enabled: self.click_history = []

    def is_recently_clicked(self, x, y, radius_x=25, radius_y=35, duration=None):
        """Checks if (x,y) was clicked recently to avoid double-clicking before UI updates."""
        if duration is None:
            duration = 2.0 if self.turbo_mode else max(3.0, self.lag_buffer + 2.0)
        now = time.time()
        # Clean up old history
        self.click_history = [h for h in self.click_history if now - h[2] < duration]
        
        for h_x, h_y, h_time in self.click_history:
            if abs(x - h_x) < radius_x and abs(y - h_y) < radius_y:
                return True
        return False

    def is_blacklisted(self, x, y, radius_x=25, radius_y=35):
        """Checks if (x,y) matches a specialist who failed to dispatch on this page or scroll index."""
        for bx, by in self.blacklisted_coords:
            if abs(x - bx) < radius_x and abs(y - by) < radius_y:
                return True
        for b_idx, bx, by in self.pass_blacklist:
            if b_idx == self.scroll_step_idx and abs(x - bx) < radius_x and abs(y - by) < radius_y:
                return True
        return False

    def shift_blacklist(self, delta_y):
        """Shifts live page blacklist & click history vertically to track screen scrolling."""
        updated = []
        for bx, by in self.blacklisted_coords:
            ny = by + delta_y
            if -100 <= ny <= 2000:
                updated.append((bx, ny))
        self.blacklisted_coords = updated
        
        updated_history = []
        for h_x, h_y, h_time in self.click_history:
            updated_history.append((h_x, h_y + delta_y, h_time))
        self.click_history = updated_history

    def check_failsafe(self):
        """Checks if STOP was requested via UI or (in desktop mode) ESC key."""
        if self.stop_requested: return True
        # Global ESC killswitch only needed in desktop mode (when physical mouse is controlled)
        if getattr(self.backend, "name", "desktop") == "desktop":
            if ctypes.windll.user32.GetAsyncKeyState(0x1B) & 0x8000:
                self.stop_requested = True
                return True
        return False

    def sleep_with_failsafe(self, duration):
        """Responsive sleep that checks for ESC/Stop flag every 15ms."""
        start = time.time()
        while True:
            if self.check_failsafe(): break
            remaining = duration - (time.time() - start)
            if remaining <= 0: break
            time.sleep(min(0.015, remaining))

    def _log(self, msg):
        """Appends a timestamped diagnostic line to bot_execution.log without crashing."""
        try:
            ts = time.strftime("%H:%M:%S")
            with open(self.log_path, "a", encoding="utf-8") as f:
                f.write(f"[{ts}] {msg}\n")
        except Exception:
            pass

    def _load_template(self, needle_path):
        """Loads and caches BGR, grayscale, face-mask (excluding corner stars/badges), and HSV stats."""
        if needle_path in self.templates:
            return self.templates[needle_path]
        bgr = cv2.imread(needle_path, cv2.IMREAD_COLOR)
        if bgr is None:
            return None
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
        h, w = bgr.shape[:2]

        # Build face mask ignoring corner badges (top-right skill star, top-left glow, bottom-right badge)
        # so both skilled and unskilled specialists of the same type match reliably
        mask = np.ones((h, w), dtype=bool)
        if h >= 35 and w >= 22:
            mask[0:min(16, h), max(0, w - 14):w] = False
            mask[0:min(10, h), 0:min(10, w)] = False
            mask[max(0, h - 10):h, max(0, w - 10):w] = False

        masked_bgr = bgr[mask].astype(np.float32).ravel()
        masked_bgr -= masked_bgr.mean()
        masked_norm = float(np.linalg.norm(masked_bgr))

        tpl = {
            "bgr": bgr,
            "gray": gray,
            "h": h,
            "w": w,
            "mask": mask,
            "masked_bgr": masked_bgr,
            "masked_norm": masked_norm,
            "sat": float(hsv[:, :, 1].mean()),
            "val": float(hsv[:, :, 2].mean()),
            "masked_sat": float(hsv[:, :, 1][mask].mean()),
            "masked_val": float(hsv[:, :, 2][mask].mean()),
        }
        self.templates[needle_path] = tpl
        return tpl

    def _verify_patch(self, patch_bgr, tpl, min_color_score=0.68, check_active_color=True, use_face_mask=False, min_sat_ratio=0.42, min_val_ratio=0.62):
        """Verifies BGR correlation (optionally ignoring corner badges) and rejects greyed-out busy units."""
        if patch_bgr.shape[0] != tpl["h"] or patch_bgr.shape[1] != tpl["w"]:
            return False, 0.0

        if use_face_mask:
            mask = tpl["mask"]
            va = patch_bgr[mask].astype(np.float32).ravel()
            va -= va.mean()
            denom = float(np.linalg.norm(va)) * tpl["masked_norm"]
            color_score = float(np.dot(va, tpl["masked_bgr"]) / denom) if denom > 1e-6 else 0.0
        else:
            color_score = float(cv2.matchTemplate(patch_bgr, tpl["bgr"], cv2.TM_CCOEFF_NORMED)[0][0])

        if color_score < min_color_score:
            return False, color_score

        if check_active_color:
            hsv = cv2.cvtColor(patch_bgr, cv2.COLOR_BGR2HSV)
            if use_face_mask:
                mask = tpl["mask"]
                patch_sat = float(hsv[:, :, 1][mask].mean())
                patch_val = float(hsv[:, :, 2][mask].mean())
                ref_sat = tpl["masked_sat"]
                ref_val = tpl["masked_val"]
            else:
                patch_sat = float(hsv[:, :, 1].mean())
                patch_val = float(hsv[:, :, 2].mean())
                ref_sat = tpl["sat"]
                ref_val = tpl["val"]

            sat_ratio = patch_sat / max(ref_sat, 1.0)
            val_ratio = patch_val / max(ref_val, 1.0)
            if sat_ratio < min_sat_ratio or val_ratio < min_val_ratio:
                return False, color_score

        return True, color_score

    def _opencv_locate_all(self, needle_path, haystack_img, confidence=0.75):
        """Returns ALL unique matches found in the haystack."""
        try:
            tpl = self._load_template(needle_path)
            if tpl is None: return []
            
            h, w = tpl["h"], tpl["w"]
            res = cv2.matchTemplate(haystack_img, tpl["bgr"], cv2.TM_CCOEFF_NORMED)
            loc = np.where(res >= confidence)
            
            # Guard against massive false-positives (flat dummy templates matching flat backgrounds)
            if len(loc[0]) > 1000:
                return []
            
            # Sort by score descending (NMS) so exact peak centers win
            scores = res[loc]
            order = np.argsort(scores)[::-1]
            points = []
            for idx in order:
                center_x = int(loc[1][idx]) + w // 2
                center_y = int(loc[0][idx]) + h // 2
                if not any(abs(center_x - p[0]) < 20 and abs(center_y - p[1]) < 20 for p in points):
                    points.append((center_x, center_y))
            return points
        except Exception:
            return []

    def _opencv_locate(self, needle_path, haystack_img, confidence=0.75, haystack_gray=None, check_active_color=False):
        """Reliable full-BGR template search with optional active-color (non-greyed-out) check."""
        try:
            tpl = self._load_template(needle_path)
            if tpl is None: return None, 0.0
            
            h, w = tpl["h"], tpl["w"]
            res_bgr = cv2.matchTemplate(haystack_img, tpl["bgr"], cv2.TM_CCOEFF_NORMED)
            _, max_val, _, max_loc = cv2.minMaxLoc(res_bgr)
            
            x, y = max_loc
            if max_val < confidence:
                return None, float(max_val)

            if check_active_color:
                patch_bgr = haystack_img[y:y+h, x:x+w]
                ok, color_score = self._verify_patch(
                    patch_bgr, tpl,
                    min_color_score=confidence,
                    check_active_color=True,
                    min_sat_ratio=0.35,
                    min_val_ratio=0.58,
                )
                if not ok:
                    return None, color_score
                return Point(x + w // 2, y + h // 2), color_score

            return Point(x + w // 2, y + h // 2), float(max_val)
        except Exception:
            return None, 0.0

    def stable_click(self, x, y, drag_protection=0.04, on_status=None, relief_move=False):
        """Moves to (x,y), waits briefly for UI stability, then clicks cleanly without drift."""
        x, y = int(x), int(y)
        
        # 1. Move to target
        self.backend.move_to(x, y, duration=0.02)
        
        # 2. Brief stabilization for WebGL hover/focus
        self.sleep_with_failsafe(drag_protection)
        
        # 3. Click with explicit coordinate lock
        self.backend.mouse_down(x, y)
        self.sleep_with_failsafe(0.03)
        self.backend.mouse_up(x, y)
        
        # 4. Optional small relief move
        if relief_move:
            self.backend.move_rel(20, 20, duration=0.02)

    def find_image(self, image_name, timeout=1.0, confidence=0.80, on_status=None):
        """Searches for an image without clicking it. Returns Point or False."""
        full_path = os.path.join(self.script_dir, image_name)
        if not os.path.exists(full_path):
            return False

        start_time = time.time()
        while True:
            if self.check_failsafe(): return False
            haystack_img = self.backend.screenshot_bgr()
            pos, score = self._opencv_locate(full_path, haystack_img, confidence=confidence)
            if pos and score >= confidence and pos.x >= self.ignore_left:
                return pos
            if time.time() - start_time >= timeout:
                break
            self.sleep_with_failsafe(0.03)
        return False

    def find_and_click(self, image_name, timeout=5, offset_x=0, offset_y=0, confidence=0.80, ready_indicator=None, on_status=None):
        """Fast search & click with color verification, optional smart submenu early-exit, and ESC."""
        if on_status: on_status(f"Szukam: {image_name}...")
        
        full_path = os.path.join(self.script_dir, image_name)
        if not os.path.exists(full_path):
            if on_status: on_status(f"Błąd: Brak pliku {image_name}")
            return False

        ready_path = os.path.join(self.script_dir, ready_indicator) if ready_indicator else None
        if ready_path and not os.path.exists(ready_path):
            ready_path = None

        # Reject greyed-out disabled states on send button and explorer treasure skill buttons
        check_active = (image_name == "wyslij_zielony.png" or image_name.endswith("_poszukiwania.png"))
        start_time = time.time()
        ready_seen_at = None
        self._last_find_confirmed_ready = False
        self._last_find_best_score = 0.0

        while time.time() - start_time < timeout:
            if self.check_failsafe(): return False
            
            haystack_img = self.backend.screenshot_bgr()
            haystack_gray = cv2.cvtColor(haystack_img, cv2.COLOR_BGR2GRAY)
            pos, score = self._opencv_locate(
                full_path, haystack_img, confidence=confidence,
                haystack_gray=haystack_gray, check_active_color=check_active
            )
            if score is not None and score > self._last_find_best_score:
                self._last_find_best_score = float(score)
            
            if pos and score >= confidence:
                if pos.x < self.ignore_left:
                    if on_status: on_status(f"Pominięto (Strefa Powiadomień): {image_name}")
                    continue
                    
                final_x = pos.x + offset_x + self.offset_x
                final_y = pos.y + offset_y + self.offset_y
                
                if on_status: on_status(f"Klikam: {image_name} na ({final_x}, {final_y})")
                
                self.stable_click(final_x, final_y, on_status=on_status)
                return pos
            
            # Smart early-exit: wait 0.50s after ready_indicator (krotkie_poszukiwania.png) is visible
            # so submenu animations fully settle before confirming the target skill is absent/locked.
            if ready_path:
                r_pos, r_score = self._opencv_locate(
                    ready_path, haystack_img, confidence=0.72, haystack_gray=haystack_gray
                )
                if r_pos and r_score >= 0.72:
                    if ready_seen_at is None:
                        ready_seen_at = time.time()
                    elif time.time() - ready_seen_at >= 0.50:
                        self._last_find_confirmed_ready = True
                        return False
            
            if on_status and score is not None:
                on_status(f"Szukam: {image_name} ({int(score*100)}%) - [Cel: >{int(confidence*100)}%]")
            
            self.sleep_with_failsafe(0.03)
            
        return False

    def _compute_scroll_pos(self, ekipa_pos, pin_pos, star_pos):
        """Calculates a point reliably inside the Star Menu scrollable grid."""
        screen_w, screen_h = self.backend.size()
        if ekipa_pos and pin_pos:
            scroll_x = (ekipa_pos.x + pin_pos.x) // 2
            if ekipa_pos.y - pin_pos.y > 150:
                # Tabs are at the bottom of the Star Menu
                scroll_y = (ekipa_pos.y + pin_pos.y) // 2
            else:
                # Tabs are at the top of the Star Menu (below title bar)
                scroll_y = ekipa_pos.y + 120
        elif ekipa_pos:
            scroll_x = ekipa_pos.x + 140
            scroll_y = ekipa_pos.y + 120
            if star_pos and scroll_y > star_pos.y - 60:
                scroll_y = max(100, ekipa_pos.y - 120)
        elif star_pos:
            scroll_x = star_pos.x
            scroll_y = max(100, star_pos.y - 200)
        else:
            scroll_x = screen_w // 2
            scroll_y = screen_h // 2

        scroll_x = max(50, min(screen_w - 50, int(scroll_x)))
        scroll_y = max(50, min(screen_h - 50, int(scroll_y)))
        return Point(scroll_x, scroll_y)

    def _compute_menu_roi(self, ekipa_pos, pin_pos, star_pos):
        """Calculates a tight, accurate (x, y, w, h) ROI wrapping the 9x4 Star Menu specialist grid."""
        screen_w, screen_h = self.backend.size()
        if not ekipa_pos:
            return None, Point(min(screen_w - 50, max(50, screen_w // 2)), 100)

        # In TSO 9x4 Star Menu: Col 1 is ~80px left of ekipa tab; Col 9 is just left of pin_pos
        left = max(0, int(ekipa_pos.x) - 135)
        if pin_pos:
            right = min(screen_w, max(int(pin_pos.x) + 35, int(ekipa_pos.x) + 435))
        else:
            right = min(screen_w, int(ekipa_pos.x) + 450)

        if pin_pos and (ekipa_pos.y - pin_pos.y > 150):
            # Tabs at bottom of Star Menu (confirmed layout: pin top-right, ekipa bottom-left)
            top = max(0, int(pin_pos.y) + 38)
            bottom = min(screen_h, int(ekipa_pos.y) - 18)
        else:
            # Tabs at top of Star Menu fallback
            top = max(0, int(ekipa_pos.y) + 2)
            bottom = min(screen_h, int(ekipa_pos.y) + 340)
            if star_pos and (star_pos.y - ekipa_pos.y <= 150):
                top = max(0, int(ekipa_pos.y) - 320)
                bottom = max(top + 120, int(ekipa_pos.y) - 15)

        rw = max(250, right - left)
        rh = max(160, bottom - top)
        roi = (left, top, min(rw, screen_w - left), min(rh, screen_h - top))

        # Neutral park position safely outside the Star Menu so hover tooltips NEVER cover columns 2-8!
        park_x = right + 40 if (right + 40) < (screen_w - 40) else max(40, left - 40)
        park_y = max(60, min(screen_h - 60, top + 20))
        return roi, Point(park_x, park_y)

    def _grab_menu_bgr(self):
        """Captures the Star Menu ROI (or full viewport fallback) and returns (bgr_img, offset_x, offset_y)."""
        if self.menu_roi:
            rx, ry, rw, rh = self.menu_roi
            img = self.backend.screenshot_bgr(region=(rx, ry, rw, rh))
            return img, rx, ry
        img = self.backend.screenshot_bgr()
        return img, 0, 0

    def _roi_changed(self, gray_before, gray_after, threshold=1.0):
        """Returns True if the Star Menu content visually shifted after scrolling."""
        if gray_before is None or gray_after is None:
            return True
        if gray_before.shape != gray_after.shape:
            return True
        return float(np.mean(np.abs(gray_before.astype(np.float32) - gray_after.astype(np.float32)))) >= threshold

    def _park_cursor(self):
        """Moves cursor to a neutral spot outside the Star Menu grid so hover tooltips don't cover icons."""
        if self.park_pos:
            self.backend.move_to(self.park_pos.x, self.park_pos.y, duration=0.02)

    def scroll_menu(self, scroll_pos):
        if not scroll_pos: return
        self.backend.move_to(scroll_pos.x, scroll_pos.y, duration=0.05)
        for _ in range(4):
            if self.check_failsafe(): break
            self.backend.scroll(-400)
            self.sleep_with_failsafe(0.015)
        self._park_cursor()
        self.sleep_with_failsafe(0.08)

    def _scroll_to_edge(self, scroll_pos, direction_sign, max_batches=15):
        """Adaptively scrolls to the very top (+1) or very bottom (-1) and resets live page state."""
        if not scroll_pos: return
        self.backend.move_to(scroll_pos.x, scroll_pos.y, duration=0.05)
        self.sleep_with_failsafe(0.04)

        prev_bgr, _, _ = self._grab_menu_bgr()
        prev_gray = cv2.cvtColor(prev_bgr, cv2.COLOR_BGR2GRAY)
        unchanged_batches = 0

        for _ in range(max_batches):
            if self.check_failsafe(): break
            for _ in range(4):
                if self.check_failsafe(): break
                self.backend.scroll(500 * direction_sign)
                self.sleep_with_failsafe(0.015)
            self.sleep_with_failsafe(0.06)

            curr_bgr, _, _ = self._grab_menu_bgr()
            curr_gray = cv2.cvtColor(curr_bgr, cv2.COLOR_BGR2GRAY)
            if not self._roi_changed(prev_gray, curr_gray):
                unchanged_batches += 1
                if unchanged_batches >= 2:
                    break
            else:
                unchanged_batches = 0
            prev_gray = curr_gray

        # Reset live scroll-shifted state when returning to the start edge
        self.blacklisted_coords = []
        self.click_history = []
        self.scroll_step_idx = 0

        self._park_cursor()
        self.sleep_with_failsafe(0.08)

    def scroll_top(self, scroll_pos):
        self._scroll_to_edge(scroll_pos, direction_sign=1, max_batches=15)
        
    def scroll_bottom(self, scroll_pos):
        self._scroll_to_edge(scroll_pos, direction_sign=-1, max_batches=18)

    def _sort_grid_order(self, candidates, bot_type="explorer"):
        """Sorts matched specialists in visual reading order: row-by-row, left-to-right."""
        if not candidates:
            return []
        reverse_rows = (bot_type == "geologist")
        # Sort primarily by Y to cluster into visual rows (tolerance 28px handles slight icon crop variance)
        by_y = sorted(candidates, key=lambda c: c["y"], reverse=reverse_rows)
        rows = []
        for cand in by_y:
            placed = False
            for row in rows:
                if abs(cand["y"] - row["y"]) <= 28:
                    row["items"].append(cand)
                    placed = True
                    break
            if not placed:
                rows.append({"y": cand["y"], "items": [cand]})

        ordered = []
        for row in rows:
            row["items"].sort(key=lambda c: c["x"])
            ordered.extend(row["items"])
        return ordered

    def scan_page_explorers(self, explorer_files, bot_type="explorer", on_status=None):
        """Scans the clean 4x9 Star Menu ROI once and returns ALL unhandled active specialists in strict reading order."""
        if on_status: on_status("Skanowanie widoku 4x9...")
        
        roi_bgr, ox, oy = self._grab_menu_bgr()
        roi_gray = cv2.cvtColor(roi_bgr, cv2.COLOR_BGR2GRAY)
        
        # Pre-filter (0.55) + masked BGR face verification (0.68) catches pale/unstarred explorers reliably
        # while staying well above max cross-explorer confusion (0.514) and rejecting greyed-out busy units.
        gray_min_conf = 0.55
        color_min_conf = 0.68
        best_match = {"score": 0.0, "file": ""}
        raw_candidates = []
        
        for plik in explorer_files:
            if self.check_failsafe(): return []
            full_path = os.path.join(self.script_dir, plik)
            if not os.path.exists(full_path): continue
            if os.path.getsize(full_path) < 500: continue
            
            tpl = self._load_template(full_path)
            if tpl is None: continue
            h, w = tpl["h"], tpl["w"]
            if roi_gray.shape[0] < h or roi_gray.shape[1] < w:
                continue
            
            res = cv2.matchTemplate(roi_gray, tpl["gray"], cv2.TM_CCOEFF_NORMED)
            loc = np.where(res >= gray_min_conf)
            
            # Guard against massive false-positives (flat dummy templates matching flat backgrounds)
            if len(loc[0]) > 2500:
                continue
            
            if not loc[0].size:
                _, max_val, _, _ = cv2.minMaxLoc(res)
                if max_val > best_match["score"]:
                    best_match = {"score": float(max_val), "file": plik}
                continue
            
            # Non-Maximum Suppression per template: inspect highest-scoring pixels first
            scores = res[loc]
            order = np.argsort(scores)[::-1]
            tpl_peaks = []
            for idx in order:
                ly = int(loc[0][idx])
                lx = int(loc[1][idx])
                cx = lx + w // 2
                cy = ly + h // 2
                if any(abs(cx - p[0]) < 22 and abs(cy - p[1]) < 22 for p in tpl_peaks):
                    continue
                tpl_peaks.append((cx, cy))
                
                # Verify masked face BGR correlation + active saturation/brightness
                patch_bgr = roi_bgr[ly:ly+h, lx:lx+w]
                ok, color_score = self._verify_patch(
                    patch_bgr, tpl,
                    min_color_score=color_min_conf,
                    check_active_color=True,
                    use_face_mask=True
                )
                if not ok:
                    if color_score > best_match["score"]:
                        best_match = {"score": float(color_score), "file": plik}
                    continue
                
                screen_x = ox + cx
                screen_y = oy + cy
                if screen_x < self.ignore_left:
                    continue
                
                raw_candidates.append({
                    "file": plik,
                    "x": screen_x,
                    "y": screen_y,
                    "score": color_score,
                })
        
        # Cross-template deduplication: per grid slot (25px), keep the highest-scoring template
        raw_candidates.sort(key=lambda c: c["score"], reverse=True)
        unique_slots = []
        for cand in raw_candidates:
            if any(abs(cand["x"] - u["x"]) < 25 and abs(cand["y"] - u["y"]) < 25 for u in unique_slots):
                continue
            if self.is_blacklisted(cand["x"], cand["y"]):
                continue
            if self.is_recently_clicked(cand["x"], cand["y"]):
                continue
            unique_slots.append(cand)
        
        ordered = self._sort_grid_order(unique_slots, bot_type=bot_type)
        if not ordered and on_status and best_match["score"] > 0.4:
            on_status(f"Najbliższy: {best_match['file']} ({int(best_match['score']*100)}%) - [Cel: >{int(color_min_conf*100)}%]")
        return ordered

    def scan_for_explorer(self, explorer_files, bot_type="explorer", on_status=None):
        """Backwards-compatible single-unit scan: clicks the first active specialist in reading order."""
        ordered = self.scan_page_explorers(explorer_files, bot_type=bot_type, on_status=on_status)
        if not ordered:
            return None
        chosen = ordered[0]
        plik = chosen["file"]
        pos_x, pos_y = chosen["x"], chosen["y"]
        final_x = pos_x + self.offset_x
        final_y = pos_y + self.offset_y
        
        if on_status: on_status(f"Wybieram: {plik} ({int(chosen['score']*100)}%, na stronie: {len(ordered)})")
        self.stable_click(final_x, final_y, on_status=on_status, relief_move=False)
        self.click_history.append((pos_x, pos_y, time.time()))
        pos = Point(pos_x, pos_y)
        self.last_explorer_pos = pos
        self.sleep_with_failsafe(0.12)
        return plik, pos

    def _is_star_menu_x(self, mx, my):
        """Returns True if an X close button coordinate belongs to the Star Menu itself (right of pin_pos)."""
        if not self.star_menu_pin_pos:
            return False
        # Star Menu X always sits immediately to the RIGHT of the pin icon (+15..+55px, same Y +/-28px)
        dx = mx - self.star_menu_pin_pos.x
        return -5 <= dx <= 60 and abs(my - self.star_menu_pin_pos.y) < 28

    def _find_specialist_popup_x(self):
        """Returns the (x, y) of an open specialist popup's X close button, or None if no popup is open."""
        screen_w, screen_h = self.backend.size()
        cap_h = int(screen_h * 0.68)
        haystack = self.backend.screenshot_bgr(region=(0, 0, screen_w, cap_h))
        ui_x_path = os.path.join(self.script_dir, self.UI_X)
        matches = self._opencv_locate_all(ui_x_path, haystack, confidence=0.58)
        popup_xs = [pt for pt in matches if not self._is_star_menu_x(pt[0], pt[1]) and pt[1] < screen_h * 0.65]
        if not popup_xs:
            return None
        popup_xs.sort(key=lambda pt: pt[1])
        return popup_xs[0]

    def _wait_popup_closed(self, timeout=1.2):
        """Waits until the specialist popup window has completely closed so it NEVER covers the 4x9 Star Menu."""
        # Brief initial settle so TSO WebGL processes the Send/Close click
        self.sleep_with_failsafe(0.16)
        start = time.time()
        while time.time() - start < timeout:
            if self.check_failsafe():
                return
            if self._find_specialist_popup_x() is None:
                return
            self.sleep_with_failsafe(0.05)

    def _close_specialist_window(self, idx, on_status=None):
        """Quickly closes the specialist popup window without ever closing the Star Menu."""
        popup_x = self._find_specialist_popup_x()
        if popup_x:
            target_x, target_y = popup_x
            if on_status: on_status(f"Zamykam okno specjalisty na ({target_x}, {target_y})")
            self.stable_click(target_x + self.offset_x, target_y + self.offset_y, drag_protection=0.02, on_status=on_status)
        else:
            # Fallback for idx == 0 when star_menu_pin_pos wasn't known
            screen_w, screen_h = self.backend.size()
            haystack = self.backend.screenshot_bgr()
            ui_x_path = os.path.join(self.script_dir, self.UI_X)
            matches = self._opencv_locate_all(ui_x_path, haystack, confidence=0.53)
            required_matches = 1 if idx > 0 else 2
            if len(matches) >= required_matches:
                specialist_close_buttons = [pt for pt in matches if pt[1] < screen_h * 0.60 and not self._is_star_menu_x(pt[0], pt[1])]
                if specialist_close_buttons:
                    specialist_close_buttons.sort(key=lambda pt: pt[1])
                    tx, ty = specialist_close_buttons[0]
                    if on_status: on_status(f"Zamykam okno specjalisty (fallback) na ({tx}, {ty})")
                    self.stable_click(tx + self.offset_x, ty + self.offset_y, drag_protection=0.02, on_status=on_status)
        self._park_cursor()
        self._wait_popup_closed(timeout=1.0)

    def _dispatch_single_candidate(self, cand, explorer_tasks, bot_type="explorer", on_status=None):
        """Clicks a single specialist from the 4x9 page queue and assigns their configured task."""
        plik_found = cand["file"]
        pos = Point(cand["x"], cand["y"])
        final_x = pos.x + self.offset_x
        final_y = pos.y + self.offset_y

        if on_status: on_status(f"Wybieram: {plik_found} ({int(cand['score']*100)}%)")
        self.stable_click(final_x, final_y, on_status=on_status, relief_move=False)
        self.click_history.append((pos.x, pos.y, time.time()))
        self.last_explorer_pos = pos
        self.sleep_with_failsafe(0.14)

        task_steps = explorer_tasks.get(plik_found, [])
        success = True
        failed_step_idx = None
        confirmed_missing_skill = False

        for idx, step in enumerate(task_steps):
            if self.check_failsafe():
                success = False
                break
            ready_ind = None
            if idx == 1 and step.endswith("_poszukiwania.png") and step != "krotkie_poszukiwania.png":
                ready_ind = "krotkie_poszukiwania.png"
                current_timeout = 2.4
            elif idx == 0:
                current_timeout = 2.8
            else:
                current_timeout = 1.8

            step_conf = 0.75 if idx == 0 else 0.72
            if not self.find_and_click(step, timeout=current_timeout, confidence=step_conf, ready_indicator=ready_ind, on_status=on_status):
                if on_status: on_status(f"Brak {step} dla {plik_found}. Szybkie zamykanie okna...")
                best_sc = getattr(self, "_last_find_best_score", 0.0)
                conf_ready = getattr(self, "_last_find_confirmed_ready", False)
                self._log(
                    f"FAIL step[{idx}]={step} (best={best_sc:.2f}, submenu_ready={conf_ready}) "
                    f"for {plik_found} at ({pos.x},{pos.y}) scroll_idx={self.scroll_step_idx}"
                )
                self._close_specialist_window(idx, on_status=on_status)
                success = False
                failed_step_idx = idx
                # Only permanently blacklist if submenu genuinely loaded without this skill (not transient click lag!)
                confirmed_missing_skill = (idx > 0 and (conf_ready or ready_ind is None))
                break

            # Park cursor immediately after clicking step 0 (szukanie_skarbu.png) so hover glow/tooltips
            # NEVER cover or alter the submenu buttons (e.g. artefaktu_poszukiwania.png)!
            if idx == 0:
                self._park_cursor()
                self.sleep_with_failsafe(0.08)

        # Mark this grid slot as handled on the current 4x9 view so it's never double-clicked
        self.blacklisted_coords.append((pos.x, pos.y))

        if not success:
            # Permanently blacklist across passes ONLY when confirmed skill is missing in the rendered submenu!
            if confirmed_missing_skill and failed_step_idx is not None and failed_step_idx > 0:
                self.pass_blacklist.append((self.scroll_step_idx, pos.x, pos.y))
                shifted_y = pos.y + (self.scroll_step_y if bot_type == "geologist" else -self.scroll_step_y)
                self.pass_blacklist.append((self.scroll_step_idx + 1, pos.x, shifted_y))
            return False

        # Immediately park cursor OUTSIDE Star Menu and wait for popup to finish closing!
        self._park_cursor()
        self._wait_popup_closed(timeout=1.2)
        self._log(f"SENT {plik_found} at ({pos.x},{pos.y}) scroll_idx={self.scroll_step_idx}")
        return True

    def _adaptive_step_scroll(self, scroll_pos, bot_type="explorer"):
        """Scrolls gently (~2 rows = 140px) using 2x120-unit notches with minimal screenshot overhead."""
        direction_sign = 1 if bot_type == "geologist" else -1
        before_bgr, _, _ = self._grab_menu_bgr()
        before_gray = cv2.cvtColor(before_bgr, cv2.COLOR_BGR2GRAY)

        self.backend.move_to(scroll_pos.x, scroll_pos.y, duration=0.03)
        # Send 2 gentle standard notches (exact 2-row 140px step measured in TSO) then check once
        for _ in range(2):
            if self.check_failsafe(): break
            self.backend.scroll(120 * direction_sign)
            self.sleep_with_failsafe(0.03)

        self._park_cursor()
        self.sleep_with_failsafe(0.09)

        curr_bgr, _, _ = self._grab_menu_bgr()
        curr_gray = cv2.cvtColor(curr_bgr, cv2.COLOR_BGR2GRAY)
        moved = self._roi_changed(before_gray, curr_gray)

        # Fallback if WebGL ignored the first gentle batch (not yet at end)
        if not moved and not self.check_failsafe():
            self.backend.move_to(scroll_pos.x, scroll_pos.y, duration=0.02)
            self.backend.scroll(240 * direction_sign)
            self._park_cursor()
            self.sleep_with_failsafe(0.10)
            curr_bgr, _, _ = self._grab_menu_bgr()
            curr_gray = cv2.cvtColor(curr_bgr, cv2.COLOR_BGR2GRAY)
            moved = self._roi_changed(before_gray, curr_gray)

        if moved:
            if bot_type == "geologist":
                self.shift_blacklist(self.scroll_step_y)
            else:
                self.shift_blacklist(-self.scroll_step_y)
            self.scroll_step_idx += 1
        return moved

    def execute_task_cycle(self, explorer_files, explorer_tasks, scroll_pos, bot_type="explorer", on_status=None):
        """Legacy single-unit wrapper kept for compatibility with diagnostics/tests."""
        max_scrolls = 40
        unchanged_scrolls = 0
        for i in range(max_scrolls):
            if self.check_failsafe(): break
            ordered = self.scan_page_explorers(explorer_files, bot_type=bot_type, on_status=on_status)
            if ordered:
                ok = self._dispatch_single_candidate(ordered[0], explorer_tasks, bot_type=bot_type, on_status=on_status)
                return True if ok else "RETRY_SAME_PAGE"
            moved = self._adaptive_step_scroll(scroll_pos, bot_type=bot_type)
            if not moved:
                unchanged_scrolls += 1
                if unchanged_scrolls >= 2:
                    break
            else:
                unchanged_scrolls = 0
        return False

    def run_bot(self, config, on_progress=None, on_status=None):
        self.stop_requested = False
        self.click_history = []
        self.blacklisted_coords = []
        self.pass_blacklist = []
        self.scroll_step_idx = 0
        self.menu_roi = None
        self.park_pos = None
        self.star_menu_pin_pos = None

        mode_name = getattr(self.backend, "name", "desktop")
        try:
            with open(self.log_path, "w", encoding="utf-8") as f:
                f.write(f"=== BOT SESSION START: {time.strftime('%Y-%m-%d %H:%M:%S')} | mode={mode_name} | lag={self.lag_buffer}s | turbo={self.turbo_mode} ===\n")
        except Exception:
            pass

        if mode_name == "cdp":
            ok, conn_msg = self.backend.ensure_connected()
            if not ok:
                self._log(f"ERROR CDP: {conn_msg}")
                return conn_msg
            self._log(f"CDP attached: viewport={self.backend.size()}, url={getattr(self.backend, '_tab_url', '')}")
        
        if on_status: on_status("Bot startuje...")
        if self.check_failsafe(): return "Zatrzymano (ESC)"
        
        # Check if Star Menu is already open (Ekipa tab visible) before clicking Star button
        already_open = self.find_image(self.UI_EKIPA, timeout=0.5, confidence=0.70, on_status=on_status)
        if already_open:
            if on_status: on_status("Menu Gwiazdy jest już otwarte.")
            star_pos = self.find_image(self.UI_STAR, timeout=0.5, confidence=0.70, on_status=on_status)
        else:
            star_pos = self.find_and_click(self.UI_STAR, timeout=10, confidence=0.70, on_status=on_status)
            if not star_pos:
                self._log("ERROR: Could not find gwiazda.png")
                return "Nie znaleziono Menu Gwiazdy"
            self.sleep_with_failsafe(0.45)

        # ENSURE PIN IS ON (locate WITHOUT clicking if already pinned!)
        pin_pos = self.find_image(self.UI_PIN_ON, timeout=0.7, confidence=0.72, on_status=on_status)
        if pin_pos:
            if on_status: on_status("Menu jest już przypięte.")
        else:
            pin_pos = self.find_and_click(self.UI_PIN_OFF, timeout=1.5, confidence=0.72, on_status=on_status)
            if not pin_pos:
                if on_status: on_status("Nie udało się przypiąć menu (może już jest?)")
            if self.check_failsafe(): return "Zatrzymano (ESC)"

        self.star_menu_pin_pos = pin_pos

        ekipa_pos = self.find_and_click(self.UI_EKIPA, timeout=3, confidence=0.70, on_status=on_status)
        if not ekipa_pos:
            self._log("ERROR: Could not find ekipa.png")
            return "Nie znaleziono zakładki Ekipa. Czy Menu Gwiazdy jest otwarte?"
            
        self.sleep_with_failsafe(0.25)
        
        scroll_pos = self._compute_scroll_pos(ekipa_pos, pin_pos, star_pos)
        self.menu_roi, self.park_pos = self._compute_menu_roi(ekipa_pos, pin_pos, star_pos)
        self._log(f"Geometry: star={star_pos}, pin={pin_pos}, ekipa={ekipa_pos}, scroll={scroll_pos}, roi={self.menu_roi}, park={self.park_pos}")
        if on_status: on_status(f"Obszar Menu Gwiazdy gotowy (lag: {'0.05s TURBO' if self.turbo_mode else f'{self.lag_buffer:.1f}s'})")
        
        bot_type = config.get("type", "explorer")
        if bot_type == "geologist":
            self.scroll_bottom(scroll_pos)
        else:
            self.scroll_top(scroll_pos)
        self._park_cursor()

        count = 0
        max_count = config.get("max_count", 999)
        explorer_files = config.get("explorers", [])
        explorer_tasks = config.get("explorer_tasks", {}) 
        
        if not explorer_tasks and "task_steps" in config:
            explorer_tasks = {f: config["task_steps"] for f in explorer_files}

        # Page-by-page 4x9 dispatch loop:
        # 1) Snapshot ALL active unhandled specialists on the clean 4x9 view (no popup open!).
        # 2) Dispatch EVERY specialist from that 4x9 snapshot in strict reading order WITHOUT scrolling.
        # 3) Re-verify the clean 4x9 view once; ONLY when 0 remain, scroll down 2 rows (140px).
        # 4) Repeat full passes from start to end until an entire pass dispatches 0 units!
        pass_num = 1
        while count < max_count and not self.stop_requested and not self.check_failsafe():
            sent_in_pass = 0
            unchanged_scrolls = 0
            max_scrolls = 40

            for scroll_iter in range(max_scrolls):
                if count >= max_count or self.stop_requested or self.check_failsafe():
                    break

                # Keep clearing the current 4x9 page completely before scrolling!
                while count < max_count and not self.stop_requested and not self.check_failsafe():
                    self._park_cursor()
                    self._wait_popup_closed(timeout=1.2)

                    page_queue = self.scan_page_explorers(explorer_files, bot_type=bot_type, on_status=on_status)
                    if not page_queue:
                        break

                    self._log(f"PAGE pass={pass_num} scroll_idx={self.scroll_step_idx}: queued {len(page_queue)} units")
                    for q_idx, cand in enumerate(page_queue):
                        if count >= max_count or self.stop_requested or self.check_failsafe():
                            break
                        if on_status:
                            on_status(f"Strona {self.scroll_step_idx + 1} ({q_idx + 1}/{len(page_queue)}): {cand['file']}")
                        dispatched = self._dispatch_single_candidate(cand, explorer_tasks, bot_type=bot_type, on_status=on_status)
                        if dispatched:
                            count += 1
                            sent_in_pass += 1
                            if on_progress:
                                on_progress(count)
                            if self.turbo_mode:
                                self.sleep_with_failsafe(0.05)
                            else:
                                self.sleep_with_failsafe(self.lag_buffer)
                        else:
                            self.sleep_with_failsafe(0.05)

                if count >= max_count or self.stop_requested or self.check_failsafe():
                    break

                # Entire 4x9 view is now cleared -> scroll down 2 rows (or up for geologists)
                direction = "w górę" if bot_type == "geologist" else "w dół"
                if on_status: on_status(f"Przewijam {direction} (strona {self.scroll_step_idx + 2})...")
                moved = self._adaptive_step_scroll(scroll_pos, bot_type=bot_type)
                if not moved:
                    unchanged_scrolls += 1
                    if unchanged_scrolls >= 2:
                        break
                else:
                    unchanged_scrolls = 0

            # End of full pass: repeat from start if at least 1 unit was sent in this pass
            if count < max_count and sent_in_pass > 0 and not self.stop_requested and not self.check_failsafe():
                pass_num += 1
                self._log(f"=== PASS {pass_num - 1} FINISHED ({sent_in_pass} sent) -> STARTING PASS {pass_num} ===")
                if on_status: on_status(f"Koniec pętli — rozpoczynam sprawdzenie #{pass_num} od początku...")
                if bot_type == "geologist":
                    self.scroll_bottom(scroll_pos)
                else:
                    self.scroll_top(scroll_pos)
                self._park_cursor()
                continue
            break
            
        if getattr(self.backend, "name", "desktop") == "desktop":
            self.backend.move_to(100, 100, duration=0.3)
        else:
            self._park_cursor()
        unit_name = "geologów" if bot_type == "geologist" else "odkrywców"
        self._log(f"=== BOT SESSION END: Wysłano {count} {unit_name} ===")
        return f"Wysłano {count} {unit_name}."

    # ==================================================================
    # ZNAJDKI (PINKY CLICKER — MAGENTA COLLECTIBLES GATHERING)
    # ==================================================================

    @staticmethod
    def detect_pinky_collectibles(img_bgr, tolerance=30, target_bgr=(255, 0, 255), min_area=2, dedup_radius=18):
        """Finds magenta (#FF00FF) collectible centroids in a BGR screenshot (Pinky Clicker algorithm)."""
        tol = int(tolerance)
        lower = np.array([max(0, c - tol) for c in target_bgr], dtype=np.uint8)
        upper = np.array([min(255, c + tol) for c in target_bgr], dtype=np.uint8)
        mask = cv2.inRange(img_bgr, lower, upper)
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        # Sort larger contours first so centroids of main blobs win deduplication
        contours = sorted(contours, key=cv2.contourArea, reverse=True)
        points = []
        for cnt in contours:
            if cv2.contourArea(cnt) > min_area:
                m = cv2.moments(cnt)
                if m["m00"] != 0:
                    cx = int(m["m10"] / m["m00"])
                    cy = int(m["m01"] / m["m00"])
                    if not any(abs(cx - px) < dedup_radius and abs(cy - py) < dedup_radius for px, py in points):
                        points.append((cx, cy))
        # Sort top-to-bottom, left-to-right for clean sweep
        points.sort(key=lambda pt: (pt[1] // 40, pt[0]))
        return points

    def _close_any_obstructing_window(self, on_status=None):
        """Closes any open popup/building window (ikona_x_zamknij.png) so collectibles aren't covered."""
        pos = self.find_image(self.UI_X, timeout=0.05, confidence=0.78)
        if pos:
            if on_status: on_status(f"Zamykam okno zasłaniające mapę ({pos.x}, {pos.y})...")
            self.stable_click(pos.x + self.offset_x, pos.y + self.offset_y, drag_protection=0.03)
            self.sleep_with_failsafe(0.35)
            return True
        return False

    def test_scan_collectibles(self, tolerance=30):
        """One-shot read-only scan of the current game view returning the count & coords of detected collectibles."""
        mode_name = getattr(self.backend, "name", "desktop")
        if mode_name == "cdp":
            ok, err = self.backend.ensure_connected()
            if not ok:
                return {"ok": False, "count": 0, "message": err}
        try:
            img_bgr = self.backend.screenshot_bgr()
            pts = self.detect_pinky_collectibles(img_bgr, tolerance=tolerance)
            return {
                "ok": True,
                "count": len(pts),
                "points": pts[:30],
                "message": f"Wykryto {len(pts)} znajdziek w bieżącym widoku (tolerancja ±{int(tolerance)})."
            }
        except Exception as e:
            return {"ok": False, "count": 0, "message": f"Błąd skanowania: {e}"}

    def _handle_collectible_view(self, sector_key=None, tolerance=30, action_delay=0.45, on_status=None, on_progress=None, total_counter=None):
        """Switches to a sector (if given), closes obstructing popups, and clicks all detected collectibles."""
        if self.check_failsafe():
            return 0

        if sector_key is not None:
            if on_status: on_status(f"Sektor {sector_key}: przełączam widok...")
            vw, vh = self.backend.size()
            # Focus game canvas safely near upper-middle area (matching pinky_clicker.py)
            self.stable_click(vw // 2, min(200, max(80, vh // 5)), drag_protection=0.02)
            self.sleep_with_failsafe(0.08)
            self.backend.press_key(str(sector_key), hold=0.08)
            self.sleep_with_failsafe(0.55)

        if self.check_failsafe():
            return 0

        self._close_any_obstructing_window(on_status=on_status)

        img_bgr = self.backend.screenshot_bgr()
        vw, vh = img_bgr.shape[1], img_bgr.shape[0]
        raw_points = self.detect_pinky_collectibles(img_bgr, tolerance=tolerance)

        # Avoid top/bottom HUD edges (25px margin) to prevent accidental HUD misclicks
        points = [
            (px, py) for (px, py) in raw_points
            if 20 <= px < vw - 20 and 25 <= py < vh - 25 and px >= self.ignore_left
        ]

        label = f"Sektor {sector_key}" if sector_key is not None else "Bieżący widok"
        if not points:
            if on_status: on_status(f"{label}: brak znajdziek.")
            return 0

        self._log(f"COLLECTIBLES {label}: found {len(points)} targets")
        clicked = 0
        for idx, (px, py) in enumerate(points):
            if self.stop_requested or self.check_failsafe():
                break
            self._close_any_obstructing_window(on_status=on_status)
            if on_status: on_status(f"{label}: zbieram znajdkę {idx + 1}/{len(points)} ({px}, {py})")
            self.stable_click(px + self.offset_x, py + self.offset_y, drag_protection=0.04)
            clicked += 1
            if total_counter is not None:
                total_counter[0] += 1
                if on_progress:
                    on_progress(total_counter[0])
            self.sleep_with_failsafe(action_delay)

        return clicked

    def run_collectibles(self, config, on_progress=None, on_status=None):
        """Runs Pinky Clicker collectible gathering across selected sectors (1-9) or current view."""
        self.stop_requested = False
        mode_name = getattr(self.backend, "name", "desktop")

        tolerance = int(config.get("tolerance", 30))
        scope = config.get("scope", "sectors") # "sectors" or "current"
        sectors = config.get("sectors") or list("123456789")
        loops_mode = config.get("loops", "auto") # "auto" (until 0 found), "0" (infinite), or positive int
        action_delay = 0.20 if self.turbo_mode else max(0.25, float(self.lag_buffer))

        try:
            with open(self.log_path, "w", encoding="utf-8") as f:
                f.write(
                    f"=== COLLECTIBLES SESSION START: {time.strftime('%Y-%m-%d %H:%M:%S')} "
                    f"| mode={mode_name} | scope={scope} | tol={tolerance} | delay={action_delay:.2f}s ===\n"
                )
        except Exception:
            pass

        if mode_name == "cdp":
            ok, conn_msg = self.backend.ensure_connected()
            if not ok:
                self._log(f"ERROR CDP: {conn_msg}")
                return conn_msg

        if on_status: on_status("Rozpoczynam zbieranie znajdziek...")
        if self.check_failsafe(): return "Zatrzymano (ESC)"

        total = [0]

        if scope == "current":
            self._handle_collectible_view(
                sector_key=None,
                tolerance=tolerance,
                action_delay=action_delay,
                on_status=on_status,
                on_progress=on_progress,
                total_counter=total,
            )
            self._log(f"=== COLLECTIBLES END (current view): Zebrano {total[0]} ===")
            return f"Zebrano {total[0]} znajdziek (bieżący widok)."

        # Multi-sector loop (1-9)
        max_loops = None
        auto_stop = False
        if str(loops_mode) == "auto":
            auto_stop = True
        else:
            try:
                parsed = int(loops_mode)
                max_loops = parsed if parsed > 0 else None
            except ValueError:
                auto_stop = True

        loop_num = 0
        while not self.stop_requested and not self.check_failsafe():
            loop_num += 1
            if on_status: on_status(f"Okrążenie wyspy #{loop_num} (sektory: {''.join(str(s) for s in sectors)})...")
            found_in_loop = 0

            for sec in sectors:
                if self.stop_requested or self.check_failsafe():
                    break
                found_in_loop += self._handle_collectible_view(
                    sector_key=str(sec),
                    tolerance=tolerance,
                    action_delay=action_delay,
                    on_status=on_status,
                    on_progress=on_progress,
                    total_counter=total,
                )

            self._log(f"COLLECTIBLES loop #{loop_num}: gathered={found_in_loop}, total={total[0]}")

            if self.stop_requested or self.check_failsafe():
                break
            if auto_stop and found_in_loop == 0:
                break
            if max_loops is not None and loop_num >= max_loops:
                break

            if on_status: on_status(f"Koniec okrążenia #{loop_num} (zebrano {found_in_loop}). Krótka przerwa...")
            self.sleep_with_failsafe(1.5)

        self._log(f"=== COLLECTIBLES SESSION END: Zebrano {total[0]} znajdziek ===")
        return f"Zebrano {total[0]} znajdziek ({loop_num} okr.)."

    def stop(self):
        self.stop_requested = True
