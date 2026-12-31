from __future__ import annotations

import math
from typing import List, Tuple

try:
    import cv2
    import numpy as np
    HAS_CV2 = True
except ImportError:
    cv2 = None  # type: ignore
    np = None  # type: ignore
    HAS_CV2 = False

from app.models.schemas import BoundingBox, CalibrationConfig, Point2D

# Standard FIBA-style half-court dimensions in meters
COURT_WIDTH_M = 15.0
COURT_LENGTH_M = 14.0
HOOP_COURT_X = 7.5
HOOP_COURT_Y = 1.575
HOOP_HEIGHT_M = 3.05
HOOP_DIAMETER_M = 0.45

# Default 4 key corners in court meters:
# 0: FT line left, 1: FT line right, 2: Baseline right, 3: Baseline left
DEFAULT_COURT_KEY_POINTS_M: List[Tuple[float, float]] = [
    (5.05, 5.80),
    (9.95, 5.80),
    (9.95, 0.00),
    (5.05, 0.00),
]


def _solve_linear_system(A: List[List[float]], b: List[float]) -> List[float]:
    """Gaussian elimination with partial pivoting for an n x n system."""
    n = len(b)
    M = [row[:] + [b[i]] for i, row in enumerate(A)]
    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(M[r][col]))
        M[col], M[pivot] = M[pivot], M[col]
        if abs(M[col][col]) < 1e-12:
            raise ValueError("Singular matrix in homography calibration")
        inv = 1.0 / M[col][col]
        for j in range(col, n + 1):
            M[col][j] *= inv
        for r in range(n):
            if r != col and abs(M[r][col]) > 1e-12:
                factor = M[r][col]
                for j in range(col, n + 1):
                    M[r][j] -= factor * M[col][j]
    return [M[i][n] for i in range(n)]


def compute_homography_3x3(
    src: List[Tuple[float, float]], dst: List[Tuple[float, float]]
) -> List[List[float]]:
    """Compute 3x3 perspective transform matrix mapping src -> dst."""
    if HAS_CV2:
        src_arr = np.array(src, dtype=np.float32)
        dst_arr = np.array(dst, dtype=np.float32)
        mat = cv2.getPerspectiveTransform(src_arr, dst_arr)
        return mat.tolist()

    A: List[List[float]] = []
    b: List[float] = []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1.0, 0.0, 0.0, 0.0, -u * x, -u * y])
        b.append(u)
        A.append([0.0, 0.0, 0.0, x, y, 1.0, -v * x, -v * y])
        b.append(v)
    h = _solve_linear_system(A, b)
    return [
        [h[0], h[1], h[2]],
        [h[3], h[4], h[5]],
        [h[6], h[7], 1.0],
    ]


def apply_homography(H: List[List[float]], x: float, y: float) -> Tuple[float, float]:
    w = H[2][0] * x + H[2][1] * y + H[2][2]
    if abs(w) < 1e-9:
        w = 1e-9
    ox = (H[0][0] * x + H[0][1] * y + H[0][2]) / w
    oy = (H[1][0] * x + H[1][1] * y + H[1][2]) / w
    return ox, oy


class CourtCalibrator:
    """Maps 2D image pixel coordinates onto a standard 15m x 14m half-court."""

    def __init__(self, config: CalibrationConfig) -> None:
        self.config = config
        src = [(p.x, p.y) for p in config.image_points]
        dst = list(DEFAULT_COURT_KEY_POINTS_M)

        self.homography = compute_homography_3x3(src, dst)
        self.inv_homography = compute_homography_3x3(dst, src)

        self.hoop_bbox: BoundingBox = config.hoop_bbox
        self.hoop_center_px = Point2D(
            x=config.hoop_bbox.x + config.hoop_bbox.width / 2.0,
            y=config.hoop_bbox.y + config.hoop_bbox.height / 2.0,
        )
        self.hoop_m_per_px = HOOP_DIAMETER_M / max(config.hoop_bbox.width, 10.0)

    def pixel_to_court(self, px: float, py: float) -> Tuple[float, float]:
        cx, cy = apply_homography(self.homography, px, py)
        cx = max(-1.0, min(COURT_WIDTH_M + 1.0, cx))
        cy = max(-1.0, min(COURT_LENGTH_M + 1.0, cy))
        return float(cx), float(cy)

    def court_to_pixel(self, cx: float, cy: float) -> Tuple[float, float]:
        return apply_homography(self.inv_homography, cx, cy)

    def estimate_shooter_m_per_px(self, foot_px: float, foot_py: float) -> float:
        x0, y0 = self.pixel_to_court(foot_px, foot_py)
        x1, y1 = self.pixel_to_court(foot_px + 20.0, foot_py)
        dist_m = math.hypot(x1 - x0, y1 - y0)
        if dist_m <= 1e-4:
            return self.hoop_m_per_px
        return dist_m / 20.0

    def distance_to_hoop_m(self, court_x: float, court_y: float) -> float:
        return math.hypot(court_x - HOOP_COURT_X, court_y - HOOP_COURT_Y)

    def compute_lateral_deviation(
        self,
        shooter_court_x: float,
        shooter_court_y: float,
        ball_at_hoop_px_x: float,
    ) -> Tuple[float, str]:
        dx_px = ball_at_hoop_px_x - self.hoop_center_px.x
        dx_m = dx_px * self.hoop_m_per_px
        dist_m = max(self.distance_to_hoop_m(shooter_court_x, shooter_court_y), 1.5)
        angle_rad = math.atan2(dx_m, dist_m)
        angle_deg = round(math.degrees(angle_rad), 2)

        if abs(angle_deg) <= 1.5:
            direction = "center"
        elif angle_deg < 0:
            direction = "left"
        else:
            direction = "right"
        return angle_deg, direction
