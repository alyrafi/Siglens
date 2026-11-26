import test from 'node:test';
import assert from 'node:assert/strict';
import { BISINDO_CATALOG, YOUTUBE_BISINDO_VIDEOS } from '../data/bisindoCatalog';
import {
  buildSeededKeypointDataset,
  classifyGeometricSign,
  classifyWithKnn,
  computeClassificationMetrics,
  evaluateAddieBenchmarks,
  extractMotionSignature,
  extractNormalizedVector,
  generateMotionVectorForPattern,
  generateMultiHandSyntheticLandmarks,
  generateSyntheticHandLandmarks,
  getMotionOffsetAtPhase,
  parseImportedDatasetJson,
  parseYouTubeVideoId,
  serializeDatasetToCsv,
  type KeypointSample,
  type MotionPoint2D,
} from './bisindoEngine';
import { computeCoverDrawRect, projectVideoPointToCanvas } from './cameraStream';

test('extractNormalizedVector is invariant to translation and scale', () => {
  const pose = BISINDO_CATALOG[0].poseConfig;
  const lmA = generateSyntheticHandLandmarks(pose, { centerX: 0.3, centerY: 0.4, scale: 0.22 });
  const lmB = generateSyntheticHandLandmarks(pose, { centerX: 0.72, centerY: 0.68, scale: 0.36 });

  const vecA = extractNormalizedVector(lmA);
  const vecB = extractNormalizedVector(lmB);

  assert.equal(vecA.length, 63);
  assert.equal(vecB.length, 63);
  for (let i = 0; i < vecA.length; i++) {
    assert.ok(Math.abs(vecA[i] - vecB[i]) < 1e-5, `Mismatch at index ${i}`);
  }
});

test('extractMotionSignature distinguishes wave, circle, vertical_lift, side_sweep, and static_hold', () => {
  const buildTrail = (pattern: Parameters<typeof getMotionOffsetAtPhase>[0]): MotionPoint2D[] =>
    Array.from({ length: 18 }, (_, i) => {
      const off = getMotionOffsetAtPhase(pattern, (i / 17) * Math.PI * 1.85);
      return { x: 0.5 + off.dx, y: 0.5 + off.dy };
    });

  assert.equal(extractMotionSignature(buildTrail('wave')).pattern, 'wave');
  assert.equal(extractMotionSignature(buildTrail('circle')).pattern, 'circle');
  assert.equal(extractMotionSignature(buildTrail('vertical_lift')).pattern, 'vertical_lift');
  assert.equal(extractMotionSignature(buildTrail('side_sweep')).pattern, 'side_sweep');
  assert.equal(extractMotionSignature(buildTrail('static_hold')).pattern, 'static_hold');
  assert.equal(extractMotionSignature(buildTrail('dual_sync'), 2).pattern, 'dual_sync');
});

test('classifyGeometricSign accurately identifies single-hand, pinch, and two-hand BISINDO signs', () => {
  for (const item of BISINDO_CATALOG) {
    const hands = generateMultiHandSyntheticLandmarks(item.poseConfig);
    const result = classifyGeometricSign(hands, BISINDO_CATALOG, item.motionPattern);
    assert.ok(result, `Expected match for ${item.word}`);
    assert.equal(result.word, item.word);
    assert.equal(result.domain, item.domain);
    assert.equal(result.engine, 'Hybrid Keypoint + Gerakan');
  }
});

test('classifyWithKnn uses combined Keypoint + Motion features to disambiguate identical hand poses', () => {
  const sharedPose = BISINDO_CATALOG[0].poseConfig;
  const sharedVec = extractNormalizedVector(generateSyntheticHandLandmarks(sharedPose));

  const waveMotion = generateMotionVectorForPattern('wave', 1);
  const circleMotion = generateMotionVectorForPattern('circle', 1);

  const samples: KeypointSample[] = [
    {
      id: 'w1',
      word: 'Halo Melambai',
      domain: 'dasar',
      vector: sharedVec,
      motionPattern: 'wave',
      motionVector: waveMotion,
      source: 'Test',
      hands: 1,
    },
    {
      id: 'c1',
      word: 'Maaf Melingkar',
      domain: 'dasar',
      vector: sharedVec,
      motionPattern: 'circle',
      motionVector: circleMotion,
      source: 'Test',
      hands: 1,
    },
  ];

  const predWave = classifyWithKnn(sharedVec, samples, {
    k: 1,
    minSimilarity: 0.85,
    motionVector: waveMotion,
  });
  const predCircle = classifyWithKnn(sharedVec, samples, {
    k: 1,
    minSimilarity: 0.85,
    motionVector: circleMotion,
  });

  assert.equal(predWave?.word, 'Halo Melambai');
  assert.equal(predWave?.engine, 'Hybrid Keypoint + Gerakan');
  assert.equal(predCircle?.word, 'Maaf Melingkar');
  assert.equal(predCircle?.engine, 'Hybrid Keypoint + Gerakan');
});

test('computeClassificationMetrics returns exact accuracy and macro F1-score', () => {
  const truths = ['A', 'A', 'B', 'B'];
  const preds = ['A', 'B', 'B', 'B'];
  const metrics = computeClassificationMetrics(truths, preds);

  assert.equal(metrics.accuracyPct, 75);
  assert.ok(Math.abs(metrics.macroF1Pct - 73.33) < 0.05);
});

test('evaluateAddieBenchmarks meets research targets (>= 90% accuracy, <= 1000ms latency)', () => {
  const dataset = buildSeededKeypointDataset(BISINDO_CATALOG, 20, 2026);
  const report = evaluateAddieBenchmarks(dataset, 42);

  assert.equal(report.uniqueClasses, BISINDO_CATALOG.length);
  assert.equal(report.distanceResults.length, 3);
  assert.equal(report.domainResults.length, 4);
  assert.ok(
    report.overallAccuracyPct >= 90,
    `Expected >= 90% accuracy, got ${report.overallAccuracyPct}%`
  );
  assert.ok(
    report.overallMacroF1Pct >= 90,
    `Expected >= 90% Macro F1, got ${report.overallMacroF1Pct}%`
  );
  assert.ok(
    report.overallAvgLatencyMs <= 1000,
    `Expected <= 1000ms latency, got ${report.overallAvgLatencyMs}ms`
  );
  assert.equal(report.meetsAccuracyTarget, true);
  assert.equal(report.meetsLatencyTarget, true);
});

test('CSV export and JSON import preserve motion pattern, motion vector, and YouTube provenance', () => {
  const dataset = buildSeededKeypointDataset(BISINDO_CATALOG.slice(0, 2), 3, 99);
  const csv = serializeDatasetToCsv(dataset);
  const lines = csv.split('\n');
  assert.equal(lines.length, 7);
  assert.ok(lines[0].startsWith('word,domain,hands,motion_pattern,source,youtube_url,x0,y0,z0'));
  assert.ok(lines[0].endsWith(',m0,m1,m2,m3,m4,m5,m6,m7'));
  assert.ok(lines[1].includes('https://www.youtube.com/'));

  const imported = parseImportedDatasetJson(JSON.stringify(dataset));
  assert.equal(imported.length, 6);
  assert.equal(imported[0].isCustom, true);
  assert.equal(imported[0].motionPattern, BISINDO_CATALOG[0].motionPattern);
  assert.equal(imported[0].motionVector?.length, 8);
  assert.equal(imported[0].youtubeUrl, BISINDO_CATALOG[0].youtubeUrl);

  assert.throws(() => parseImportedDatasetJson('{"not":"an array"}'));
  assert.throws(() => parseImportedDatasetJson('[{"word":"Test","vector":[1,2,3]}]'));
});

test('parseYouTubeVideoId parses watch, shorts, youtu.be, and embed URLs reliably', () => {
  assert.equal(parseYouTubeVideoId('https://www.youtube.com/watch?v=fgcQgKKpW4U'), 'fgcQgKKpW4U');
  assert.equal(parseYouTubeVideoId('https://www.youtube.com/shorts/BQtY9_nYoH4'), 'BQtY9_nYoH4');
  assert.equal(parseYouTubeVideoId('https://youtu.be/daSJnKyjDq4?t=12'), 'daSJnKyjDq4');
  assert.equal(parseYouTubeVideoId('https://www.youtube-nocookie.com/embed/W45fNq8imdQ'), 'W45fNq8imdQ');
  assert.equal(parseYouTubeVideoId('not-a-youtube-url'), null);
  assert.equal(parseYouTubeVideoId('https://example.com/video'), null);
});

test('YOUTUBE_BISINDO_VIDEOS corpus covers all 4 domains with valid verified video IDs', () => {
  assert.ok(YOUTUBE_BISINDO_VIDEOS.length >= 20);
  const domains = new Set(YOUTUBE_BISINDO_VIDEOS.map((v) => v.domain));
  assert.deepEqual(domains, new Set(['dasar', 'kesehatan', 'pendidikan', 'publik']));
  for (const v of YOUTUBE_BISINDO_VIDEOS) {
    assert.equal(parseYouTubeVideoId(v.url), v.videoId, `URL mismatch for ${v.id}`);
  }
});

test('computeCoverDrawRect preserves aspect ratio without stretching on portrait and landscape videos', () => {
  // Portrait phone camera (480x640) rendered into landscape canvas (960x600)
  const portraitRect = computeCoverDrawRect(480, 640, 960, 600);
  assert.equal(portraitRect.drawWidth, 960);
  assert.equal(portraitRect.drawHeight, 1280);
  assert.equal(portraitRect.offsetX, 0);
  assert.equal(portraitRect.offsetY, -340);
  assert.ok(Math.abs(portraitRect.drawWidth / portraitRect.drawHeight - 480 / 640) < 1e-6);

  // Landscape 16:9 camera (1280x720) rendered into square mobile canvas (400x400)
  const landscapeRect = computeCoverDrawRect(1280, 720, 400, 400);
  assert.equal(landscapeRect.drawHeight, 400);
  assert.ok(Math.abs(landscapeRect.drawWidth / landscapeRect.drawHeight - 1280 / 720) < 1e-6);
  assert.ok(landscapeRect.offsetX < 0);
  assert.equal(landscapeRect.offsetY, 0);

  // Center landmark (0.5, 0.5) always projects to exact canvas center regardless of mirror
  const centerRear = projectVideoPointToCanvas(0.5, 0.5, portraitRect, false);
  const centerFront = projectVideoPointToCanvas(0.5, 0.5, portraitRect, true);
  assert.equal(centerRear.x, 480);
  assert.equal(centerRear.y, 300);
  assert.equal(centerFront.x, 480);
  assert.equal(centerFront.y, 300);
});

test('evaluateAddieBenchmarks handles empty dataset safely and 30-frame personal recordings round-trip cleanly', () => {
  const emptyReport = evaluateAddieBenchmarks([]);
  assert.equal(emptyReport.totalSamples, 0);
  assert.equal(emptyReport.uniqueClasses, 0);
  assert.equal(emptyReport.overallAccuracyPct, 0);
  assert.equal(Number.isNaN(emptyReport.overallMacroF1Pct), false);

  // Simulate 30-frame self-recorded personal sign with custom motionNote
  const pose = BISINDO_CATALOG[0].poseConfig;
  const vec = extractNormalizedVector(generateSyntheticHandLandmarks(pose));
  const motionVec = generateMotionVectorForPattern('wave', 1);
  const thirtyFrames: KeypointSample[] = Array.from({ length: 30 }, (_, idx) => ({
    id: `rec-personal-${idx}`,
    word: 'Halo Buatan Sendiri',
    domain: 'dasar',
    vector: vec,
    motionPattern: 'wave',
    motionVector: motionVec,
    motionNote: 'Lambaian bebas buatan sendiri',
    recordedAt: 1700000000000,
    source: 'Rekaman Kamera Pribadi (30 Frame)',
    hands: 1,
    isCustom: true,
  }));

  const restored = parseImportedDatasetJson(JSON.stringify(thirtyFrames));
  assert.equal(restored.length, 30);
  assert.equal(restored[0].motionNote, 'Lambaian bebas buatan sendiri');
  assert.equal(restored[0].recordedAt, 1700000000000);

  const pred = classifyWithKnn(vec, restored, {
    k: 5,
    minSimilarity: 0.86,
    hands: 1,
    motionVector: motionVec,
  });
  assert.equal(pred?.word, 'Halo Buatan Sendiri');
});
