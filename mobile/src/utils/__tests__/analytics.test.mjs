import test from 'node:test';
import assert from 'node:assert/strict';

function classifyCourtZone(courtX, courtY) {
  const dx = courtX - 7.5;
  const dy = courtY - 1.575;
  const dist = Math.hypot(dx, dy);

  if (dist <= 2.2) return '禁區 (Paint)';
  const isCornerThree = courtY < 3.0 && (courtX <= 0.95 || courtX >= 14.05);
  if (isCornerThree || dist >= 6.75) {
    if (courtY < 2.99) return dx < 0 ? '左側底角三分' : '右側底角三分';
    if (Math.abs(dx) < 2.2) return '弧頂三分';
    return dx < 0 ? '左側 45° 三分' : '右側 45° 三分';
  }
  if (Math.abs(dx) < 1.8 && courtY >= 4.5) return '罰球線中距離';
  return dx < 0 ? '左側中距離' : '右側中距離';
}

function formatDeviationLabel(deg, dir) {
  if (dir === 'center' || Math.abs(deg) <= 1.5) return '正中 (Center)';
  const absDeg = Math.abs(deg).toFixed(1);
  return dir === 'left' ? `偏左 ${absDeg}°` : `偏右 ${absDeg}°`;
}

test('classifyCourtZone maps paint, midrange, and 3pt zones', () => {
  assert.equal(classifyCourtZone(7.5, 2.0), '禁區 (Paint)');
  assert.equal(classifyCourtZone(7.5, 5.8), '罰球線中距離');
  assert.equal(classifyCourtZone(7.5, 8.6), '弧頂三分');
  assert.equal(classifyCourtZone(0.8, 1.5), '左側底角三分');
  assert.equal(classifyCourtZone(14.2, 1.5), '右側底角三分');
});

test('formatDeviationLabel formats left, right, and center', () => {
  assert.equal(formatDeviationLabel(-0.8, 'center'), '正中 (Center)');
  assert.equal(formatDeviationLabel(-4.2, 'left'), '偏左 4.2°');
  assert.equal(formatDeviationLabel(3.5, 'right'), '偏右 3.5°');
});
