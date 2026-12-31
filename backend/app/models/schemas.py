from __future__ import annotations

from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


class OutcomeType(str, Enum):
    SWISH = "swish"
    BANK = "bank"
    RIM_MISS = "rim_miss"
    AIRBALL = "airball"


class DeviationDirection(str, Enum):
    LEFT = "left"
    RIGHT = "right"
    CENTER = "center"


class Point2D(BaseModel):
    x: float
    y: float


class BoundingBox(BaseModel):
    x: float
    y: float
    width: float
    height: float


class CalibrationConfig(BaseModel):
    """
    4-point court calibration in image pixel coordinates.
    Order:
      0: Free-throw line left corner  (court: x=5.05m, y=5.8m)
      1: Free-throw line right corner (court: x=9.95m, y=5.8m)
      2: Baseline right key corner    (court: x=9.95m, y=0.0m)
      3: Baseline left key corner     (court: x=5.05m, y=0.0m)
    Standard FIBA/NBA-like half-court reference: width=15.0m, length=14.0m, hoop=(7.5, 1.575).
    """
    image_points: List[Point2D] = Field(..., min_length=4, max_length=4)
    hoop_bbox: BoundingBox
    shooting_hand: str = Field(default="right", pattern="^(left|right)$")


class ShotMetrics(BaseModel):
    shot_index: int
    made: bool
    outcome_type: OutcomeType
    release_speed_ms: float = Field(..., description="Ball release speed in m/s")
    arm_angle_deg: float = Field(..., description="Shoulder-Elbow-Wrist angle at release in degrees")
    release_arc_deg: float = Field(..., description="Initial launch angle of ball trajectory in degrees")
    knee_bend_deg: float = Field(..., description="Minimum hip-knee-ankle angle during load phase")
    kinetic_sync_score: float = Field(..., ge=0.0, le=100.0, description="Lower-to-upper body kinetic chain sync score")
    release_height_cm: float = Field(..., description="Estimated wrist/ball release height in cm")
    jump_height_cm: float = Field(..., description="Estimated vertical jump height in cm")
    lateral_deviation_deg: float = Field(..., description="Signed left/right deviation in degrees (negative=left, positive=right)")
    lateral_deviation_direction: DeviationDirection
    court_x: float = Field(..., description="Half-court X coordinate in meters (0..15, 7.5 is center)")
    court_y: float = Field(..., description="Half-court Y coordinate in meters (0..14, 0 is baseline, 1.575 is hoop)")
    timestamp_sec: float = Field(..., description="Timestamp of shot release in video")
    trajectory_points: List[Point2D] = Field(default_factory=list, description="Sampled pixel trajectory for UI overlay")


class SessionSummary(BaseModel):
    session_id: str
    title: str
    status: str
    total_shots: int
    made_shots: int
    fg_percentage: float
    avg_release_speed: float
    avg_release_arc: float
    avg_arm_angle: float
    avg_knee_angle: float
    avg_release_height_cm: float
    avg_jump_height_cm: float
    form_consistency_score: float = Field(..., ge=0.0, le=100.0)
    outcome_counts: dict[str, int]


class AnalyzeResponse(BaseModel):
    job_id: str
    session_id: str
    status: str


class JobStatusResponse(BaseModel):
    job_id: str
    session_id: str
    status: str
    progress: float = Field(0.0, ge=0.0, le=1.0)
    error: Optional[str] = None
    summary: Optional[SessionSummary] = None
    shots: List[ShotMetrics] = Field(default_factory=list)
