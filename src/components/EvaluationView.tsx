import { useMemo, useState } from 'react';
import { CheckCircle2, Download, Play, AlertTriangle, Plus } from 'lucide-react';
import { DOMAIN_LABELS } from '../data/bisindoCatalog';
import {
  evaluateAddieBenchmarks,
  serializeEvaluationToCsv,
  type AddieEvaluationReport,
  type KeypointSample,
} from '../lib/bisindoEngine';

interface EvaluationViewProps {
  datasetSamples: KeypointSample[];
  onGoToRecorder: () => void;
}

export function EvaluationView({ datasetSamples, onGoToRecorder }: EvaluationViewProps) {
  const [evalSeed, setEvalSeed] = useState(42);
  const [runCount, setRunCount] = useState(1);

  const uniqueClasses = useMemo(
    () => new Set(datasetSamples.map((s) => s.word)).size,
    [datasetSamples]
  );

  const report: AddieEvaluationReport = useMemo(
    () => evaluateAddieBenchmarks(datasetSamples, evalSeed),
    [datasetSamples, evalSeed]
  );

  const handleRerun = () => {
    setEvalSeed((s) => s + 17);
    setRunCount((c) => c + 1);
  };

  const handleDownloadCsv = () => {
    if (uniqueClasses < 2) return;
    const csv = serializeEvaluationToCsv(report);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'signlens_addie_evaluation_report.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (uniqueClasses < 2) {
    return (
      <div className="space-y-6">
        <div className="border-b border-slate-800 pb-5">
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Evaluasi Prototipe Metode ADDIE
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Pengujian akurasi, Macro F1-Score, dan latensi dilakukan langsung terhadap dataset
            rekaman 30 frame buatan Anda sendiri.
          </p>
        </div>

        <div
          data-testid="evaluation-empty-state"
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#111827] px-6 py-14 text-center"
        >
          <p className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            {uniqueClasses} / 2 Kosakata Terekam ({datasetSamples.length} Frame)
          </p>
          <h2 className="mt-2 text-lg font-semibold text-slate-100">
            Rekam Minimal 2 Kosakata Sendiri untuk Evaluasi
          </h2>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Seluruh dataset bawaan sudah dihapus. Rekam minimal 2 gerakan berbeda (masing-masing 30
            frame) agar sistem dapat menghitung akurasi, Macro F1-Score, dan latensi dari dataset
            pribadi Anda.
          </p>
          <button
            type="button"
            onClick={onGoToRecorder}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Buka Studio Rekam 30 Frame</span>
          </button>
        </div>
      </div>
    );
  }

  // SVG Chart dimensions
  const chartW = 560;
  const chartH = 232;
  const padL = 48;
  const padR = 28;
  const padT = 30;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const yMin = 75;
  const yMax = 102;
  const mapY = (val: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, val));
    return padT + innerH - ((clamped - yMin) / (yMax - yMin)) * innerH;
  };
  const mapX = (idx: number, total: number) =>
    total <= 1 ? padL + innerW / 2 : padL + (idx / (total - 1)) * innerW;

  const accPoints = report.distanceResults
    .map((r, i) => `${mapX(i, report.distanceResults.length)},${mapY(r.accuracyPct)}`)
    .join(' ');
  const f1Points = report.distanceResults
    .map((r, i) => `${mapX(i, report.distanceResults.length)},${mapY(r.macroF1Pct)}`)
    .join(' ');
  const target90Y = mapY(90);

  const nonEmptyDomains = report.domainResults.filter((d) => d.sampleCount > 0);

  return (
    <div className="space-y-8">
      {/* Header & Benchmark Actions */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Evaluasi Prototipe Metode ADDIE
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Pengujian empiris pembagian data terstratifikasi (80% latih / 20% uji) pada{' '}
            <span className="font-mono tabular-nums text-slate-200">{report.totalSamples}</span>{' '}
            frame rekaman pribadi Anda lintas variasi jarak kamera (0,5 m, 1,0 m, dan 1,5 m).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleRerun}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Jalankan Evaluasi</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111827] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>Unduh Laporan (.CSV)</span>
          </button>
        </div>
      </div>

      {/* 4-Column Scientific Metric Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-400">Akurasi Model Global</p>
          <p
            data-testid="eval-accuracy"
            className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-50"
          >
            {report.overallAccuracyPct.toFixed(2)}
            <span className="ml-1 text-xs font-normal text-slate-400">%</span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400">
            {report.meetsAccuracyTarget ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Memenuhi target (≥ 90%)</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span className="text-amber-300">Di bawah target 90%</span>
              </>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-400">Macro F1-Score</p>
          <p
            data-testid="eval-macro-f1"
            className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-50"
          >
            {report.overallMacroF1Pct.toFixed(2)}
            <span className="ml-1 text-xs font-normal text-slate-400">%</span>
          </p>
          <p className="mt-2 font-mono text-xs tabular-nums text-slate-400">
            {report.uniqueClasses} kelas · uji #{runCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-400">Rata-Rata Latensi Inferensi</p>
          <p
            data-testid="eval-latency"
            className="mt-2 font-mono text-3xl font-bold tabular-nums text-cyan-400"
          >
            {report.overallAvgLatencyMs.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-slate-400">ms</span>
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {(report.overallAvgLatencyMs / 1000).toFixed(3)} dtk (target ≤ 1,00 dtk)
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <p className="text-xs font-medium text-slate-400">Partisi Data Pengujian</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-slate-50">
            {report.trainSamples}
            <span className="mx-1 text-base font-normal text-slate-500">/</span>
            {report.testSamples}
          </p>
          <p className="mt-2 text-xs text-slate-400">80% Latih · 20% Uji terstratifikasi</p>
        </div>
      </div>

      {/* Distance Variation Benchmark: SVG Chart + Distance Table */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Kurva Akurasi & Macro F1 pada Variasi Jarak Kamera
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Garis putus-putus menandai ambang batas target riset 90%.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-cyan-400" aria-hidden="true" />
                Akurasi
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-amber-400" aria-hidden="true" />
                Macro F1
              </span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label="Grafik akurasi dan Macro F1-Score pada jarak 0,5 m, 1,0 m, dan 1,5 m"
              className="w-full min-w-[340px]"
            >
              {[75, 85, 90, 100].map((tick) => {
                const y = mapY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      stroke={tick === 90 ? '#06B6D4' : '#1E293B'}
                      strokeDasharray={tick === 90 ? '4 4' : undefined}
                      strokeWidth={tick === 90 ? 1.25 : 1}
                      opacity={tick === 90 ? 0.65 : 1}
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              <text
                x={chartW - padR}
                y={target90Y - 6}
                textAnchor="end"
                fill="#22D3EE"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                Target ≥ 90%
              </text>

              <polyline fill="none" stroke="#06B6D4" strokeWidth="2.5" points={accPoints} />
              <polyline
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeDasharray="6 3"
                points={f1Points}
              />

              {report.distanceResults.map((row, idx) => {
                const cx = mapX(idx, report.distanceResults.length);
                const cyAcc = mapY(row.accuracyPct);
                const cyF1 = mapY(row.macroF1Pct);
                return (
                  <g key={row.distanceMeters}>
                    <circle
                      cx={cx}
                      cy={cyAcc}
                      r="4.5"
                      fill="#06B6D4"
                      stroke="#0B0E17"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={cx}
                      cy={cyF1}
                      r="3.5"
                      fill="#F59E0B"
                      stroke="#0B0E17"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={cyAcc - 10}
                      textAnchor="middle"
                      fill="#E2E8F0"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {row.accuracyPct.toFixed(1)}%
                    </text>
                    <text
                      x={cx}
                      y={chartH - 10}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {row.distanceMeters.toFixed(1)} m
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <section className="rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-6">
          <h2 className="text-sm font-semibold text-slate-100">
            Hasil Pengujian per Variasi Jarak Pengambilan Gambar
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Evaluasi klasifikasi hybrid 71D pada dataset rekaman pribadi Anda.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Jarak</th>
                  <th className="py-2.5 px-3 font-medium text-right">Akurasi</th>
                  <th className="py-2.5 px-3 font-medium text-right">Macro F1</th>
                  <th className="py-2.5 px-3 font-medium text-right">Latensi</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {report.distanceResults.map((row) => (
                  <tr key={row.distanceMeters} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3 font-medium text-slate-200">{row.label}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-100">
                      {row.accuracyPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-200">
                      {row.macroF1Pct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-cyan-300">
                      {row.avgLatencyMs.toFixed(1)} ms
                    </td>
                    <td className="py-3 pl-3 text-right font-medium">
                      {row.meetsTarget ? (
                        <span className="text-emerald-400">Memenuhi</span>
                      ) : (
                        <span className="text-amber-400">Perlu Rekaman Tambahan</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Per-Domain Breakdown Table */}
      {nonEmptyDomains.length > 0 && (
        <section className="rounded-xl border border-slate-800 bg-[#111827] p-5">
          <h2 className="text-sm font-semibold text-slate-100">
            Performa per Kategori Rekaman Anda
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Kategori</th>
                  <th className="py-2.5 px-4 font-medium text-right">Total Uji</th>
                  <th className="py-2.5 px-4 font-medium text-right">Akurasi</th>
                  <th className="py-2.5 px-4 font-medium text-right">Macro F1-Score</th>
                  <th className="py-2.5 pl-4 font-medium text-right">Latensi Rata-rata</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {nonEmptyDomains.map((row) => (
                  <tr key={row.domain} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-4 font-medium text-slate-100">
                      {DOMAIN_LABELS[row.domain]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-300">
                      {row.sampleCount} frame
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-100">
                      {row.accuracyPct.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">
                      {row.macroF1Pct.toFixed(2)}%
                    </td>
                    <td className="py-3 pl-4 text-right font-mono tabular-nums text-cyan-300">
                      {row.avgLatencyMs.toFixed(1)} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
