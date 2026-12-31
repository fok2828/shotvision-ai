from __future__ import annotations

from typing import Any, Callable, List, Optional, Tuple

try:
    import cv2
    HAS_CV2 = True
except ImportError:
    cv2 = None  # type: ignore
    HAS_CV2 = False

import av

from app.cv.ball_hoop_tracker import BallHoopTracker
from app.cv.calibration import CourtCalibrator
from app.cv.pose_analyzer import PoseAnalyzer
from app.cv.shot_metrics import analyze_shot_segment, build_session_summary
from app.models.schemas import CalibrationConfig, SessionSummary, ShotMetrics


def load_video_frames(video_path: str, max_frames: int = 3600) -> Tuple[List[Any], float]:
    if HAS_CV2:
        cap = cv2.VideoCapture(video_path)
        if not cap.isOpened():
            raise ValueError(f"Cannot open video file: {video_path}")
        fps = cap.get(cv2.CAP_PROP_FPS)
        if not fps or fps <= 0:
            fps = 30.0
        frames: List[Any] = []
        while len(frames) < max_frames:
            ok, frame = cap.read()
            if not ok:
                break
            frames.append(frame)
        cap.release()
        if frames:
            return frames, float(fps)

    # PyAV fallback (returns PIL.Image.Image frames)
    container = av.open(video_path)
    stream = container.streams.video[0]
    fps = float(stream.average_rate) if stream.average_rate else 30.0
    frames = []
    for frame in container.decode(video=0):
        frames.append(frame.to_image())
        if len(frames) >= max_frames:
            break
    container.close()

    if not frames:
        raise ValueError(f"Video contains no readable frames: {video_path}")
    return frames, fps


def run_analysis_pipeline(
    video_path: str,
    calibration: CalibrationConfig,
    session_id: str,
    title: str = "Shooting Session",
    progress_cb: Optional[Callable[[float], None]] = None,
) -> Tuple[SessionSummary, List[ShotMetrics]]:
    if progress_cb:
        progress_cb(0.1)

    frames, fps = load_video_frames(video_path)
    calibrator = CourtCalibrator(calibration)

    if progress_cb:
        progress_cb(0.25)

    tracker = BallHoopTracker(hoop_bbox=calibration.hoop_bbox, fps=fps)
    ball_track = tracker.track_video(frames)
    segments = tracker.segment_shots(ball_track)

    if progress_cb:
        progress_cb(0.55)

    pose_analyzer = PoseAnalyzer(shooting_hand=calibration.shooting_hand)
    try:
        poses = pose_analyzer.extract_sequence(frames)
        if progress_cb:
            progress_cb(0.8)

        shots: List[ShotMetrics] = []
        first = frames[0]
        if hasattr(first, "shape"):
            h, w = first.shape[:2]
        else:
            w, h = first.size

        default_foot = (w * 0.5, h * 0.8)

        for seg in segments:
            fallback_m_per_px = calibrator.estimate_shooter_m_per_px(*default_foot)
            pose_metrics = pose_analyzer.compute_shot_biomechanics(
                poses=poses,
                start_idx=seg.start_frame,
                release_idx=seg.release_frame,
                m_per_px=fallback_m_per_px,
                fallback_foot_px=default_foot,
            )
            shot_metrics = analyze_shot_segment(
                segment=seg,
                pose_metrics=pose_metrics,
                calibrator=calibrator,
                fps=fps,
            )
            shots.append(shot_metrics)
    finally:
        pose_analyzer.close()

    summary = build_session_summary(session_id=session_id, title=title, shots=shots)
    if progress_cb:
        progress_cb(1.0)
    return summary, shots
