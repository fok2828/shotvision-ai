from __future__ import annotations

import math
import statistics
from typing import List, Tuple

from app.cv.ball_hoop_tracker import BallDetection, ShotSegment
from app.cv.calibration import CourtCalibrator, _solve_linear_system
from app.cv.pose_analyzer import ShotPoseMetrics
from app.models.schemas import (
    DeviationDirection,
    OutcomeType,
    Point2D,
    SessionSummary,
    ShotMetrics,
)


def _fit_linear_slope(xs: List[float], ys: List[float]) -> float:
    n = len(xs)
    mx = sum(xs) / n
    my = sum(ys) / n
    num = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    den = sum((x - mx) ** 2 for x in xs)
    return num / den if abs(den) > 1e-9 else 0.0


def _fit_quadratic_linear_coeff(ts: List[float], ys: List[float]) -> float:
    """Fit y(t) = a*t^2 + b*t + c and return b (initial vertical velocity in px/s)."""
    s0 = float(len(ts))
    s1 = sum(ts)
    s2 = sum(t ** 2 for t in ts)
    s3 = sum(t ** 3 for t in ts)
    s4 = sum(t ** 4 for t in ts)

    sy0 = sum(ys)
    sy1 = sum(t * y for t, y in zip(ts, ys))
    sy2 = sum((t ** 2) * y for t, y in zip(ts, ys))

    A = [
        [s4, s3, s2],
        [s3, s2, s1],
        [s2, s1, s0],
    ]
    b_vec = [sy2, sy1, sy0]
    try:
        _, b_coeff, _ = _solve_linear_system(A, b_vec)
        return b_coeff
    except ValueError:
        return _fit_linear_slope(ts, ys)


def _fit_release_kinematics(
    track: List[BallDetection],
    fps: float,
    m_per_px: float,
) -> Tuple[float, float]:
    sample = track[: min(len(track), 14)]
    t = [(d.frame_idx - sample[0].frame_idx) / fps for d in sample]
    xs = [d.x for d in sample]
    ys = [d.y for d in sample]

    if len(t) < 4 or t[-1] <= 0:
        return 6.8, 48.0

    vx_px = _fit_linear_slope(t, xs)
    vy0_px = -_fit_quadratic_linear_coeff(t, ys)  # image Y is downward

    vx_ms = abs(vx_px) * m_per_px
    vy_ms = max(1.0, vy0_px * m_per_px)
    speed_ms = round(math.hypot(vx_ms, vy_ms), 2)
    arc_deg = round(math.degrees(math.atan2(vy_ms, max(vx_ms, 0.5))), 1)

    speed_ms = max(3.5, min(14.0, speed_ms))
    arc_deg = max(25.0, min(72.0, arc_deg))
    return speed_ms, arc_deg


def _classify_outcome_and_hoop_x(
    track: List[BallDetection],
    calibrator: CourtCalibrator,
) -> Tuple[bool, OutcomeType, float]:
    hb = calibrator.hoop_bbox
    hx, hy = calibrator.hoop_center_px.x, calibrator.hoop_center_px.y
    rim_radius_px = max(hb.width * 0.55, 14.0)
    rim_zone_px = max(hb.width * 1.15, 28.0)

    backboard_rect = (
        hb.x - hb.width * 0.4,
        hb.y - hb.height * 2.2,
        hb.width * 1.8,
        hb.height * 2.2,
    )

    closest_dist = float("inf")
    closest_ball = track[-1]
    entered_hoop_box = False
    touched_backboard = False
    velocity_reversals = 0

    for idx, d in enumerate(track):
        dist = math.hypot(d.x - hx, d.y - hy)
        if dist < closest_dist:
            closest_dist = dist
            closest_ball = d
        if abs(d.x - hx) <= rim_radius_px and abs(d.y - hy) <= max(hb.height * 0.9, 14.0):
            entered_hoop_box = True

        bx, by, bw, bh = backboard_rect
        if bx <= d.x <= bx + bw and by <= d.y <= by + bh:
            if 1 < idx < len(track) - 1:
                vx_prev = d.x - track[idx - 1].x
                vx_next = track[idx + 1].x - d.x
                if vx_prev * vx_next < 0:
                    touched_backboard = True

        if 1 <= idx < len(track) - 1:
            dx1 = d.x - track[idx - 1].x
            dx2 = track[idx + 1].x - d.x
            dy1 = d.y - track[idx - 1].y
            dy2 = track[idx + 1].y - d.y
            if (dx1 * dx2 < -4.0) or (dy1 > 1.0 and dy2 < -1.0):
                velocity_reversals += 1

    below_hoop = any(
        d.y > hy + hb.height * 0.8 and abs(d.x - hx) <= rim_radius_px * 1.35
        for d in track[track.index(closest_ball) :]
    )

    made = entered_hoop_box and below_hoop and closest_dist <= rim_radius_px * 1.05

    if made:
        if touched_backboard:
            outcome = OutcomeType.BANK
        elif velocity_reversals == 0:
            outcome = OutcomeType.SWISH
        else:
            outcome = OutcomeType.SWISH if closest_dist <= rim_radius_px * 0.7 else OutcomeType.BANK
    else:
        if closest_dist <= rim_zone_px or touched_backboard or velocity_reversals > 0:
            outcome = OutcomeType.RIM_MISS
        else:
            outcome = OutcomeType.AIRBALL

    return made, outcome, closest_ball.x


def analyze_shot_segment(
    segment: ShotSegment,
    pose_metrics: ShotPoseMetrics,
    calibrator: CourtCalibrator,
    fps: float,
) -> ShotMetrics:
    foot_x, foot_y = pose_metrics.foot_px
    court_x, court_y = calibrator.pixel_to_court(foot_x, foot_y)
    m_per_px = calibrator.estimate_shooter_m_per_px(foot_x, foot_y)

    release_speed_ms, release_arc_deg = _fit_release_kinematics(
        segment.ball_track, fps=fps, m_per_px=m_per_px
    )
    made, outcome_type, ball_at_hoop_x = _classify_outcome_and_hoop_x(
        segment.ball_track, calibrator
    )
    lat_deg, lat_dir_str = calibrator.compute_lateral_deviation(
        court_x, court_y, ball_at_hoop_x
    )

    sampled_traj = [
        Point2D(x=round(d.x, 1), y=round(d.y, 1))
        for d in segment.ball_track[:: max(1, len(segment.ball_track) // 16)]
    ]

    return ShotMetrics(
        shot_index=segment.shot_index,
        made=made,
        outcome_type=outcome_type,
        release_speed_ms=release_speed_ms,
        arm_angle_deg=pose_metrics.arm_angle_deg,
        release_arc_deg=release_arc_deg,
        knee_bend_deg=pose_metrics.knee_bend_deg,
        kinetic_sync_score=pose_metrics.kinetic_sync_score,
        release_height_cm=pose_metrics.release_height_cm,
        jump_height_cm=pose_metrics.jump_height_cm,
        lateral_deviation_deg=lat_deg,
        lateral_deviation_direction=DeviationDirection(lat_dir_str),
        court_x=round(court_x, 2),
        court_y=round(court_y, 2),
        timestamp_sec=round(segment.release_frame / fps, 2),
        trajectory_points=sampled_traj,
    )


def build_session_summary(
    session_id: str,
    title: str,
    shots: List[ShotMetrics],
) -> SessionSummary:
    total = len(shots)
    made = sum(1 for s in shots if s.made)
    fg = round((made / total) * 100.0, 1) if total > 0 else 0.0

    outcome_counts = {
        OutcomeType.SWISH.value: sum(1 for s in shots if s.outcome_type == OutcomeType.SWISH),
        OutcomeType.BANK.value: sum(1 for s in shots if s.outcome_type == OutcomeType.BANK),
        OutcomeType.RIM_MISS.value: sum(1 for s in shots if s.outcome_type == OutcomeType.RIM_MISS),
        OutcomeType.AIRBALL.value: sum(1 for s in shots if s.outcome_type == OutcomeType.AIRBALL),
    }

    if total == 0:
        return SessionSummary(
            session_id=session_id,
            title=title,
            status="completed",
            total_shots=0,
            made_shots=0,
            fg_percentage=0.0,
            avg_release_speed=0.0,
            avg_release_arc=0.0,
            avg_arm_angle=0.0,
            avg_knee_angle=0.0,
            avg_release_height_cm=0.0,
            avg_jump_height_cm=0.0,
            form_consistency_score=0.0,
            outcome_counts=outcome_counts,
        )

    speeds = [s.release_speed_ms for s in shots]
    arcs = [s.release_arc_deg for s in shots]
    arms = [s.arm_angle_deg for s in shots]
    knees = [s.knee_bend_deg for s in shots]
    rel_h = [s.release_height_cm for s in shots]
    jump_h = [s.jump_height_cm for s in shots]

    if total == 1:
        consistency = 88.0
    else:
        arc_std = statistics.pstdev(arcs)
        arm_std = statistics.pstdev(arms)
        speed_std = statistics.pstdev(speeds)
        penalty = arc_std * 2.2 + arm_std * 1.5 + speed_std * 8.0
        consistency = round(max(0.0, min(100.0, 100.0 - penalty)), 1)

    return SessionSummary(
        session_id=session_id,
        title=title,
        status="completed",
        total_shots=total,
        made_shots=made,
        fg_percentage=fg,
        avg_release_speed=round(statistics.mean(speeds), 2),
        avg_release_arc=round(statistics.mean(arcs), 1),
        avg_arm_angle=round(statistics.mean(arms), 1),
        avg_knee_angle=round(statistics.mean(knees), 1),
        avg_release_height_cm=round(statistics.mean(rel_h), 1),
        avg_jump_height_cm=round(statistics.mean(jump_h), 1),
        form_consistency_score=consistency,
        outcome_counts=outcome_counts,
    )
