from __future__ import annotations

import json
import os
import tempfile
import uuid
from typing import Dict, Optional
from fastapi import BackgroundTasks, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.models.schemas import (
    AnalyzeResponse,
    CalibrationConfig,
    JobStatusResponse,
)
from app.services.firebase_service import FirebaseService
from app.services.pipeline import run_analysis_pipeline

app = FastAPI(title="ShotVision AI CV Backend", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

firebase_service = FirebaseService()
JOBS: Dict[str, JobStatusResponse] = {}


def _process_job(
    job_id: str,
    video_path: str,
    calibration: CalibrationConfig,
    session_id: str,
    title: str,
    uid: str,
    cleanup: bool = True,
) -> None:
    try:
        def on_progress(p: float) -> None:
            if job_id in JOBS:
                JOBS[job_id].progress = p

        summary, shots = run_analysis_pipeline(
            video_path=video_path,
            calibration=calibration,
            session_id=session_id,
            title=title,
            progress_cb=on_progress,
        )
        JOBS[job_id].status = "completed"
        JOBS[job_id].progress = 1.0
        JOBS[job_id].summary = summary
        JOBS[job_id].shots = shots

        firebase_service.save_session_results(
            uid=uid,
            session_id=session_id,
            summary_dict=summary.model_dump(),
            shots_list=[s.model_dump() for s in shots],
        )
    except Exception as exc:
        JOBS[job_id].status = "failed"
        JOBS[job_id].error = str(exc)
    finally:
        if cleanup and os.path.exists(video_path):
            try:
                os.remove(video_path)
            except OSError:
                pass


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "shotvision-cv"}


@app.post("/api/v1/analyze", response_model=AnalyzeResponse)
async def analyze_video(
    background_tasks: BackgroundTasks,
    calibration_json: str = Form(...),
    session_id: Optional[str] = Form(None),
    title: str = Form("Shooting Session"),
    video: UploadFile = File(...),
    authorization: Optional[str] = Header(None),
) -> AnalyzeResponse:
    uid = firebase_service.verify_id_token(authorization)
    if uid is None:
        raise HTTPException(status_code=401, detail="Invalid or missing Firebase ID token")

    try:
        calibration = CalibrationConfig.model_validate(json.loads(calibration_json))
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Invalid calibration_json: {exc}") from exc

    sid = session_id or str(uuid.uuid4())
    job_id = str(uuid.uuid4())

    suffix = os.path.splitext(video.filename or "shot.mp4")[1] or ".mp4"
    tmp_fd, tmp_path = tempfile.mkstemp(prefix="shotvision_", suffix=suffix)
    os.close(tmp_fd)
    with open(tmp_path, "wb") as f:
        while chunk := await video.read(1024 * 1024):
            f.write(chunk)

    JOBS[job_id] = JobStatusResponse(
        job_id=job_id,
        session_id=sid,
        status="processing",
        progress=0.0,
    )

    background_tasks.add_task(
        _process_job,
        job_id=job_id,
        video_path=tmp_path,
        calibration=calibration,
        session_id=sid,
        title=title,
        uid=uid,
        cleanup=True,
    )

    return AnalyzeResponse(job_id=job_id, session_id=sid, status="processing")


@app.get("/api/v1/jobs/{job_id}", response_model=JobStatusResponse)
def get_job_status(job_id: str) -> JobStatusResponse:
    job = JOBS.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job
