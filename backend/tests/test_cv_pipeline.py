from __future__ import annotations

import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.cv.calibration import CourtCalibrator, HOOP_COURT_X, HOOP_COURT_Y
from app.models.schemas import BoundingBox, CalibrationConfig, OutcomeType, Point2D
from app.services.pipeline import run_analysis_pipeline
from tests.generate_synthetic_video import generate_synthetic_shooting_mp4


class TestShotVisionPipeline(unittest.TestCase):
    def setUp(self) -> None:
        self.calibration = CalibrationConfig(
            image_points=[
                Point2D(x=120.0, y=290.0),
                Point2D(x=490.0, y=290.0),
                Point2D(x=540.0, y=340.0),
                Point2D(x=90.0, y=340.0),
            ],
            hoop_bbox=BoundingBox(x=462.0, y=114.0, width=36.0, height=12.0),
            shooting_hand="right",
        )

    def test_homography_key_corners(self) -> None:
        cal = CourtCalibrator(self.calibration)
        cx, cy = cal.pixel_to_court(120.0, 290.0)
        self.assertAlmostEqual(cx, 5.05, delta=0.05)
        self.assertAlmostEqual(cy, 5.80, delta=0.05)

        cx2, cy2 = cal.pixel_to_court(540.0, 340.0)
        self.assertAlmostEqual(cx2, 9.95, delta=0.05)
        self.assertAlmostEqual(cy2, 0.00, delta=0.05)

        dist = cal.distance_to_hoop_m(HOOP_COURT_X, HOOP_COURT_Y)
        self.assertAlmostEqual(dist, 0.0, delta=1e-6)

    def test_synthetic_multi_shot_pipeline(self) -> None:
        with tempfile.TemporaryDirectory() as tmpdir:
            video_path = os.path.join(tmpdir, "synthetic_shots.mp4")
            generate_synthetic_shooting_mp4(video_path, fps=30)

            summary, shots = run_analysis_pipeline(
                video_path=video_path,
                calibration=self.calibration,
                session_id="test-session-001",
                title="Synthetic 2-Shot Test",
            )

            self.assertEqual(summary.total_shots, 2)
            self.assertEqual(summary.made_shots, 1)
            self.assertAlmostEqual(summary.fg_percentage, 50.0, delta=0.1)

            shot1, shot2 = shots[0], shots[1]
            self.assertTrue(shot1.made)
            self.assertEqual(shot1.outcome_type, OutcomeType.SWISH)
            self.assertGreater(shot1.release_arc_deg, 25.0)
            self.assertGreater(shot1.release_speed_ms, 3.5)
            self.assertEqual(shot1.lateral_deviation_direction.value, "center")

            self.assertFalse(shot2.made)
            self.assertEqual(shot2.outcome_type, OutcomeType.AIRBALL)
            self.assertEqual(shot2.lateral_deviation_direction.value, "left")

            self.assertGreaterEqual(summary.form_consistency_score, 0.0)
            self.assertLessEqual(summary.form_consistency_score, 100.0)

    def test_fastapi_health_and_job_processor(self) -> None:
        from app.main import JOBS, _process_job, get_job_status, health
        from app.models.schemas import JobStatusResponse

        self.assertEqual(health()["status"], "ok")

        with tempfile.TemporaryDirectory() as tmpdir:
            video_path = os.path.join(tmpdir, "api_test.mp4")
            generate_synthetic_shooting_mp4(video_path, fps=30)

            job_id = "job-test-123"
            JOBS[job_id] = JobStatusResponse(
                job_id=job_id,
                session_id="sess-123",
                status="processing",
                progress=0.0,
            )
            _process_job(
                job_id=job_id,
                video_path=video_path,
                calibration=self.calibration,
                session_id="sess-123",
                title="API Job Test",
                uid="dev-user",
                cleanup=False,
            )
            res = get_job_status(job_id)
            self.assertEqual(res.status, "completed")
            self.assertEqual(res.progress, 1.0)
            self.assertIsNotNone(res.summary)
            self.assertEqual(res.summary.total_shots, 2)


if __name__ == "__main__":
    unittest.main()
