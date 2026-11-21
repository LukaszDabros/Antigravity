from collections import namedtuple
import pyautogui
import time
import os
import ctypes
import json
import cv2
import numpy as np

Point = namedtuple('Point', ['x', 'y'])

class BotEngine:
    def __init__(self, script_dir):
        self.script_dir = script_dir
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
        self.log_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "bot_execution.log")

        # TSO-style "FailSafe": corner of the screen
        pyautogui.FAILSAFE = True
        pyautogui.PAUSE = 0.01 
        
        # DPI Awareness removed to align with Windows logical coordinates (fixing offset clicks)
        pass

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
        """Checks if STOP was requested via UI or ESC key."""
        if self.stop_requested: return True
        # ESC Key (0x1B) check via User32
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

    def _verify_patch(self, patch_bgr, tpl, min_color_score=0.68, check_active_color=True, use_face_mask=False):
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
            if sat_ratio < 0.48 or val_ratio < 0.68:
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
                    check_active_color=True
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
        pyautogui.moveTo(x, y, duration=0.02)
        
        # 2. Brief stabilization for WebGL hover/focus
        self.sleep_with_failsafe(drag_protection)
        
        # 3. Click with explicit coordinate lock
        pyautogui.mouseDown(x=x, y=y)
        self.sleep_with_failsafe(0.03)
        pyautogui.mouseUp(x=x, y=y)
        
        # 4. Optional small relief move
        if relief_move:
            pyautogui.moveRel(20, 20, duration=0.02)

    def find_image(self, image_name, timeout=1.0, confidence=0.80, on_status=None):
        """Searches for an image on screen without clicking it. Returns Point or False."""
        full_path = os.path.join(self.script_dir, image_name)
        if not os.path.exists(full_path):
            return False

        start_time = time.time()
        while True:
            if self.check_failsafe(): return False
            haystack_img = cv2.cvtColor(np.array(pyautogui.screenshot()), cv2.COLOR_RGB2BGR)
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

        while time.time() - start_time < timeout:
            if self.check_failsafe(): return False
            
            haystack_img = cv2.cvtColor(np.array(pyautogui.screenshot()), cv2.COLOR_RGB2BGR)
            haystack_gray = cv2.cvtColor(haystack_img, cv2.COLOR_BGR2GRAY)
            pos, score = self._opencv_locate(
                full_path, haystack_img, confidence=confidence,
                haystack_gray=haystack_gray, check_active_color=check_active
            )
            
            if pos and score >= confidence:
                if pos.x < self.ignore_left:
                    if on_status: on_status(f"Pominięto (Strefa Powiadomień): {image_name}")
                    continue
                    
                final_x = pos.x + offset_x + self.offset_x
                final_y = pos.y + offset_y + self.offset_y
                
                if on_status: on_status(f"Klikam: {image_name} na ({final_x}, {final_y})")
                
                self.stable_click(final_x, final_y, on_status=on_status)
                return pos
            
            # Smart early-exit: if the submenu already rendered (ready_indicator visible) for >=0.20s
            # and the target skill button is still absent/greyed-out, fail immediately instead of waiting!
            if ready_path:
                r_pos, r_score = self._opencv_locate(
                    ready_path, haystack_img, confidence=0.75, haystack_gray=haystack_gray
                )
                if r_pos and r_score >= 0.75:
                    if ready_seen_at is None:
                        ready_seen_at = time.time()
                    elif time.time() - ready_seen_at >= 0.20:
                        return False
            
            if on_status and score is not None:
                on_status(f"Szukam: {image_name} ({int(score*100)}%) - [Cel: >{int(confidence*100)}%]")
            
            self.sleep_with_failsafe(0.03)
            
        return False

    def _compute_scroll_pos(self, ekipa_pos, pin_pos, star_pos):
        """Calculates a point reliably inside the Star Menu scrollable grid."""
        screen_w, screen_h = pyautogui.size()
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
        screen_w, screen_h = pyautogui.size()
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
        """Captures the Star Menu ROI (or full screen fallback) and returns (bgr_img, offset_x, offset_y)."""
        if self.menu_roi:
            rx, ry, rw, rh = self.menu_roi
            img = cv2.cvtColor(np.array(pyautogui.screenshot(region=(rx, ry, rw, rh))), cv2.COLOR_RGB2BGR)
            return img, rx, ry
        img = cv2.cvtColor(np.array(pyautogui.screenshot()), cv2.COLOR_RGB2BGR)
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
            pyautogui.moveTo(self.park_pos.x, self.park_pos.y, duration=0.02)

    def scroll_menu(self, scroll_pos):
        if not scroll_pos: return
        pyautogui.moveTo(scroll_pos.x, scroll_pos.y, duration=0.05)
        for _ in range(4):
            if self.check_failsafe(): break
            pyautogui.scroll(-400)
            self.sleep_with_failsafe(0.015)
        self._park_cursor()
        self.sleep_with_failsafe(0.08)

    def _scroll_to_edge(self, scroll_pos, direction_sign, max_batches=15):
        """Adaptively scrolls to the very top (+1) or very bottom (-1) and resets live page state."""
        if not scroll_pos: return
        pyautogui.moveTo(scroll_pos.x, scroll_pos.y, duration=0.05)
        self.sleep_with_failsafe(0.04)

        prev_bgr, _, _ = self._grab_menu_bgr()
        prev_gray = cv2.cvtColor(prev_bgr, cv2.COLOR_BGR2GRAY)
        unchanged_batches = 0

        for _ in range(max_batches):
            if self.check_failsafe(): break
            for _ in range(4):
                if self.check_failsafe(): break
                pyautogui.scroll(500 * direction_sign)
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
        
        # Pre-filter (0.58) catches unstarred & subpixel-shifted WebGL icons;
        # masked BGR face verification (0.72) + active saturation/brightness prevents false background matches.
        gray_min_conf = 0.58
        color_min_conf = 0.72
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
        screen_w, screen_h = pyautogui.size()
        cap_h = int(screen_h * 0.68)
        haystack = cv2.cvtColor(np.array(pyautogui.screenshot(region=(0, 0, screen_w, cap_h))), cv2.COLOR_RGB2BGR)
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
            screen_w, screen_h = pyautogui.size()
            haystack = cv2.cvtColor(np.array(pyautogui.screenshot()), cv2.COLOR_RGB2BGR)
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

        for idx, step in enumerate(task_steps):
            if self.check_failsafe():
                success = False
                break
            ready_ind = None
            if idx == 1 and step.endswith("_poszukiwania.png") and step != "krotkie_poszukiwania.png":
                ready_ind = "krotkie_poszukiwania.png"
                current_timeout = 2.0
            elif idx == 0:
                current_timeout = 2.8
            else:
                current_timeout = 1.6

            if not self.find_and_click(step, timeout=current_timeout, confidence=0.75, ready_indicator=ready_ind, on_status=on_status):
                if on_status: on_status(f"Brak {step} dla {plik_found}. Szybkie zamykanie okna...")
                self._log(f"FAIL step[{idx}]={step} for {plik_found} at ({pos.x},{pos.y}) scroll_idx={self.scroll_step_idx}")
                self._close_specialist_window(idx, on_status=on_status)
                success = False
                failed_step_idx = idx
                break

        # Mark this grid slot as handled on the current 4x9 view so it's never double-clicked
        self.blacklisted_coords.append((pos.x, pos.y))

        if not success:
            # Permanently blacklist across passes when confirmed skill is missing (idx > 0),
            # including its 1-scroll-step shifted position so adjacent overlap rows aren't re-opened on pass 2+!
            if failed_step_idx is not None and failed_step_idx > 0:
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
        """Scrolls gently (~2 rows = 140px) using 120-unit notches so no row in a 4x9 Star Menu is skipped."""
        direction_sign = 1 if bot_type == "geologist" else -1
        before_bgr, _, _ = self._grab_menu_bgr()
        before_gray = cv2.cvtColor(before_bgr, cv2.COLOR_BGR2GRAY)

        pyautogui.moveTo(scroll_pos.x, scroll_pos.y, duration=0.03)
        moved = False
        for attempt in range(4):
            if self.check_failsafe(): break
            delta = (120 if attempt < 2 else 240) * direction_sign
            pyautogui.scroll(delta)
            self.sleep_with_failsafe(0.04)

            curr_bgr, _, _ = self._grab_menu_bgr()
            curr_gray = cv2.cvtColor(curr_bgr, cv2.COLOR_BGR2GRAY)
            if self._roi_changed(before_gray, curr_gray):
                moved = True
                if attempt == 0 and not self.check_failsafe():
                    pyautogui.scroll(120 * direction_sign)
                    self.sleep_with_failsafe(0.03)
                break

        self._park_cursor()
        self.sleep_with_failsafe(0.10)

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

        try:
            with open(self.log_path, "w", encoding="utf-8") as f:
                f.write(f"=== BOT SESSION START: {time.strftime('%Y-%m-%d %H:%M:%S')} | lag={self.lag_buffer}s | turbo={self.turbo_mode} ===\n")
        except Exception:
            pass
        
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
            
        pyautogui.moveTo(100, 100, duration=0.3)
        unit_name = "geologów" if bot_type == "geologist" else "odkrywców"
        self._log(f"=== BOT SESSION END: Wysłano {count} {unit_name} ===")
        return f"Wysłano {count} {unit_name}."

    def stop(self):
        self.stop_requested = True
