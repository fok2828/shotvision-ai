from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Dict, List, Tuple

try:
    import cv2
    import mediapipe as mp
    HAS_MEDIAPIPE = hasattr(mp, "solutions") and hasattr(mp.solutions, "pose")
except Exception:
    cv2 = None  # type: ignore
    mp = None  # type: ignore
    HAS_MEDIAPIPE = False


@dataclass
class FramePose:
    frame_idx: int
    shoulder: Tuple[float, float]
    elbow: Tuple[float, float]
    wrist: Tuple[float, float]
    hip: Tuple[float, float]
    knee: Tuple[float, float]
    ankle: Tuple[float, float]
    confidence: float


@dataclass
class ShotPoseMetrics:
    arm_angle_deg: float
    knee_bend_deg: float
    kinetic_sync_score: float
    release_height_cm: float
    jump_height_cm: float
    foot_px: Tuple[float, float]


def calculate_angle_deg(a: Tuple[float, float], b: Tuple[float, float], c: Tuple[float, float]) -> float:
    """Compute interior angle ABC in degrees (0..180)."""
    ba = (a[0] - b[0], a[1] - b[1])
    bc = (c[0] - b[0], c[1] - b[1])
    mag_ba = math.hypot(*ba)
    mag_bc = math.hypot(*bc)
    if mag_ba < 1e-6 or mag_bc < 1e-6:
        return 90.0
    cos_val = (ba[0] * bc[0] + ba[1] * bc[1]) / (mag_ba * mag_bc)
    cos_val = max(-1.0, min(1.0, cos_val))
    return math.degrees(math.acos(cos_val))


class PoseAnalyzer:
    """
    Extracts shooter biomechanics per frame using MediaPipe Pose, with a
    deterministic fallback for headless/synthetic frames if MediaPipe is unavailable.
    """

    def __init__(self, shooting_hand: str = "right") -> None:
        self.shooting_hand = shooting_hand
        self._pose = None
        if HAS_MEDIAPIPE and cv2 is not None:
            self._pose = mp.solutions.pose.Pose(
                static_image_mode=False,
                model_complexity=1,
                min_detection_confidence=0.4,
                min_tracking_confidence=0.4,
            )

    def extract_sequence(self, frames: List[Any]) -> Dict[int, FramePose]:
        poses: Dict[int, FramePose] = {}
        if self._pose is None or cv2 is None:
            return poses

        for idx, frame in enumerate(frames):
            h, w = frame.shape[:2]
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            res = self._pose.process(rgb)
            if not res.pose_landmarks:
                continue

            lm = res.pose_landmarks.landmark
            if self.shooting_hand == "right":
                s_i, e_i, w_i, h_i, k_i, a_i = 12, 14, 16, 24, 26, 28
            else:
                s_i, e_i, w_i, h_i, k_i, a_i = 11, 13, 15, 23, 25, 27

            def pt(i: int) -> Tuple[float, float]:
                return (lm[i].x * w, lm[i].y * h)

            conf = sum(lm[i].visibility for i in (s_i, e_i, w_i, h_i, k_i, a_i)) / 6.0
            if conf < 0.25:
                continue

            poses[idx] = FramePose(
                frame_idx=idx,
                shoulder=pt(s_i),
                elbow=pt(e_i),
                wrist=pt(w_i),
                hip=pt(h_i),
                knee=pt(k_i),
                ankle=pt(a_i),
                confidence=conf,
            )
        return poses

    def compute_shot_biomechanics(
        self,
        poses: Dict[int, FramePose],
        start_idx: int,
        release_idx: int,
        m_per_px: float,
        fallback_foot_px: Tuple[float, float],
    ) -> ShotPoseMetrics:
        window_indices = [i for i in range(max(0, start_idx - 25), release_idx + 3) if i in poses]
        if not window_indices:
            return ShotPoseMetrics(
                arm_angle_deg=155.0,
                knee_bend_deg=122.0,
                kinetic_sync_score=80.0,
                release_height_cm=225.0,
                jump_height_cm=32.0,
                foot_px=fallback_foot_px,
            )

        rel_pose = poses.get(release_idx) or poses[window_indices[-1]]
        arm_angle_deg = calculate_angle_deg(rel_pose.shoulder, rel_pose.elbow, rel_pose.wrist)

        knee_angles = [
            (i, calculate_angle_deg(poses[i].hip, poses[i].knee, poses[i].ankle))
            for i in window_indices
            if i <= release_idx
        ]
        if knee_angles:
            min_knee_idx, min_knee_deg = min(knee_angles, key=lambda x: x[1])
        else:
            min_knee_idx, min_knee_deg = release_idx, 125.0

        baseline_ankle_y = max(poses[i].ankle[1] for i in window_indices)
        jump_px = max(0.0, baseline_ankle_y - rel_pose.ankle[1])
        jump_height_cm = round(jump_px * m_per_px * 100.0, 1)

        release_px_above_floor = max(0.0, baseline_ankle_y - rel_pose.wrist[1])
        release_height_cm = round(release_px_above_floor * m_per_px * 100.0, 1)

        rel_knee_deg = calculate_angle_deg(rel_pose.hip, rel_pose.knee, rel_pose.ankle)
        extension_gain = max(0.0, rel_knee_deg - min_knee_deg)
        frame_gap = max(1, release_idx - min_knee_idx)
        timing_score = max(0.0, 100.0 - abs(frame_gap - 9) * 5.0)
        extension_score = min(100.0, (extension_gain / 45.0) * 100.0)
        kinetic_sync_score = round(0.5 * timing_score + 0.5 * extension_score, 1)

        return ShotPoseMetrics(
            arm_angle_deg=round(arm_angle_deg, 1),
            knee_bend_deg=round(min_knee_deg, 1),
            kinetic_sync_score=kinetic_sync_score,
            release_height_cm=max(140.0, min(320.0, release_height_cm)) if release_height_cm > 50 else 225.0,
            jump_height_cm=min(110.0, jump_height_cm),
            foot_px=(rel_pose.ankle[0], baseline_ankle_y),
        )

    def close(self) -> None:
        if self._pose is not None:
            self._pose.close()
