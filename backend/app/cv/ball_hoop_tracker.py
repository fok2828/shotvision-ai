from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, List, Optional

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except ImportError:
    cv2 = None  # type: ignore
    np = None  # type: ignore
    HAS_CV2 = False

from PIL import Image

from app.models.schemas import BoundingBox


@dataclass
class BallDetection:
    frame_idx: int
    x: float
    y: float
    radius: float
    confidence: float


@dataclass
class ShotSegment:
    shot_index: int
    start_frame: int
    release_frame: int
    end_frame: int
    ball_track: List[BallDetection]


class BallHoopTracker:
    """
    Tracks orange basketballs using OpenCV HSV contour filtering when available,
    or a fast PIL RGB/orange-centroid detector fallback in pure Python.
    Segments continuous videos into individual shot windows.
    """

    def __init__(self, hoop_bbox: BoundingBox, fps: float = 30.0) -> None:
        self.hoop_bbox = hoop_bbox
        self.fps = max(fps, 1.0)
        self.hoop_center = (
            hoop_bbox.x + hoop_bbox.width / 2.0,
            hoop_bbox.y + hoop_bbox.height / 2.0,
        )

    def _detect_ball_pil(self, pil_img: Image.Image, frame_idx: int) -> Optional[BallDetection]:
        """Pure-PIL orange basketball detector (downsampled 2x for speed)."""
        w, h = pil_img.size
        scale = 2 if w >= 480 else 1
        small = pil_img.resize((w // scale, h // scale)) if scale > 1 else pil_img
        sw, sh = small.size
        pixels = small.load()

        sum_x = 0.0
        sum_y = 0.0
        count = 0
        min_x, max_x = sw, 0
        min_y, max_y = sh, 0

        for y in range(sh):
            for x in range(sw):
                r, g, b = pixels[x, y][:3]
                # Basketball orange: high red, medium green, low blue, and distinctly more green than blue
                if r > 155 and 45 <= g <= 170 and b < 95 and (r - b) > 80 and (g - b) >= 25:
                    sum_x += x
                    sum_y += y
                    count += 1
                    if x < min_x:
                        min_x = x
                    if x > max_x:
                        max_x = x
                    if y < min_y:
                        min_y = y
                    if y > max_y:
                        max_y = y

        if count < 4:
            return None

        cx = (sum_x / count) * scale
        cy = (sum_y / count) * scale
        radius = max((max_x - min_x + 1), (max_y - min_y + 1)) * scale / 2.0
        if radius < 3.0 or radius > 75.0:
            return None

        return BallDetection(
            frame_idx=frame_idx,
            x=float(cx),
            y=float(cy),
            radius=float(radius),
            confidence=0.85,
        )

    def detect_ball_in_frame(self, frame: Any, frame_idx: int) -> Optional[BallDetection]:
        if isinstance(frame, Image.Image):
            return self._detect_ball_pil(frame, frame_idx)

        if not HAS_CV2:
            return None

        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        lower1 = np.array([4, 90, 60], dtype=np.uint8)
        upper1 = np.array([22, 255, 255], dtype=np.uint8)
        mask = cv2.inRange(hsv, lower1, upper1)

        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)

        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        best: Optional[BallDetection] = None
        best_score = 0.0

        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area < 45 or area > 12000:
                continue
            perimeter = cv2.arcLength(cnt, True)
            if perimeter <= 0:
                continue
            circularity = 4.0 * math.pi * area / (perimeter * perimeter)
            if circularity < 0.45:
                continue
            (cx, cy), radius = cv2.minEnclosingCircle(cnt)
            if radius < 4.0 or radius > 65.0:
                continue
            score = circularity * min(1.0, area / 400.0)
            if score > best_score:
                best_score = score
                best = BallDetection(
                    frame_idx=frame_idx,
                    x=float(cx),
                    y=float(cy),
                    radius=float(radius),
                    confidence=round(min(1.0, circularity), 3),
                )
        return best

    def track_video(self, frames: List[Any]) -> List[Optional[BallDetection]]:
        raw = [self.detect_ball_in_frame(f, i) for i, f in enumerate(frames)]
        return self._smooth_and_interpolate(raw)

    def _smooth_and_interpolate(
        self, detections: List[Optional[BallDetection]]
    ) -> List[Optional[BallDetection]]:
        n = len(detections)
        out = list(detections)
        last_valid: Optional[BallDetection] = None
        for i in range(n):
            if out[i] is not None:
                if last_valid is not None and 1 < (i - last_valid.frame_idx) <= 4:
                    gap = i - last_valid.frame_idx
                    for k in range(1, gap):
                        t = k / gap
                        out[last_valid.frame_idx + k] = BallDetection(
                            frame_idx=last_valid.frame_idx + k,
                            x=last_valid.x + t * (out[i].x - last_valid.x),
                            y=last_valid.y + t * (out[i].y - last_valid.y),
                            radius=last_valid.radius,
                            confidence=0.5,
                        )
                last_valid = out[i]
        return out

    def segment_shots(self, track: List[Optional[BallDetection]]) -> List[ShotSegment]:
        segments: List[ShotSegment] = []
        n = len(track)
        i = 1
        shot_idx = 1
        min_gap_frames = int(self.fps * 0.8)

        while i < n - 4:
            cur = track[i]
            prev = track[i - 1]
            if cur is None or prev is None:
                i += 1
                continue

            upward_frames = 0
            for k in range(1, 4):
                if i + k < n and track[i + k] is not None and track[i + k - 1] is not None:
                    if track[i + k].y - track[i + k - 1].y < -2.5:
                        upward_frames += 1

            if upward_frames >= 2 and (cur.y - prev.y) < -2.5:
                release_frame = i
                start_frame = max(0, i - int(self.fps * 0.5))
                end_frame = release_frame + 5
                saw_apex = False
                for j in range(release_frame + 1, min(n, release_frame + int(self.fps * 3.5))):
                    d = track[j]
                    d_prev = track[j - 1]
                    if d is None or d_prev is None:
                        continue
                    if d.y > d_prev.y:
                        saw_apex = True
                    end_frame = j
                    if saw_apex and d.y > self.hoop_center[1] + self.hoop_bbox.height * 2.2:
                        break

                shot_track = [d for d in track[release_frame : end_frame + 1] if d is not None]
                if len(shot_track) >= 6:
                    segments.append(
                        ShotSegment(
                            shot_index=shot_idx,
                            start_frame=start_frame,
                            release_frame=release_frame,
                            end_frame=end_frame,
                            ball_track=shot_track,
                        )
                    )
                    shot_idx += 1
                    i = end_frame + min_gap_frames
                    continue
            i += 1

        return segments
