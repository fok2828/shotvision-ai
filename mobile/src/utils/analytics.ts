import type { ShotMetrics } from '../types/analysis';

export interface ZoneStats {
  zoneName: string;
  attempts: number;
  made: number;
  fgPct: number;
}

export function classifyCourtZone(courtX: number, courtY: number): string {
  const dx = courtX - 7.5;
  const dy = courtY - 1.575;
  const dist = Math.hypot(dx, dy);

  if (dist <= 2.2) return '禁區 (Paint)';
  const isCornerThree = courtY < 3.0 && (courtX <= 0.95 || courtX >= 14.05);
  if (isCornerThree || dist >= 6.75) {
    if (courtY < 2.99) {
      return dx < 0 ? '左側底角三分' : '右側底角三分';
    }
    if (Math.abs(dx) < 2.2) return '弧頂三分';
    return dx < 0 ? '左側 45° 三分' : '右側 45° 三分';
  }
  if (Math.abs(dx) < 1.8 && courtY >= 4.5) return '罰球線中距離';
  return dx < 0 ? '左側中距離' : '右側中距離';
}

export function computeZoneBreakdown(shots: ShotMetrics[]): ZoneStats[] {
  const map = new Map<string, { attempts: number; made: number }>();
  for (const s of shots) {
    const zone = classifyCourtZone(s.court_x, s.court_y);
    const cur = map.get(zone) || { attempts: 0, made: 0 };
    cur.attempts += 1;
    if (s.made) cur.made += 1;
    map.set(zone, cur);
  }
  return Array.from(map.entries()).map(([zoneName, val]) => ({
    zoneName,
    attempts: val.attempts,
    made: val.made,
    fgPct: val.attempts > 0 ? Math.round((val.made / val.attempts) * 1000) / 10 : 0,
  }));
}

export function formatDeviationLabel(deg: number, dir: 'left' | 'right' | 'center'): string {
  if (dir === 'center' || Math.abs(deg) <= 1.5) return '正中 (Center)';
  const absDeg = Math.abs(deg).toFixed(1);
  return dir === 'left' ? `偏左 ${absDeg}°` : `偏右 ${absDeg}°`;
}
