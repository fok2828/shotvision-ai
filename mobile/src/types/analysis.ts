export type OutcomeType = 'swish' | 'bank' | 'rim_miss' | 'airball';
export type DeviationDirection = 'left' | 'right' | 'center';

export interface Point2D {
  x: number;
  y: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CalibrationConfig {
  image_points: Point2D[];
  hoop_bbox: BoundingBox;
  shooting_hand: 'left' | 'right';
}

export interface ShotMetrics {
  shot_index: number;
  made: boolean;
  outcome_type: OutcomeType;
  release_speed_ms: number;
  arm_angle_deg: number;
  release_arc_deg: number;
  knee_bend_deg: number;
  kinetic_sync_score: number;
  release_height_cm: number;
  jump_height_cm: number;
  lateral_deviation_deg: number;
  lateral_deviation_direction: DeviationDirection;
  court_x: number;
  court_y: number;
  timestamp_sec: number;
  trajectory_points: Point2D[];
}

export interface SessionSummary {
  session_id: string;
  title: string;
  status: 'processing' | 'completed' | 'failed';
  total_shots: number;
  made_shots: number;
  fg_percentage: number;
  avg_release_speed: number;
  avg_release_arc: number;
  avg_arm_angle: number;
  avg_knee_angle: number;
  avg_release_height_cm: number;
  avg_jump_height_cm: number;
  form_consistency_score: number;
  outcome_counts: Record<OutcomeType, number>;
  createdAt?: string;
}

export interface JobStatusResponse {
  job_id: string;
  session_id: string;
  status: 'processing' | 'completed' | 'failed';
  progress: number;
  error?: string | null;
  summary?: SessionSummary | null;
  shots: ShotMetrics[];
}
