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
        self.lag_buffer = 0.5   # Configurable lag buffer (s) - controls pacing of EVERY step + server confirmation
        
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
        self.ui_scale = 1.0 # Auto-calibrated UI scale factor (handles TSO Auto UI scale, browser zoom, Windows DPI)
        self.scroll_step_y = 140 # Exact measured 2-row shift (2 x 70px at 1.0x) in TSO 4x9 Star Menu for 2-notch scroll
        self.turbo_mode = False
        self.templates = {} # Cache: (path, scale) -> dict(bgr, gray, h, w, mask, face_bgr_norm, sat, val)
        self.menu_roi = None # (x, y, w, h) bounding box of Star Menu scrollable grid
        self.park_pos = None # Neutral cursor position outside grid to prevent hover tooltips blocking scans
        self.star_menu_pin_pos = None # Star Menu's own pin position (to distinguish Star Menu X from specialist popup X)
        base_log_dir = log_dir if log_dir else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.log_path = os.path.join(base_log_dir, "bot_execution.log")

        # Treasure search stopwatch dial green-fill ranges (1/4, 2/4, 3/4, 4/4 green)
        # Prevents ANY confusion between krotkie (~30%), srednie (~53%), dlugie (~76%), bdlugie (~96%)
        self.STOPWATCH_RANGES = {
            "krotkie_poszukiwania.png": (0.08, 0.42, 0.28),
            "srednie_poszukiwania.png": (0.42, 0.64, 0.53),
            "dlugie_poszukiwania.png": (0.64, 0.87, 0.76),
            "bdlugie_poszukiwania.png": (0.87, 1.01, 0.96),
        }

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
        """Toggles Turbo Mode (fast dispatch overriding manual lag slider)."""
        self.turbo_mode = bool(enabled)
        if not enabled: self.click_history = []

    def _step_delay(self, kind):
        """
        Computes step-specific pacing from self.lag_buffer (when TURBO is off) so moving the
        delay slider visibly slows down / speeds up EVERY step (unit click -> skill -> green OK -> server confirm).
        """
        if self.turbo_mode:
            return {
                "after_unit": 0.16,
                "after_step0": 0.20,
                "after_step1": 0.18,
                "after_send": 0.22,
                "between_units": 0.10,
            }.get(kind, 0.15)
        lag = max(0.1, float(self.lag_buffer))
        if kind == "after_unit":
            return max(0.22, min(1.6, lag * 0.50))
        if kind == "after_step0":
            return max(0.28, min(2.0, lag * 0.65))
        if kind == "after_step1":
            return max(0.28, min(2.0, lag * 0.65))
        if kind == "after_send":
            return max(0.30, min(2.0, lag * 0.60))
        if kind == "between_units":
            return lag
        return max(0.20, lag * 0.50)

    def _s(self, px):
        """Scales a 1.0x baseline pixel distance by the detected UI scale factor."""
        return max(1, int(round(float(px) * self.ui_scale)))

    def is_recently_clicked(self, x, y, radius_x=25, radius_y=35, duration=None):
        """Checks if (x,y) was clicked recently to avoid double-clicking before UI updates."""
        rx = self._s(radius_x)
        ry = self._s(radius_y)
        if duration is None:
            duration = 2.0 if self.turbo_mode else max(3.0, self.lag_buffer + 2.0)
        now = time.time()
        # Clean up old history
        self.click_history = [h for h in self.click_history if now - h[2] < duration]
        
        for h_x, h_y, h_time in self.click_history:
            if abs(x - h_x) < rx and abs(y - h_y) < ry:
                return True
        return False

    def is_blacklisted(self, x, y, radius_x=25, radius_y=35):
        """Checks if (x,y) matches a specialist who failed to dispatch on this page or scroll index."""
        rx = self._s(radius_x)
        ry = self._s(radius_y)
        for bx, by in self.blacklisted_coords:
            if abs(x - bx) < rx and abs(y - by) < ry:
                return True
        for b_idx, bx, by in self.pass_blacklist:
            if b_idx == self.scroll_step_idx and abs(x - bx) < rx and abs(y - by) < ry:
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

    def _load_template(self, needle_path, scale=None):
        """Loads and caches BGR, grayscale, face-mask (excluding corner stars/badges), and HSV stats at any scale."""
        sc = float(self.ui_scale if scale is None else scale)
        sc_key = round(sc, 3)
        cache_key = (needle_path, sc_key)
        if cache_key in self.templates:
            return self.templates[cache_key]

        base_key = (needle_path, 1.0)
        if base_key in self.templates:
            base_bgr = self.templates[base_key]["bgr"]
        else:
            base_bgr = cv2.imread(needle_path, cv2.IMREAD_COLOR)
            if base_bgr is None:
                return None

        if abs(sc_key - 1.0) > 0.005:
            bh, bw = base_bgr.shape[:2]
            nw = max(4, int(round(bw * sc_key)))
            nh = max(4, int(round(bh * sc_key)))
            interp = cv2.INTER_AREA if sc_key < 1.0 else cv2.INTER_CUBIC
            bgr = cv2.resize(base_bgr, (nw, nh), interpolation=interp)
        else:
            bgr = base_bgr

        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV)
        h, w = bgr.shape[:2]

        # Build face mask ignoring corner badges (top-right skill star, top-left glow, bottom-right badge)
        # so both skilled and unskilled specialists of the same type match reliably at any UI scale
        mask = np.ones((h, w), dtype=bool)
        if h >= max(20, int(round(35 * sc_key))) and w >= max(14, int(round(22 * sc_key))):
            tr_h = min(h, max(6, int(round(16 * sc_key))))
            tr_w = max(0, w - max(6, int(round(14 * sc_key))))
            tl_h = min(h, max(4, int(round(10 * sc_key))))
            tl_w = min(w, max(4, int(round(10 * sc_key))))
            br_h = max(0, h - max(4, int(round(10 * sc_key))))
            br_w = max(0, w - max(4, int(round(10 * sc_key))))
            mask[0:tr_h, tr_w:w] = False
            mask[0:tl_h, 0:tl_w] = False
            mask[br_h:h, br_w:w] = False

        masked_bgr = bgr[mask].astype(np.float32).ravel()
        masked_bgr -= masked_bgr.mean()
        masked_norm = float(np.linalg.norm(masked_bgr))

        tpl = {
            "bgr": bgr,
            "gray": gray,
            "h": h,
            "w": w,
            "scale": sc_key,
            "mask": mask,
            "masked_bgr": masked_bgr,
            "masked_norm": masked_norm,
            "sat": float(hsv[:, :, 1].mean()),
            "val": float(hsv[:, :, 2].mean()),
            "masked_sat": float(hsv[:, :, 1][mask].mean()),
            "masked_val": float(hsv[:, :, 2][mask].mean()),
        }
        self.templates[cache_key] = tpl
        return tpl

    def _effective_conf(self, base_conf):
        """Slightly relaxes template threshold when UI is rescaled (interpolation blur reduces peak correlation by ~0.04)."""
        if abs(self.ui_scale - 1.0) > 0.02:
            return max(0.50, float(base_conf) - 0.05)
        return float(base_conf)

    def _detect_ui_scale(self, image_name, haystack_img, min_confidence=0.66):
        """
        Detects the actual UI scale factor on the target computer (handles 75%-200% Windows DPI,
        browser zoom, and TSO Auto UI scaling). Fast-paths immediately when 1.0x already scores >= 0.84.
        Returns (scale, Point_or_None, score).
        """
        full_path = os.path.join(self.script_dir, image_name)
        if not os.path.exists(full_path):
            return self.ui_scale, None, 0.0

        # Fast-path: check current ui_scale (default 1.0) first
        pos0, score0 = self._opencv_locate(full_path, haystack_img, confidence=0.0, scale=self.ui_scale)
        if pos0 and score0 >= 0.76:
            return self.ui_scale, pos0, float(score0)

        best_scale = self.ui_scale
        best_pos = pos0
        best_score = float(score0 or 0.0)

        coarse_scales = [
            1.0, 0.70, 0.75, 0.80, 0.85, 0.90, 0.95,
            1.05, 1.10, 1.15, 1.20, 1.25, 1.33, 1.40, 1.50, 1.60, 1.75, 2.00,
        ]
        hh, hw = haystack_img.shape[:2]
        for sc in coarse_scales:
            tpl = self._load_template(full_path, scale=sc)
            if tpl is None or hh < tpl["h"] or hw < tpl["w"]:
                continue
            pos, sc_val = self._opencv_locate(full_path, haystack_img, confidence=0.0, scale=sc)
            if pos and sc_val > best_score:
                best_score = float(sc_val)
                best_scale = float(sc)
                best_pos = pos

        # Fine refinement around best peak (+/- 0.03)
        for delta in (-0.03, -0.015, 0.015, 0.03):
            sc = round(best_scale + delta, 3)
            if sc < 0.60 or sc > 2.20:
                continue
            tpl = self._load_template(full_path, scale=sc)
            if tpl is None or hh < tpl["h"] or hw < tpl["w"]:
                continue
            pos, sc_val = self._opencv_locate(full_path, haystack_img, confidence=0.0, scale=sc)
            if pos and sc_val > best_score:
                best_score = float(sc_val)
                best_scale = float(sc)
                best_pos = pos

        if best_score >= min_confidence:
            return best_scale, best_pos, best_score
        return self.ui_scale, None, best_score

    def _set_ui_scale(self, new_scale):
        """Sets the active UI scale and updates scale-dependent scroll metrics."""
        clamped = max(0.60, min(2.20, float(new_scale)))
        self.ui_scale = round(clamped, 3)
        self.scroll_step_y = max(60, int(round(140 * self.ui_scale)))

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

    def _opencv_locate_all(self, needle_path, haystack_img, confidence=0.75, scale=None, haystack_gray=None):
        """Fast grayscale pre-filter (~22ms) + per-peak BGR verification returning ALL unique matches."""
        try:
            tpl = self._load_template(needle_path, scale=scale)
            if tpl is None: return []
            
            h, w = tpl["h"], tpl["w"]
            if haystack_img.shape[0] < h or haystack_img.shape[1] < w:
                return []
            h_gray = haystack_gray if haystack_gray is not None else cv2.cvtColor(haystack_img, cv2.COLOR_BGR2GRAY)
            res = cv2.matchTemplate(h_gray, tpl["gray"], cv2.TM_CCOEFF_NORMED)
            pre_conf = max(0.45, float(confidence) - 0.10)
            loc = np.where(res >= pre_conf)
            
            # Guard against massive false-positives (flat dummy templates matching flat backgrounds)
            if len(loc[0]) > 2000:
                return []
            if not loc[0].size:
                return []
            
            # Sort by score descending (NMS) so exact peak centers win, then verify each peak in BGR
            scores = res[loc]
            order = np.argsort(scores)[::-1]
            nms_r = max(12, self._s(20))
            seen = []
            points = []
            for idx in order:
                ly, lx = int(loc[0][idx]), int(loc[1][idx])
                center_x = lx + w // 2
                center_y = ly + h // 2
                if any(abs(center_x - p[0]) < nms_r and abs(center_y - p[1]) < nms_r for p in seen):
                    continue
                seen.append((center_x, center_y))
                patch_bgr = haystack_img[ly:ly + h, lx:lx + w]
                bgr_sc = float(cv2.matchTemplate(patch_bgr, tpl["bgr"], cv2.TM_CCOEFF_NORMED)[0][0])
                if bgr_sc >= confidence:
                    points.append((center_x, center_y))
                if len(seen) >= 25:
                    break
            return points
        except Exception:
            return []

    def _opencv_locate(self, needle_path, haystack_img, confidence=0.75, haystack_gray=None, check_active_color=False, scale=None):
        """Fast (~25ms) grayscale pre-filter + exact BGR verification on top candidate patches."""
        try:
            tpl = self._load_template(needle_path, scale=scale)
            if tpl is None: return None, 0.0
            
            h, w = tpl["h"], tpl["w"]
            if haystack_img.shape[0] < h or haystack_img.shape[1] < w:
                return None, 0.0
            h_gray = haystack_gray if haystack_gray is not None else cv2.cvtColor(haystack_img, cv2.COLOR_BGR2GRAY)
            res_gray = cv2.matchTemplate(h_gray, tpl["gray"], cv2.TM_CCOEFF_NORMED)
            _, max_g, _, max_loc = cv2.minMaxLoc(res_gray)

            # Fast reject if even grayscale peak is well below target confidence
            if confidence > 0.0 and max_g < max(0.35, confidence - 0.14):
                return None, float(max_g)

            # Check top-3 distinct grayscale peaks in BGR so a bright color-accurate button beats a grayscale decoy
            best_pt = None
            best_score = -1.0
            best_any_score = 0.0
            work = res_gray.copy()
            sup_rx = max(8, w // 2)
            sup_ry = max(8, h // 2)
            for _ in range(3):
                _, g_val, _, loc_xy = cv2.minMaxLoc(work)
                if g_val < max(0.30, confidence - 0.16) and best_any_score > 0.0:
                    break
                x, y = loc_xy
                patch_bgr = haystack_img[y:y + h, x:x + w]
                if check_active_color:
                    ok, color_score = self._verify_patch(
                        patch_bgr, tpl,
                        min_color_score=confidence,
                        check_active_color=True,
                        min_sat_ratio=0.35,
                        min_val_ratio=0.58,
                    )
                    if color_score > best_any_score:
                        best_any_score = float(color_score)
                    if ok and color_score > best_score:
                        best_score = float(color_score)
                        best_pt = Point(x + w // 2, y + h // 2)
                        break
                else:
                    color_score = float(cv2.matchTemplate(patch_bgr, tpl["bgr"], cv2.TM_CCOEFF_NORMED)[0][0])
                    if color_score > best_any_score:
                        best_any_score = color_score
                    if color_score >= confidence and color_score > best_score:
                        best_score = color_score
                        best_pt = Point(x + w // 2, y + h // 2)
                        if color_score >= max(confidence + 0.08, 0.85):
                            break
                # Suppress this peak before inspecting next candidate
                y0, y1 = max(0, y - sup_ry), min(work.shape[0], y + sup_ry + 1)
                x0, x1 = max(0, x - sup_rx), min(work.shape[1], x + sup_rx + 1)
                work[y0:y1, x0:x1] = -1.0

            if best_pt is not None:
                return best_pt, best_score
            return None, float(best_any_score)
        except Exception:
            return None, 0.0

    def stable_click(self, x, y, drag_protection=None, on_status=None, relief_move=False):
        """
        Unity WebGL-safe click:
        1. Moves to (x, y) and waits for Unity EventSystem to process OnPointerEnter.
        2. Holds mouse button down (95-160ms) so Unity processes OnPointerDown across a full frame.
        3. Releases mouse button AND keeps cursor stationary on (x, y) for 120-200ms BEFORE returning,
           so subsequent _park_cursor() / move_to() NEVER cancels OnPointerClick in the same Unity frame!
        """
        x, y = int(x), int(y)
        lag = max(0.1, float(self.lag_buffer))
        if self.turbo_mode:
            pre_hover = 0.07 if drag_protection is None else max(0.05, float(drag_protection))
            hold_ms = 0.10
            post_stay = 0.12
        else:
            scale_extra = min(0.08, max(0.0, (lag - 0.3) * 0.05))
            pre_hover = (0.09 + scale_extra) if drag_protection is None else max(0.06, float(drag_protection))
            hold_ms = 0.12 + scale_extra
            post_stay = 0.15 + scale_extra

        # 1. Move to target and let Unity register hover
        self.backend.move_to(x, y, duration=0.02)
        self.sleep_with_failsafe(pre_hover)
        
        # 2. Press & hold across >= 1-2 Unity WebGL frames
        self.backend.mouse_down(x, y)
        self.sleep_with_failsafe(hold_ms)
        self.backend.mouse_up(x, y)

        # 3. CRITICAL: Keep cursor on target after release so Unity finishes OnPointerClick before cursor moves!
        self.sleep_with_failsafe(post_stay)
        
        # 4. Optional small relief move
        if relief_move:
            self.backend.move_rel(20, 20, duration=0.02)

    def find_image(self, image_name, timeout=1.0, confidence=0.80, on_status=None, region=None, auto_scale=False):
        """Searches for an image without clicking it. Returns Point (in full screenshot coords) or False."""
        full_path = os.path.join(self.script_dir, image_name)
        if not os.path.exists(full_path):
            return False

        eff_conf = self._effective_conf(confidence)
        start_time = time.time()
        while True:
            if self.check_failsafe(): return False
            ox, oy = (int(region[0]), int(region[1])) if region else (0, 0)
            haystack_img = self.backend.screenshot_bgr(region=region) if region else self.backend.screenshot_bgr()
            if auto_scale:
                sc, pos, score = self._detect_ui_scale(image_name, haystack_img, min_confidence=eff_conf)
                if pos and score >= eff_conf:
                    abs_pos = Point(ox + pos.x, oy + pos.y)
                    if abs_pos.x >= self.ignore_left:
                        if abs(sc - self.ui_scale) > 0.01:
                            self._set_ui_scale(sc)
                        return abs_pos
            else:
                pos, score = self._opencv_locate(full_path, haystack_img, confidence=eff_conf)
                if pos and score >= eff_conf:
                    abs_pos = Point(ox + pos.x, oy + pos.y)
                    if abs_pos.x >= self.ignore_left:
                        return abs_pos
            if time.time() - start_time >= timeout:
                break
            self.sleep_with_failsafe(0.03)
        return False

    @staticmethod
    def _measure_stopwatch_dial(patch_bgr):
        """Measures (green_px, cream_px, green_ratio) inside a treasure stopwatch button's central dial."""
        if patch_bgr is None or patch_bgr.size == 0:
            return 0, 0, 0.0
        ih, iw = patch_bgr.shape[:2]
        if ih < 12 or iw < 12:
            return 0, 0, 0.0
        hsv = cv2.cvtColor(patch_bgr, cv2.COLOR_BGR2HSV)
        green_mask = (hsv[:, :, 0] >= 35) & (hsv[:, :, 0] <= 85) & (hsv[:, :, 1] >= 60) & (hsv[:, :, 2] >= 40)
        b, g, r = patch_bgr[:, :, 0], patch_bgr[:, :, 1], patch_bgr[:, :, 2]
        cream_mask = (r >= 175) & (g >= 155) & (b >= 120) & (~green_mask)
        yy, xx = np.ogrid[:ih, :iw]
        dial = ((yy - ih * 0.50) / (ih * 0.36)) ** 2 + ((xx - iw * 0.50) / (iw * 0.32)) ** 2 <= 1.0
        gc = int((green_mask & dial).sum())
        cc = int((cream_mask & dial).sum())
        total = gc + cc
        return gc, cc, (gc / total if total > 0 else 0.0)

    def _locate_treasure_stopwatch(self, target_name, haystack_img, confidence=0.72, haystack_gray=None):
        """
        Ultra-fast (~30ms) treasure-search stopwatch locator (krotkie/srednie/dlugie/bdlugie).
        Pre-filters in grayscale (35x faster than 4x BGR!), verifies BGR & strictly classifies
        each stopwatch dial by green-fill fraction (1/4 vs 2/4 vs 3/4 vs 4/4 green) so krotkie
        can NEVER click dlugie (or vice versa).
        """
        if target_name not in self.STOPWATCH_RANGES:
            return None, 0.0

        min_g, max_g, ideal_g = self.STOPWATCH_RANGES[target_name]
        h_gray = haystack_gray if haystack_gray is not None else cv2.cvtColor(haystack_img, cv2.COLOR_BGR2GRAY)
        cand_conf = max(0.52, float(confidence) - 0.14)
        min_green_px = max(8, int(round(14 * (self.ui_scale ** 2))))
        min_dial_px = max(25, int(round(60 * (self.ui_scale ** 2))))
        nms_r = max(14, self._s(22))
        hh, hw = h_gray.shape[:2]

        # Fast-path: check target template first (~25ms); only fall back to sibling shape detectors if needed!
        sibling = "srednie_poszukiwania.png" if target_name != "srednie_poszukiwania.png" else "dlugie_poszukiwania.png"
        search_order = [target_name, sibling]

        best_point = None
        best_rank = -1.0
        best_score = 0.0

        for pass_idx, tpl_name in enumerate(search_order):
            p = os.path.join(self.script_dir, tpl_name)
            if not os.path.exists(p):
                continue
            tpl = self._load_template(p)
            if tpl is None or hh < tpl["h"] or hw < tpl["w"]:
                continue
            th, tw = tpl["h"], tpl["w"]
            res = cv2.matchTemplate(h_gray, tpl["gray"], cv2.TM_CCOEFF_NORMED)
            loc = np.where(res >= cand_conf)
            if not loc[0].size or len(loc[0]) > 2500:
                continue
            scores = res[loc]
            order = np.argsort(scores)[::-1]
            seen = []
            for idx in order:
                ly, lx = int(loc[0][idx]), int(loc[1][idx])
                cx, cy = lx + tw // 2, ly + th // 2
                if any(abs(cx - s[0]) < nms_r and abs(cy - s[1]) < nms_r for s in seen):
                    continue
                seen.append((cx, cy))
                patch = haystack_img[ly:ly + th, lx:lx + tw]
                gc, cc, ratio = self._measure_stopwatch_dial(patch)
                if gc < min_green_px or (gc + cc) < min_dial_px:
                    continue
                if min_g <= ratio < max_g:
                    bgr_sc = float(cv2.matchTemplate(patch, tpl["bgr"], cv2.TM_CCOEFF_NORMED)[0][0])
                    rank = bgr_sc + (0.06 if tpl_name == target_name else 0.0) - abs(ratio - ideal_g) * 0.5
                    if rank > best_rank:
                        best_rank = rank
                        best_score = max(bgr_sc, confidence)
                        best_point = Point(cx, cy)
                if len(seen) >= 12:
                    break
            # If the target template itself already found a valid dial-verified match, skip sibling scan!
            if pass_idx == 0 and best_point is not None:
                break

        return best_point, best_score

    def find_and_click(self, image_name, timeout=5, offset_x=0, offset_y=0, confidence=0.80, ready_indicator=None, on_status=None, region=None, auto_scale=False):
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
        eff_conf = self._effective_conf(confidence)
        ready_conf = self._effective_conf(0.72)
        start_time = time.time()
        ready_seen_at = None
        self._last_find_confirmed_ready = False
        self._last_find_best_score = 0.0

        while time.time() - start_time < timeout:
            if self.check_failsafe(): return False
            
            ox, oy = (int(region[0]), int(region[1])) if region else (0, 0)
            haystack_img = self.backend.screenshot_bgr(region=region) if region else self.backend.screenshot_bgr()
            haystack_gray = cv2.cvtColor(haystack_img, cv2.COLOR_BGR2GRAY)
            if image_name in self.STOPWATCH_RANGES:
                pos, score = self._locate_treasure_stopwatch(
                    image_name, haystack_img, confidence=eff_conf, haystack_gray=haystack_gray
                )
            elif auto_scale and not check_active:
                sc, pos, score = self._detect_ui_scale(image_name, haystack_img, min_confidence=eff_conf)
                if pos and score >= eff_conf and abs(sc - self.ui_scale) > 0.01:
                    self._set_ui_scale(sc)
            else:
                pos, score = self._opencv_locate(
                    full_path, haystack_img, confidence=eff_conf,
                    haystack_gray=haystack_gray, check_active_color=check_active
                )
            if score is not None and score > self._last_find_best_score:
                self._last_find_best_score = float(score)
            
            if pos and score >= eff_conf:
                abs_pos = Point(ox + pos.x, oy + pos.y)
                if abs_pos.x < self.ignore_left:
                    if on_status: on_status(f"Pominięto (Strefa Powiadomień): {image_name}")
                    continue
                    
                final_x = abs_pos.x + offset_x + self.offset_x
                final_y = abs_pos.y + offset_y + self.offset_y
                
                if on_status: on_status(f"Klikam: {image_name} na ({final_x}, {final_y})")
                
                self.stable_click(final_x, final_y, on_status=on_status)
                return abs_pos
            
            # Smart early-exit: wait 0.50s after ready_indicator (krotkie_poszukiwania.png) is visible
            # so submenu animations fully settle before confirming the target skill is absent/locked.
            if ready_path:
                r_pos, r_score = self._opencv_locate(
                    ready_path, haystack_img, confidence=ready_conf, haystack_gray=haystack_gray
                )
                if r_pos and r_score >= ready_conf:
                    if ready_seen_at is None:
                        ready_seen_at = time.time()
                    elif time.time() - ready_seen_at >= 0.50:
                        self._last_find_confirmed_ready = True
                        return False
            
            if on_status and score is not None:
                on_status(f"Szukam: {image_name} ({int(score*100)}%) - [Cel: >{int(eff_conf*100)}%]")
            
            self.sleep_with_failsafe(0.03)
            
        return False

    def _is_valid_star_pin(self, ekipa_pos, pin_pos):
        """Validates that a detected pin icon sits in the Star Menu's top-right header relative to ekipa_pos."""
        if not ekipa_pos or not pin_pos:
            return False
        dx = pin_pos.x - ekipa_pos.x
        dy = ekipa_pos.y - pin_pos.y
        return (
            self._s(200) <= dx <= self._s(560)
            and self._s(180) <= dy <= self._s(480)
        )

    def _pin_search_region(self, ekipa_pos):
        """Returns the tight Star Menu top-right header ROI where pinezka/pinezka_on MUST appear."""
        screen_w, screen_h = self.backend.size()
        x0 = max(0, int(ekipa_pos.x) + self._s(220))
        x1 = min(screen_w, int(ekipa_pos.x) + self._s(550))
        y0 = max(0, int(ekipa_pos.y) - self._s(470))
        y1 = min(screen_h, int(ekipa_pos.y) - self._s(190))
        if x1 - x0 < 40 or y1 - y0 < 40:
            return None
        return (x0, y0, x1 - x0, y1 - y0)

    def _compute_scroll_pos(self, ekipa_pos, pin_pos, star_pos):
        """Calculates a point reliably inside the Star Menu scrollable grid (ALWAYS above bottom tabs)."""
        screen_w, screen_h = self.backend.size()
        valid_pin = pin_pos if self._is_valid_star_pin(ekipa_pos, pin_pos) else None
        if ekipa_pos and valid_pin:
            scroll_x = (ekipa_pos.x + valid_pin.x) // 2
            scroll_y = (ekipa_pos.y + valid_pin.y) // 2
        elif ekipa_pos:
            # In TSO, Star Menu tabs (Ekipa) are ALWAYS at the bottom of the Star Menu!
            scroll_x = ekipa_pos.x + self._s(155)
            scroll_y = ekipa_pos.y - self._s(165)
        elif star_pos:
            scroll_x = star_pos.x
            scroll_y = max(100, star_pos.y - self._s(220))
        else:
            scroll_x = screen_w // 2
            scroll_y = screen_h // 2

        scroll_x = max(50, min(screen_w - 50, int(scroll_x)))
        scroll_y = max(50, min(screen_h - 50, int(scroll_y)))
        return Point(scroll_x, scroll_y)

    def _compute_menu_roi(self, ekipa_pos, pin_pos, star_pos):
        """Calculates a tight, scale-aware (x, y, w, h) ROI wrapping the 9x4 Star Menu specialist grid."""
        screen_w, screen_h = self.backend.size()
        if not ekipa_pos:
            return None, Point(min(screen_w - 50, max(50, screen_w // 2)), 100)

        valid_pin = pin_pos if self._is_valid_star_pin(ekipa_pos, pin_pos) else None

        # In TSO 9x4 Star Menu: Col 1 is ~135px left of ekipa tab; Col 9 is just left of pin_pos (+435px right of ekipa)
        left = max(0, int(ekipa_pos.x) - self._s(135))
        if valid_pin:
            right = min(screen_w, max(int(valid_pin.x) + self._s(35), int(ekipa_pos.x) + self._s(435)))
            top = max(0, int(valid_pin.y) + self._s(38))
            bottom = min(screen_h, int(ekipa_pos.y) - self._s(18))
        else:
            # Tabs are ALWAYS at the bottom of the Star Menu in TSO -> grid is strictly ABOVE ekipa_pos!
            right = min(screen_w, int(ekipa_pos.x) + self._s(445))
            top = max(0, int(ekipa_pos.y) - self._s(320))
            bottom = min(screen_h, max(top + self._s(160), int(ekipa_pos.y) - self._s(18)))

        rw = max(self._s(250), right - left)
        rh = max(self._s(160), bottom - top)
        roi = (left, top, min(rw, screen_w - left), min(rh, screen_h - top))

        # Neutral park position safely outside the Star Menu so hover tooltips NEVER cover columns 2-8!
        park_margin = self._s(40)
        park_x = right + park_margin if (right + park_margin) < (screen_w - 40) else max(40, left - park_margin)
        park_y = max(60, min(screen_h - 60, top + self._s(20)))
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
        # Sort primarily by Y to cluster into visual rows (tolerance scales with ui_scale)
        row_tol = max(14, self._s(28))
        by_y = sorted(candidates, key=lambda c: c["y"], reverse=reverse_rows)
        rows = []
        for cand in by_y:
            placed = False
            for row in rows:
                if abs(cand["y"] - row["y"]) <= row_tol:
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
        
        # Pre-filter + masked BGR face verification catches pale/unstarred explorers reliably
        # while staying well above max cross-explorer confusion (0.514) and rejecting greyed-out busy units.
        # Slightly relax by 0.05 when UI is rescaled (interpolation blur lowers raw correlation slightly).
        scaled_ui = abs(self.ui_scale - 1.0) > 0.02
        gray_min_conf = 0.50 if scaled_ui else 0.55
        color_min_conf = 0.62 if scaled_ui else 0.68
        nms_radius = max(12, self._s(22))
        slot_radius = max(14, self._s(25))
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
                if any(abs(cx - p[0]) < nms_radius and abs(cy - p[1]) < nms_radius for p in tpl_peaks):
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
        
        # Cross-template deduplication: per grid slot, keep the highest-scoring template
        raw_candidates.sort(key=lambda c: c["score"], reverse=True)
        unique_slots = []
        for cand in raw_candidates:
            if any(abs(cand["x"] - u["x"]) < slot_radius and abs(cand["y"] - u["y"]) < slot_radius for u in unique_slots):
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
        """Returns True if an X close button coordinate belongs to the Star Menu itself (never close Star Menu!)."""
        if self.star_menu_pin_pos:
            # Star Menu X always sits immediately to the RIGHT of the pin icon (+15..+60px scaled, same Y +/-30px)
            dx = mx - self.star_menu_pin_pos.x
            if -self._s(8) <= dx <= self._s(68) and abs(my - self.star_menu_pin_pos.y) < self._s(32):
                return True
        if self.menu_roi:
            rx, ry, rw, rh = self.menu_roi
            # Even without pin_pos, Star Menu X sits right above the top-right corner of menu_roi
            if (rx + rw - self._s(70)) <= mx <= (rx + rw + self._s(55)) and (ry - self._s(75)) <= my <= (ry + self._s(10)):
                return True
        return False

    def _find_specialist_popup_x(self):
        """Returns the (x, y) of an open specialist popup's X close button, or None if no popup is open."""
        screen_w, screen_h = self.backend.size()
        cap_h = int(screen_h * 0.85)
        haystack = self.backend.screenshot_bgr(region=(0, 0, screen_w, cap_h))
        ui_x_path = os.path.join(self.script_dir, self.UI_X)
        matches = self._opencv_locate_all(ui_x_path, haystack, confidence=self._effective_conf(0.58))
        popup_xs = [pt for pt in matches if not self._is_star_menu_x(pt[0], pt[1]) and pt[1] < screen_h * 0.82]
        if not popup_xs:
            return None
        popup_xs.sort(key=lambda pt: pt[1])
        return popup_xs[0]

    def _wait_popup_closed(self, timeout=1.6):
        """Waits until the specialist popup window has completely closed. Returns True if closed, False if still open."""
        # Brief initial settle so TSO WebGL processes the Send/Close click
        self.sleep_with_failsafe(0.18)
        start = time.time()
        while time.time() - start < timeout:
            if self.check_failsafe():
                return False
            if self._find_specialist_popup_x() is None:
                return True
            self.sleep_with_failsafe(0.06)
        return self._find_specialist_popup_x() is None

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
            matches = self._opencv_locate_all(ui_x_path, haystack, confidence=self._effective_conf(0.53))
            required_matches = 1 if idx > 0 else 2
            if len(matches) >= required_matches:
                specialist_close_buttons = [pt for pt in matches if pt[1] < screen_h * 0.80 and not self._is_star_menu_x(pt[0], pt[1])]
                if specialist_close_buttons:
                    specialist_close_buttons.sort(key=lambda pt: pt[1])
                    tx, ty = specialist_close_buttons[0]
                    if on_status: on_status(f"Zamykam okno specjalisty (fallback) na ({tx}, {ty})")
                    self.stable_click(tx + self.offset_x, ty + self.offset_y, drag_protection=0.02, on_status=on_status)
        self._park_cursor()
        self._wait_popup_closed(timeout=1.0)

    def _dispatch_single_candidate(self, cand, explorer_tasks, bot_type="explorer", on_status=None):
        """Clicks a single specialist from the 4x9 page queue and assigns their configured task with confirmed server send."""
        plik_found = cand["file"]
        pos = Point(cand["x"], cand["y"])
        final_x = pos.x + self.offset_x
        final_y = pos.y + self.offset_y

        if on_status: on_status(f"Wybieram: {plik_found} ({int(cand['score']*100)}%)")
        self.stable_click(final_x, final_y, on_status=on_status, relief_move=False)
        self.click_history.append((pos.x, pos.y, time.time()))
        self.last_explorer_pos = pos
        self.sleep_with_failsafe(self._step_delay("after_unit"))

        task_steps = explorer_tasks.get(plik_found, [])
        success = True
        failed_step_idx = None
        confirmed_missing_skill = False

        for idx, step in enumerate(task_steps):
            if self.check_failsafe():
                success = False
                break
            ready_ind = None
            if idx == 1 and step.endswith("_poszukiwania.png"):
                # Use an always-unlocked sibling stopwatch to confirm the treasure submenu has rendered
                ready_ind = "dlugie_poszukiwania.png" if step == "srednie_poszukiwania.png" else "srednie_poszukiwania.png"
                current_timeout = 2.6
            elif idx == 0:
                current_timeout = 3.0
            else:
                current_timeout = 2.4

            step_conf = 0.75 if idx == 0 else 0.72
            clicked_pos = self.find_and_click(step, timeout=current_timeout, confidence=step_conf, ready_indicator=ready_ind, on_status=on_status)

            # Recovery 0: If step[0] wasn't found (explorer/geologist popup didn't open on first click),
            # click the specialist slot ONCE more cleanly before giving up!
            if not clicked_pos and idx == 0 and getattr(self, "_last_find_best_score", 0.0) < 0.68 and self._find_specialist_popup_x() is None:
                self._log(f"RETRY clicking specialist {plik_found} at ({pos.x},{pos.y}) because popup didn't open")
                self.stable_click(final_x, final_y, on_status=on_status, relief_move=False)
                self.sleep_with_failsafe(self._step_delay("after_unit"))
                clicked_pos = self.find_and_click(step, timeout=1.8, confidence=step_conf, on_status=on_status)

            # Recovery 1: If explorer step[1] failed with submenu_ready=False, check if step[0] (szukanie_skarbu.png)
            # is still on screen (Unity dropped the click) -> re-click step[0] and retry step[1] once!
            if not clicked_pos and idx == 1 and not getattr(self, "_last_find_confirmed_ready", False) and task_steps[0] == "szukanie_skarbu.png":
                retry_p0 = self.find_and_click(task_steps[0], timeout=0.40, confidence=0.74, on_status=on_status)
                if retry_p0:
                    self._park_cursor()
                    self.sleep_with_failsafe(self._step_delay("after_step0"))
                    clicked_pos = self.find_and_click(step, timeout=1.8, confidence=step_conf, ready_indicator=ready_ind, on_status=on_status)

            # Recovery 2: If wyslij_zielony.png failed with high BGR score (>=0.78), the button was still greyed-out
            # (previous skill/deposit click hadn't registered or settled) -> re-click previous step once & retry green OK!
            if not clicked_pos and step == "wyslij_zielony.png" and idx > 0 and getattr(self, "_last_find_best_score", 0.0) >= 0.78:
                prev_step = task_steps[idx - 1]
                self._log(f"RETRY prev step[{idx - 1}]={prev_step} because wyslij_zielony was greyed-out (best={self._last_find_best_score:.2f})")
                retry_prev = self.find_and_click(prev_step, timeout=0.50, confidence=0.70, on_status=on_status)
                if retry_prev:
                    self._park_cursor()
                    self.sleep_with_failsafe(max(0.32, self._step_delay("after_step1")))
                    clicked_pos = self.find_and_click(step, timeout=1.5, confidence=step_conf, on_status=on_status)

            if not clicked_pos:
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
                confirmed_missing_skill = (idx > 0 and step != "wyslij_zielony.png" and (conf_ready or ready_ind is None))
                break

            # Park cursor and give TSO / server proper settle delay after EACH step (controlled by lag_buffer slider!)
            if step == "wyslij_zielony.png":
                self._park_cursor()
                self.sleep_with_failsafe(self._step_delay("after_send"))
            elif idx == 0:
                self._park_cursor()
                self.sleep_with_failsafe(self._step_delay("after_step0"))
            else:
                self._park_cursor()
                self.sleep_with_failsafe(self._step_delay("after_step1"))

        # Mark this grid slot as handled on the current 4x9 view so it's never double-clicked
        self.blacklisted_coords.append((pos.x, pos.y))

        if not success:
            # Permanently blacklist across passes ONLY when confirmed skill is missing in the rendered submenu!
            if confirmed_missing_skill and failed_step_idx is not None and failed_step_idx > 0:
                self.pass_blacklist.append((self.scroll_step_idx, pos.x, pos.y))
                shifted_y = pos.y + (self.scroll_step_y if bot_type == "geologist" else -self.scroll_step_y)
                self.pass_blacklist.append((self.scroll_step_idx + 1, pos.x, shifted_y))
            return False

        # Verify that the specialist popup ACTUALLY closed after clicking wyslij_zielony (server accepted dispatch!)
        closed = self._wait_popup_closed(timeout=1.6)
        if not closed and not self.check_failsafe():
            # Popup stayed open -> server/WebGL missed the green OK click -> try clicking wyslij_zielony once more!
            self._log(f"WARN: Popup still open after send for {plik_found} -> retrying wyslij_zielony.png")
            if self.find_and_click("wyslij_zielony.png", timeout=0.6, confidence=0.72, on_status=on_status):
                self._park_cursor()
                self.sleep_with_failsafe(self._step_delay("after_send"))
                closed = self._wait_popup_closed(timeout=1.8)
            if not closed:
                self._log(f"FAIL send-confirm: popup never closed for {plik_found} at ({pos.x},{pos.y})")
                self._close_specialist_window(len(task_steps), on_status=on_status)
                return False

        self._log(f"SENT {plik_found} at ({pos.x},{pos.y}) scroll_idx={self.scroll_step_idx}")
        return True

    def _adaptive_step_scroll(self, scroll_pos, bot_type="explorer"):
        """Scrolls gently (~2 rows = 140px) with popup guard, canvas focus, hover wiggle, and fallback."""
        direction_sign = 1 if bot_type == "geologist" else -1
        # Ensure no stray specialist popup covers the Star Menu scroll area
        if self._find_specialist_popup_x() is not None:
            self._close_specialist_window(1)
        if hasattr(self.backend, "focus_game_canvas"):
            self.backend.focus_game_canvas()

        before_bgr, _, _ = self._grab_menu_bgr()
        before_gray = cv2.cvtColor(before_bgr, cv2.COLOR_BGR2GRAY)

        # Hover + tiny 2px wiggle so Unity WebGL ScrollRect reliably fires OnPointerEnter before mouseWheel
        self.backend.move_to(scroll_pos.x, scroll_pos.y, duration=0.03)
        self.sleep_with_failsafe(0.04)
        self.backend.move_to(scroll_pos.x + 2, scroll_pos.y + 2, duration=0.02)
        self.sleep_with_failsafe(0.05)
        for _ in range(2):
            if self.check_failsafe(): break
            self.backend.scroll(120 * direction_sign)
            self.sleep_with_failsafe(0.04)

        self._park_cursor()
        self.sleep_with_failsafe(0.18)

        curr_bgr, _, _ = self._grab_menu_bgr()
        curr_gray = cv2.cvtColor(curr_bgr, cv2.COLOR_BGR2GRAY)
        moved = self._roi_changed(before_gray, curr_gray)

        # Fallback if WebGL ignored the first gentle batch (not yet at end)
        if not moved and not self.check_failsafe():
            self.backend.move_to(scroll_pos.x - 10, scroll_pos.y, duration=0.02)
            self.sleep_with_failsafe(0.05)
            self.backend.move_to(scroll_pos.x + 10, scroll_pos.y, duration=0.02)
            self.sleep_with_failsafe(0.05)
            for _ in range(3):
                if self.check_failsafe(): break
                self.backend.scroll(180 * direction_sign)
                self.sleep_with_failsafe(0.04)
            self._park_cursor()
            self.sleep_with_failsafe(0.22)
            curr_bgr, _, _ = self._grab_menu_bgr()
            curr_gray = cv2.cvtColor(curr_bgr, cv2.COLOR_BGR2GRAY)
            moved = self._roi_changed(before_gray, curr_gray)

        if moved:
            if bot_type == "geologist":
                self.shift_blacklist(self.scroll_step_y)
            else:
                self.shift_blacklist(-self.scroll_step_y)
            self.scroll_step_idx += 1
        else:
            diff_val = float(np.mean(np.abs(before_gray.astype(np.float32) - curr_gray.astype(np.float32))))
            self._log(f"SCROLL no-move at scroll_idx={self.scroll_step_idx} (diff={diff_val:.2f})")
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
        self._set_ui_scale(1.0)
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
            # Focus Unity WebGL canvas upfront so the very first Star click never gets swallowed!
            if hasattr(self.backend, "focus_game_canvas"):
                self.backend.focus_game_canvas()
                self.sleep_with_failsafe(0.08)
            self._log(
                f"CDP attached: img={self.backend.size()}, css={getattr(self.backend, '_css_viewport', None)}, "
                f"dpr={getattr(self.backend, '_dpr', 1.0)}, url={getattr(self.backend, '_tab_url', '')}"
            )
        
        if on_status: on_status("Bot startuje...")
        if self.check_failsafe(): return "Zatrzymano (ESC)"
        
        # 1. Fast 1.0x check on a SINGLE screenshot first (never run slow 22-scale sweeps inside a poll loop!)
        init_shot = self.backend.screenshot_bgr()
        ekipa_pos, ekipa_sc = self._opencv_locate(os.path.join(self.script_dir, self.UI_EKIPA), init_shot, confidence=0.68)
        star_pos, star_sc = self._opencv_locate(os.path.join(self.script_dir, self.UI_STAR), init_shot, confidence=0.68)

        # Only run ONE multi-scale calibration pass if NEITHER ekipa nor star matched at 1.0x (scaled monitor/DPI)
        if not ekipa_pos and not star_pos:
            if on_status: on_status("Kalibracja skali UI...")
            sc_e, pos_e, score_e = self._detect_ui_scale(self.UI_EKIPA, init_shot, min_confidence=0.66)
            if pos_e:
                self._set_ui_scale(sc_e)
                ekipa_pos = pos_e
                star_pos = self.find_image(self.UI_STAR, timeout=0.3, confidence=0.66)
            else:
                sc_s, pos_s, score_s = self._detect_ui_scale(self.UI_STAR, init_shot, min_confidence=0.66)
                if pos_s:
                    self._set_ui_scale(sc_s)
                    star_pos = pos_s

        if ekipa_pos:
            if on_status: on_status(f"Menu Gwiazdy jest już otwarte (skala UI: {int(round(self.ui_scale * 100))}%).")
        else:
            if not star_pos:
                star_pos = self.find_and_click(self.UI_STAR, timeout=8, confidence=0.68, on_status=on_status)
            else:
                if on_status: on_status(f"Otwieram Menu Gwiazdy ({star_pos.x}, {star_pos.y})...")
                self.stable_click(star_pos.x + self.offset_x, star_pos.y + self.offset_y, on_status=on_status)
            if not star_pos:
                self._log(f"ERROR: Could not find gwiazda.png (screen={self.backend.size()}, ui_scale={self.ui_scale})")
                return "Nie znaleziono Menu Gwiazdy (upewnij się, że gra jest w pełni załadowana i widoczna)."

            # Move cursor slightly away and GIVE Unity WebGL 0.65s to render the Star Menu before polling!
            self.backend.move_to(max(40, star_pos.x - self._s(120)), max(40, star_pos.y - self._s(40)), duration=0.02)
            self.sleep_with_failsafe(0.65)

            # Fast single-scale poll (30ms/frame) so we NEVER block 4.5s on a stale pre-open screenshot!
            ekipa_pos = self.find_image(self.UI_EKIPA, timeout=3.5, confidence=0.66, on_status=on_status)
            if not ekipa_pos:
                # One-shot scale check on a FRESH screenshot before ever retrying the Star click
                fresh = self.backend.screenshot_bgr()
                sc_e, pos_e, _ = self._detect_ui_scale(self.UI_EKIPA, fresh, min_confidence=0.64)
                if pos_e:
                    self._set_ui_scale(sc_e)
                    ekipa_pos = pos_e
            if not ekipa_pos:
                # Only retry clicking Star if Ekipa truly never appeared (e.g. first click only focused canvas)
                self._log("WARN: ekipa.png not visible after first star click -> retrying star click")
                if hasattr(self.backend, "focus_game_canvas"):
                    self.backend.focus_game_canvas()
                    self.sleep_with_failsafe(0.08)
                self.stable_click(star_pos.x + self.offset_x, star_pos.y + self.offset_y, drag_protection=0.08, on_status=on_status)
                self.backend.move_to(max(40, star_pos.x - self._s(120)), max(40, star_pos.y - self._s(40)), duration=0.02)
                self.sleep_with_failsafe(0.75)
                ekipa_pos = self.find_image(self.UI_EKIPA, timeout=3.5, confidence=0.66, on_status=on_status)

        if not ekipa_pos:
            self._log(f"ERROR: Could not find ekipa.png after opening Star Menu (star={star_pos}, ui_scale={self.ui_scale})")
            return "Otwarto Menu Gwiazdy, ale nie znaleziono zakładki Ekipa. Sprawdź skalę gry lub przybliżenie przeglądarki."

        # 2. ENSURE PIN IS ON — compare BOTH pinezka_on and pinezka_off on the same top-right header ROI
        # so the smaller round head of pinezka_on (~0.67 match inside pinezka_off) NEVER fools us into skipping pinning!
        pin_roi = self._pin_search_region(ekipa_pos)
        pin_pos = None
        pin_deadline = time.time() + 1.6
        pin_on_path = os.path.join(self.script_dir, self.UI_PIN_ON)
        pin_off_path = os.path.join(self.script_dir, self.UI_PIN_OFF)
        pin_conf = self._effective_conf(0.68)
        while time.time() < pin_deadline:
            if self.check_failsafe(): return "Zatrzymano (ESC)"
            ox, oy = (int(pin_roi[0]), int(pin_roi[1])) if pin_roi else (0, 0)
            shot = self.backend.screenshot_bgr(region=pin_roi) if pin_roi else self.backend.screenshot_bgr()
            pos_on, sc_on = self._opencv_locate(pin_on_path, shot, confidence=0.0)
            pos_off, sc_off = self._opencv_locate(pin_off_path, shot, confidence=0.0)
            if pos_off and sc_off >= pin_conf and sc_off >= (sc_on - 0.02):
                pin_pos = Point(ox + pos_off.x, oy + pos_off.y)
                if on_status: on_status(f"Przypinam Menu Gwiazdy ({int(sc_off*100)}% vs on={int(sc_on*100)}%)...")
                self.stable_click(pin_pos.x + self.offset_x, pin_pos.y + self.offset_y, on_status=on_status)
                self.sleep_with_failsafe(0.18)
                break
            if pos_on and sc_on >= max(pin_conf, 0.72) and sc_on > sc_off + 0.02:
                pin_pos = Point(ox + pos_on.x, oy + pos_on.y)
                if on_status: on_status(f"Menu jest już przypięte ({int(sc_on*100)}%).")
                break
            self.sleep_with_failsafe(0.05)
        if not pin_pos:
            if on_status: on_status("Nie wykryto pinezki — kontynuuję z obliczoną geometrią Menu Gwiazdy.")

        # Validate pin geometry & cross-check ui_scale from known 1.0x Star Menu dimensions (dx=388, dy=351)
        if self._is_valid_star_pin(ekipa_pos, pin_pos):
            self.star_menu_pin_pos = pin_pos
            dx_ratio = (pin_pos.x - ekipa_pos.x) / 388.0
            dy_ratio = (ekipa_pos.y - pin_pos.y) / 351.0
            if 0.65 <= dx_ratio <= 2.15 and 0.65 <= dy_ratio <= 2.15 and abs(dx_ratio - dy_ratio) <= 0.10:
                geom_scale = (dx_ratio + dy_ratio) / 2.0
                if abs(geom_scale - self.ui_scale) > 0.02:
                    self._log(f"Refined ui_scale from Star Menu geometry: {self.ui_scale:.3f} -> {geom_scale:.3f}")
                    self._set_ui_scale(geom_scale)
        else:
            self._log(f"WARN: Ignoring invalid/missing pin_pos={pin_pos} relative to ekipa={ekipa_pos}")
            pin_pos = None
            self.star_menu_pin_pos = None

        # 3. Click Ekipa tab with proper settle so Specialists grid is guaranteed active before scrolling
        self.sleep_with_failsafe(0.20)
        self.stable_click(ekipa_pos.x + self.offset_x, ekipa_pos.y + self.offset_y, drag_protection=0.06, on_status=on_status)
        self.sleep_with_failsafe(0.45)
        
        scroll_pos = self._compute_scroll_pos(ekipa_pos, pin_pos, star_pos)
        self.menu_roi, self.park_pos = self._compute_menu_roi(ekipa_pos, pin_pos, star_pos)
        self._park_cursor()
        self._log(
            f"Geometry: ui_scale={self.ui_scale:.3f}, screen={self.backend.size()}, star={star_pos}, "
            f"pin={pin_pos}, ekipa={ekipa_pos}, scroll={scroll_pos}, roi={self.menu_roi}, park={self.park_pos}"
        )
        scale_note = f", skala: {int(round(self.ui_scale * 100))}%" if abs(self.ui_scale - 1.0) > 0.02 else ""
        if on_status: on_status(f"Obszar Menu Gwiazdy gotowy (lag: {'0.05s TURBO' if self.turbo_mode else f'{self.lag_buffer:.1f}s'}{scale_note})")
        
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
                            self.sleep_with_failsafe(self._step_delay("between_units"))
                        else:
                            self.sleep_with_failsafe(0.10)

                if count >= max_count or self.stop_requested or self.check_failsafe():
                    break

                # Entire 4x9 view is now cleared -> scroll down 2 rows (or up for geologists)
                direction = "w górę" if bot_type == "geologist" else "w dół"
                if on_status: on_status(f"Przewijam {direction} (strona {self.scroll_step_idx + 2})...")
                moved = self._adaptive_step_scroll(scroll_pos, bot_type=bot_type)
                if not moved:
                    unchanged_scrolls += 1
                    if unchanged_scrolls >= 3:
                        self._log(f"END OF LIST reached at scroll_idx={self.scroll_step_idx} (unchanged={unchanged_scrolls})")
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
    # ZNAJDKI (PINKY CLICKER — FAST STRICT #FF00FF COLLECTIBLES GATHERING)
    # ==================================================================

    @staticmethod
    def detect_pinky_collectibles(
        img_bgr,
        tolerance=30,
        target_bgr=(255, 0, 255),
        min_area=6.0,
        min_pixels=10,
        max_pixels=40000,
        dedup_radius=20,
    ):
        """
        Ultra-fast (~1-2ms) strict Pinky (#FF00FF) collectible detector.
        Pinky replaces collectible textures with a solid pure-magenta (#FF00FF) block.
        Using strict BGR thresholding + minimum solid pixel cluster size (>=10 pure-magenta px,
        area >= 6) rejects flowers/banners/roofs with only a tiny hint of pink while catching
        all real Pinky collectibles cleanly and instantaneously.
        """
        tol = max(5, min(70, int(tolerance)))
        lower = np.array([max(0, c - tol) for c in target_bgr], dtype=np.uint8)
        upper = np.array([min(255, c + tol) for c in target_bgr], dtype=np.uint8)
        mask = cv2.inRange(img_bgr, lower, upper)

        # Fast short-circuit: if almost no pure-magenta pixels exist anywhere, skip contour analysis
        if int(cv2.countNonZero(mask)) < min_pixels:
            return []

        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        # Sort larger solid blocks first so main Pinky blobs win deduplication
        contours = sorted(contours, key=cv2.contourArea, reverse=True)
        points = []
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area < min_area:
                continue
            x, y, bw, bh = cv2.boundingRect(cnt)
            if bw < 3 or bh < 3:
                continue
            px_count = int(cv2.countNonZero(mask[y:y + bh, x:x + bw]))
            if px_count < min_pixels or px_count > max_pixels:
                continue
            m = cv2.moments(cnt)
            if m["m00"] != 0:
                cx = int(m["m10"] / m["m00"])
                cy = int(m["m01"] / m["m00"])
            else:
                cx = x + bw // 2
                cy = y + bh // 2
            if not any(abs(cx - px) < dedup_radius and abs(cy - py) < dedup_radius for px, py in points):
                points.append((cx, cy))
        # Sort top-to-bottom, left-to-right for clean sweep
        points.sort(key=lambda pt: (pt[1] // 40, pt[0]))
        return points

    def _find_ui_x_fast(self, haystack_bgr):
        """Single-scale fast grayscale check (~5ms) for an obstructing popup X button on an existing screenshot."""
        if haystack_bgr is None or haystack_bgr.size == 0:
            return None
        full_path = os.path.join(self.script_dir, self.UI_X)
        tpl = self._load_template(full_path)
        if tpl is None:
            return None
        hh, hw = haystack_bgr.shape[:2]
        # Popup X buttons are always in the upper 80% of the game view
        cap_h = min(hh, int(hh * 0.80))
        if cap_h < tpl["h"] or hw < tpl["w"]:
            return None
        gray = cv2.cvtColor(haystack_bgr[:cap_h, :], cv2.COLOR_BGR2GRAY)
        res = cv2.matchTemplate(gray, tpl["gray"], cv2.TM_CCOEFF_NORMED)
        _, max_val, _, max_loc = cv2.minMaxLoc(res)
        conf = self._effective_conf(0.76)
        if max_val < conf:
            return None
        x, y = max_loc
        # Quick BGR verification on the single matched patch to eliminate false positives
        patch = haystack_bgr[y:y + tpl["h"], x:x + tpl["w"]]
        bgr_score = float(cv2.matchTemplate(patch, tpl["bgr"], cv2.TM_CCOEFF_NORMED)[0][0])
        if bgr_score < conf:
            return None
        return Point(x + tpl["w"] // 2, y + tpl["h"] // 2)

    def _close_any_obstructing_window(self, on_status=None, haystack_img=None):
        """Fast (~5ms) popup closer — reuses an existing screenshot when provided, NEVER triggers slow multi-scale sweeps."""
        img = haystack_img if haystack_img is not None else self.backend.screenshot_bgr()
        pos = self._find_ui_x_fast(img)
        if pos:
            if on_status: on_status(f"Zamykam okno zasłaniające mapę ({pos.x}, {pos.y})...")
            self.stable_click(pos.x + self.offset_x, pos.y + self.offset_y, drag_protection=0.02)
            self.sleep_with_failsafe(0.22)
            return True
        return False

    def test_scan_collectibles(self, tolerance=30):
        """One-shot read-only scan of the current game view returning the count, coords & diagnostics."""
        mode_name = getattr(self.backend, "name", "desktop")
        if mode_name == "cdp":
            ok, err = self.backend.ensure_connected()
            if not ok:
                return {"ok": False, "count": 0, "message": err}
        try:
            t0 = time.time()
            img_bgr = self.backend.screenshot_bgr(lossless=True)
            ih, iw = img_bgr.shape[:2]
            pts = self.detect_pinky_collectibles(img_bgr, tolerance=tolerance)
            ms = int((time.time() - t0) * 1000)
            if pts:
                msg = f"Wykryto {len(pts)} znajdziek w bieżącym widoku ({iw}x{ih}, {ms} ms, tol ±{int(tolerance)})."
            else:
                hint = ""
                if mode_name == "cdp":
                    if not self.backend.is_pinky_installed():
                        hint = " Rozszerzenie Pinky nie jest zainstalowane w profilu tła!"
                    else:
                        hint = " Jeśli znajdki nie świecą na różowo, kliknij 'Wyczyść cache i odśwież'."
                else:
                    hint = " Upewnij się, że okno gry jest widoczne, a znajdki świecą na różowo (#FF00FF)."
                msg = f"Wykryto 0 znajdziek ({iw}x{ih}, {ms} ms, tol ±{int(tolerance)}).{hint}"
            return {
                "ok": True,
                "count": len(pts),
                "points": pts[:30],
                "viewport": [iw, ih],
                "message": msg,
            }
        except Exception as e:
            return {"ok": False, "count": 0, "message": f"Błąd skanowania: {e}"}

    def _handle_collectible_view(
        self,
        sector_key=None,
        tolerance=30,
        action_delay=0.25,
        on_status=None,
        on_progress=None,
        total_counter=None,
        skip_coords=None,
        tried_out=None,
        need_focus=False,
    ):
        """Switches to a sector (if given), closes any obstructing popup in-memory, and clicks all Pinky collectibles."""
        if self.check_failsafe():
            return 0

        if sector_key is not None:
            if on_status: on_status(f"Sektor {sector_key}: skanuję...")
            if need_focus:
                focused_js = False
                if hasattr(self.backend, "focus_game_canvas"):
                    focused_js = bool(self.backend.focus_game_canvas())
                if not focused_js:
                    vw, vh = self.backend.size()
                    self.stable_click(vw // 2, min(200, max(80, vh // 5)), drag_protection=0.02)
                self.sleep_with_failsafe(0.05)
            self.backend.press_key(str(sector_key), hold=0.06)
            self.sleep_with_failsafe(0.28 if self.turbo_mode else 0.38)

        if self.check_failsafe():
            return 0

        # Take ONE lossless screenshot per sector so #FF00FF Pinky pixels have zero JPEG artifacts!
        img_bgr = self.backend.screenshot_bgr(lossless=True)
        if self._close_any_obstructing_window(on_status=on_status, haystack_img=img_bgr):
            if hasattr(self.backend, "focus_game_canvas"):
                self.backend.focus_game_canvas()
            img_bgr = self.backend.screenshot_bgr(lossless=True)

        vw, vh = img_bgr.shape[1], img_bgr.shape[0]
        raw_points = self.detect_pinky_collectibles(img_bgr, tolerance=tolerance)

        # Avoid top/bottom HUD edges to prevent accidental HUD misclicks, and skip static already-tried spots
        points = []
        for (px, py) in raw_points:
            if not (25 <= px < vw - 25 and 40 <= py < vh - 50 and px >= self.ignore_left):
                continue
            if skip_coords and any(abs(px - sx) <= 18 and abs(py - sy) <= 18 for (sx, sy) in skip_coords):
                continue
            points.append((px, py))

        label = f"Sektor {sector_key}" if sector_key is not None else "Bieżący widok"
        if not points:
            if on_status: on_status(f"{label}: brak znajdziek.")
            return 0

        self._log(f"COLLECTIBLES {label}: found {len(points)} targets (img={vw}x{vh})")
        clicked = 0
        for idx, (px, py) in enumerate(points):
            if self.stop_requested or self.check_failsafe():
                break
            # Only check for an accidentally opened building popup AFTER clicking the previous target
            if idx > 0:
                if self._close_any_obstructing_window(on_status=on_status):
                    if hasattr(self.backend, "focus_game_canvas"):
                        self.backend.focus_game_canvas()
            if on_status: on_status(f"{label}: zbieram znajdkę {idx + 1}/{len(points)} ({px}, {py})")
            self.stable_click(px + self.offset_x, py + self.offset_y, drag_protection=0.025)
            clicked += 1
            if tried_out is not None:
                tried_out.append((px, py))
            if total_counter is not None:
                total_counter[0] += 1
                if on_progress:
                    on_progress(total_counter[0])
            self.sleep_with_failsafe(action_delay)

        # Clean up any popup accidentally opened by the last click in this sector
        if clicked > 0 and not self.stop_requested and not self.check_failsafe():
            if self._close_any_obstructing_window(on_status=on_status):
                if hasattr(self.backend, "focus_game_canvas"):
                    self.backend.focus_game_canvas()

        return clicked

    def run_collectibles(self, config, on_progress=None, on_status=None):
        """Runs fast Pinky Clicker collectible gathering across selected sectors (1-9) or current view."""
        self.stop_requested = False
        mode_name = getattr(self.backend, "name", "desktop")

        tolerance = int(config.get("tolerance", 30))
        scope = config.get("scope", "sectors") # "sectors" or "current"
        sectors = config.get("sectors") or list("123456789")
        loops_mode = config.get("loops", "auto") # "auto" (until 0 found), "0" (infinite), or positive int
        action_delay = 0.14 if self.turbo_mode else max(0.18, float(self.lag_buffer))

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

        if on_status: on_status("Rozpoczynam szybkie zbieranie znajdziek...")
        if self.check_failsafe(): return "Zatrzymano (ESC)"

        # Calibrate UI scale ONCE (fast-path ~25ms at 1.0x) so fast single-scale UI_X checks work at any DPI
        self._set_ui_scale(1.0)
        init_img = self.backend.screenshot_bgr()
        sc, star_pt, _ = self._detect_ui_scale(self.UI_STAR, init_img, min_confidence=0.68)
        if star_pt and abs(sc - 1.0) > 0.02:
            self._set_ui_scale(sc)
            self._log(f"COLLECTIBLES calibrated ui_scale={self.ui_scale:.3f}")
        self._close_any_obstructing_window(on_status=on_status, haystack_img=init_img)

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
            max_loops = 4 # Safety cap so auto mode never spins forever on a static pink decoration
        else:
            try:
                parsed = int(loops_mode)
                max_loops = parsed if parsed > 0 else None
            except ValueError:
                auto_stop = True
                max_loops = 4

        # Track per-sector coordinates already clicked on earlier loops:
        # if a clicked pixel cluster did NOT disappear by the next pass, skip it (static decoration, not a collectible!)
        sector_tried = {}
        loop_num = 0
        while not self.stop_requested and not self.check_failsafe():
            loop_num += 1
            if on_status: on_status(f"Okrążenie wyspy #{loop_num} (sektory: {''.join(str(s) for s in sectors)})...")
            found_in_loop = 0

            for sec_idx, sec in enumerate(sectors):
                if self.stop_requested or self.check_failsafe():
                    break
                sec_key = str(sec)
                prev_tried = sector_tried.get(sec_key, [])
                newly_tried = []
                found_in_loop += self._handle_collectible_view(
                    sector_key=sec_key,
                    tolerance=tolerance,
                    action_delay=action_delay,
                    on_status=on_status,
                    on_progress=on_progress,
                    total_counter=total,
                    skip_coords=prev_tried if loop_num > 1 else None,
                    tried_out=newly_tried,
                    need_focus=(sec_idx == 0),
                )
                if newly_tried:
                    sector_tried.setdefault(sec_key, []).extend(newly_tried)

            self._log(f"COLLECTIBLES loop #{loop_num}: gathered={found_in_loop}, total={total[0]}")

            if self.stop_requested or self.check_failsafe():
                break
            if auto_stop and found_in_loop == 0:
                break
            if max_loops is not None and loop_num >= max_loops:
                break

            if on_status: on_status(f"Koniec okrążenia #{loop_num} (zebrano {found_in_loop}).")
            self.sleep_with_failsafe(0.6)

        self._log(f"=== COLLECTIBLES SESSION END: Zebrano {total[0]} znajdziek ===")
        return f"Zebrano {total[0]} znajdziek ({loop_num} okr.)."

    def stop(self):
        self.stop_requested = True
