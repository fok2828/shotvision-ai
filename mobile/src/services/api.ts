import { auth } from './firebase';
import type { CalibrationConfig, JobStatusResponse } from '../types/analysis';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000';

export async function submitVideoForAnalysis(params: {
  videoUri: string;
  calibration: CalibrationConfig;
  title: string;
  sessionId?: string;
}): Promise<{ job_id: string; session_id: string }> {
  const token = auth.currentUser ? await auth.currentUser.getIdToken() : 'dev-token';

  const form = new FormData();
  form.append('calibration_json', JSON.stringify(params.calibration));
  form.append('title', params.title);
  if (params.sessionId) {
    form.append('session_id', params.sessionId);
  }

  // React Native FormData file object
  form.append('video', {
    uri: params.videoUri,
    name: 'shooting_session.mp4',
    type: 'video/mp4',
  } as unknown as Blob);

  const res = await fetch(`${API_BASE}/api/v1/analyze`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Analysis request failed (${res.status}): ${errText}`);
  }

  return res.json();
}

export async function pollAnalysisJob(
  jobId: string,
  onProgress?: (progress: number) => void,
  intervalMs = 1200,
  maxAttempts = 120
): Promise<JobStatusResponse> {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(`${API_BASE}/api/v1/jobs/${jobId}`);
    if (!res.ok) {
      throw new Error(`Failed to fetch job status (${res.status})`);
    }
    const data: JobStatusResponse = await res.json();
    onProgress?.(data.progress);

    if (data.status === 'completed') {
      return data;
    }
    if (data.status === 'failed') {
      throw new Error(data.error || 'Video analysis failed');
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error('Analysis timed out');
}
