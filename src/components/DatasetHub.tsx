import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  Pencil,
  Play,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { DOMAIN_LABELS, type BisindoDomain } from '../data/bisindoCatalog';
import {
  parseImportedDatasetJson,
  serializeDatasetToCsv,
  type KeypointSample,
} from '../lib/bisindoEngine';
import type { StoragePersistenceInfo } from '../lib/datasetStorage';
import {
  RECORDING_TARGET_FRAMES,
  TrainingRecorder,
  type RecordedGesturePayload,
} from './TrainingRecorder';

interface DatasetHubProps {
  datasetSamples: KeypointSample[];
  storageInfo: StoragePersistenceInfo;
  onAddRecordedSamples: (samples: KeypointSample[]) => void;
  onEditRecordedWord: (
    oldWord: string,
    patch: {
      word: string;
      domain: BisindoDomain;
      motionNote: string;
    }
  ) => void;
  onDeleteRecordedWord: (word: string) => void;
  onClearAllDataset: () => void;
  onTestWordInHud: (word: string) => void;
}

function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatDateLabel(ts?: number): string {
  if (!ts) return 'Tersimpan permanen';
  try {
    return new Date(ts).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Tersimpan permanen';
  }
}

export function DatasetHub({
  datasetSamples,
  storageInfo,
  onAddRecordedSamples,
  onEditRecordedWord,
  onDeleteRecordedWord,
  onClearAllDataset,
  onTestWordInHud,
}: DatasetHubProps) {
  const [newWord, setNewWord] = useState('');
  const [newDomain, setNewDomain] = useState<BisindoDomain>('dasar');
  const [newMotionNote, setNewMotionNote] = useState('');
  const [recordedGesture, setRecordedGesture] = useState<RecordedGesturePayload | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Inline word editor state
  const [editingWord, setEditingWord] = useState<string | null>(null);
  const [editWordText, setEditWordText] = useState('');
  const [editWordDomain, setEditWordDomain] = useState<BisindoDomain>('dasar');
  const [editWordNote, setEditWordNote] = useState('');
  const [editErr, setEditErr] = useState<string | null>(null);

  const recordedWordGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        word: string;
        domain: BisindoDomain;
        motionNote: string;
        hands: 1 | 2;
        count: number;
        recordedAt?: number;
        source: string;
      }
    >();

    for (const s of datasetSamples) {
      const existing = map.get(s.word);
      if (existing) {
        existing.count += 1;
        if (s.hands === 2) existing.hands = 2;
      } else {
        map.set(s.word, {
          word: s.word,
          domain: s.domain,
          motionNote: s.motionNote ?? '',
          hands: s.hands,
          count: 1,
          recordedAt: s.recordedAt,
          source: s.source,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => (b.recordedAt ?? 0) - (a.recordedAt ?? 0));
  }, [datasetSamples]);

  const handleSaveRecordedSign = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const cleanedWord = newWord.trim();
    if (cleanedWord.length < 1) {
      setFormError('Nama kosakata minimal terdiri dari 1 karakter.');
      return;
    }
    if (!recordedGesture || recordedGesture.frames.length < RECORDING_TARGET_FRAMES) {
      setFormError(
        `Rekam gerakan Anda terlebih dahulu hingga mencapai ${RECORDING_TARGET_FRAMES} frame sebelum menyimpan.`
      );
      return;
    }

    const cleanedNote = newMotionNote.trim();
    const nowTs = recordedGesture.recordedAt || Date.now();
    const sourceLabel =
      recordedGesture.captureMode === 'webcam'
        ? 'Rekaman Kamera Pribadi (30 Frame)'
        : 'Rekaman Kanvas Pribadi (30 Frame)';

    const created: KeypointSample[] = recordedGesture.frames.map((vec, idx) => ({
      id: `rec-${nowTs}-${idx}`,
      word: cleanedWord,
      domain: newDomain,
      vector: vec,
      motionPattern: recordedGesture.motionSignature.pattern,
      motionVector: recordedGesture.motionSignature.motionVector,
      motionNote: cleanedNote || undefined,
      recordedAt: nowTs,
      // Store representative hand landmarks & 30-frame trajectory on the first frame for compact storage & HUD replay
      previewLandmarks: idx === 0 ? recordedGesture.previewLandmarks : undefined,
      previewTrail: idx === 0 ? recordedGesture.previewTrail : undefined,
      source: sourceLabel,
      hands: recordedGesture.hands,
      isCustom: true,
    }));

    onAddRecordedSamples(created);
    setNewWord('');
    setNewMotionNote('');
    setRecordedGesture(null);
    setStatusMessage(
      `Kosakata “${cleanedWord}” (${created.length} frame) berhasil disimpan secara permanen ke dataset pribadi Anda.`
    );
  };

  const startEditGroup = (group: {
    word: string;
    domain: BisindoDomain;
    motionNote: string;
  }) => {
    setEditingWord(group.word);
    setEditWordText(group.word);
    setEditWordDomain(group.domain);
    setEditWordNote(group.motionNote);
    setEditErr(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWord) return;
    setEditErr(null);

    const cleaned = editWordText.trim();
    if (cleaned.length < 1) {
      setEditErr('Nama kosakata minimal terdiri dari 1 karakter.');
      return;
    }

    onEditRecordedWord(editingWord, {
      word: cleaned,
      domain: editWordDomain,
      motionNote: editWordNote.trim(),
    });
    setEditingWord(null);
    setStatusMessage(`Kosakata diperbarui menjadi “${cleaned}” dan tersimpan permanen.`);
  };

  const handleExportCsv = () => {
    if (datasetSamples.length === 0) return;
    const csv = serializeDatasetToCsv(datasetSamples);
    triggerFileDownload(csv, 'signlens_dataset_rekaman_pribadi.csv', 'text/csv;charset=utf-8;');
    setStatusMessage(`Dataset pribadi diekspor ke CSV (${datasetSamples.length} frame).`);
  };

  const handleExportJson = () => {
    if (datasetSamples.length === 0) return;
    const json = JSON.stringify(datasetSamples, null, 2);
    triggerFileDownload(json, 'signlens_dataset_rekaman_pribadi.json', 'application/json');
    setStatusMessage(`Cadangan permanen JSON berhasil diunduh (${datasetSamples.length} frame).`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormError(null);
    setStatusMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedDatasetJson(text);
      onAddRecordedSamples(imported);
      setStatusMessage(
        `Berhasil mengimpor ${imported.length} frame dari ${file.name} dan menyimpannya secara permanen.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membaca file dataset JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Permanent Backup Controls */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Latih Kosakata & Gerakan Pribadi (30 Frame)
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Buat kosakata dan rekam sendiri gerakan tangan Anda selama {RECORDING_TARGET_FRAMES}{' '}
            frame tanpa dataset bawaan. Seluruh hasil rekaman disimpan permanen di penyimpanan
            perangkat Anda dan langsung aktif di Layar HUD.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportJson}
            disabled={datasetSamples.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/60 hover:text-white disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>Cadangkan (.JSON)</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={datasetSamples.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/60 hover:text-white disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>Ekspor (.CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-cyan-500/60 hover:text-white whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
            <span>Impor JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportFile}
          />
        </div>
      </div>

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <p className="text-xs text-slate-400">Kosakata Rekaman Anda</p>
          <p
            data-testid="dataset-classes-count"
            className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-50"
          >
            {recordedWordGroups.length}{' '}
            <span className="text-xs font-normal text-slate-400">kosakata</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <p className="text-xs text-slate-400">Total Frame Tersimpan</p>
          <p
            data-testid="dataset-total-samples"
            className="mt-1 font-mono text-2xl font-semibold tabular-nums text-cyan-400"
          >
            {datasetSamples.length}{' '}
            <span className="text-xs font-normal text-slate-400">frame 71D</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#111827] p-4">
          <p className="text-xs text-slate-400">Penyimpanan Permanen</p>
          <p
            data-testid="storage-engine-status"
            className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-emerald-400"
          >
            <HardDrive className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {storageInfo.engine === 'indexeddb' ? 'IndexedDB Permanen' : 'Penyimpanan Lokal'}
            </span>
          </p>
        </div>
      </div>

      {/* Main 2-Column Split: 30-Frame Self-Recording Studio (Left) + Permanent Personal Dataset (Right) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: 30-Frame Self-Recording Studio + Free-Form Vocabulary Form */}
        <section className="space-y-4 rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-7">
          <div>
            <h2 className="text-base font-semibold text-slate-100">
              1. Rekam Gerakan Anda ({RECORDING_TARGET_FRAMES} Frame) & Beri Nama Kosakata
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Tidak ada pola gerakan yang ditentukan sebelumnya. Rekam gerakan tangan Anda sendiri
              selama 30 frame, tulis kosakata bebas Anda, lalu simpan permanen.
            </p>
          </div>

          <TrainingRecorder
            recordedSummary={
              recordedGesture
                ? {
                    frameCount: recordedGesture.frames.length,
                    hands: recordedGesture.hands,
                    pathLength: recordedGesture.motionSignature.pathLength,
                    captureMode: recordedGesture.captureMode,
                  }
                : null
            }
            onRecordingComplete={(payload) => {
              setRecordedGesture(payload);
              setFormError(null);
              setStatusMessage(
                `Rekaman ${payload.frames.length} frame selesai! Tulis nama kosakata Anda di bawah lalu klik Simpan Permanen.`
              );
            }}
            onClearRecording={() => setRecordedGesture(null)}
          />

          <form onSubmit={handleSaveRecordedSign} className="space-y-3.5 pt-1" noValidate>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="custom-bisindo-word"
                  className="block text-xs font-medium text-slate-300"
                >
                  Kosakata / Frasa Buatan Anda
                </label>
                <input
                  id="custom-bisindo-word"
                  type="text"
                  value={newWord}
                  onChange={(e) => {
                    setNewWord(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder="Tulis kata atau kalimat sendiri, mis. Halo Nama Saya..."
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0E17] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="custom-bisindo-domain"
                  className="block text-xs font-medium text-slate-300"
                >
                  Kategori
                </label>
                <select
                  id="custom-bisindo-domain"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value as BisindoDomain)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0E17] px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="dasar">Dasar</option>
                  <option value="kesehatan">Kesehatan</option>
                  <option value="pendidikan">Pendidikan</option>
                  <option value="publik">Fasilitas Publik</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="custom-motion-note"
                className="block text-xs font-medium text-slate-300"
              >
                Catatan Gerakan Anda (Opsional)
              </label>
              <input
                id="custom-motion-note"
                type="text"
                value={newMotionNote}
                onChange={(e) => setNewMotionNote(e.target.value)}
                placeholder="Contoh: Angkat tangan kanan perlahan ke depan dada"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B0E17] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-rose-400">
                {formError}
              </p>
            )}

            {statusMessage && (
              <p
                role="status"
                className="flex items-center gap-1.5 text-xs font-medium text-emerald-400"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{statusMessage}</span>
              </p>
            )}

            <button
              type="submit"
              data-testid="save-recorded-sign-btn"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>
                {recordedGesture
                  ? `Simpan Permanen (${recordedGesture.frames.length} Frame)`
                  : `Rekam ${RECORDING_TARGET_FRAMES} Frame Dulu untuk Menyimpan`}
              </span>
            </button>
          </form>
        </section>

        {/* Right: Permanently Saved Personal Dataset */}
        <section className="space-y-4 rounded-xl border border-slate-800 bg-[#111827] p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-100">
                2. Dataset Pribadi Tersimpan ({recordedWordGroups.length})
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Otomatis tersimpan permanen meski halaman dimuat ulang.
              </p>
            </div>

            {recordedWordGroups.length > 0 && !confirmClearAll && (
              <button
                type="button"
                data-testid="clear-all-dataset-btn"
                onClick={() => setConfirmClearAll(true)}
                className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus Semua</span>
              </button>
            )}
          </div>

          {confirmClearAll && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-500/50 bg-rose-950/40 p-3 text-xs text-rose-100"
            >
              <span>Hapus seluruh {recordedWordGroups.length} kosakata rekaman permanen?</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="rounded-md border border-slate-700 bg-[#0B0E17] px-2.5 py-1 text-xs text-slate-200"
                >
                  Batal
                </button>
                <button
                  type="button"
                  data-testid="confirm-clear-all-btn"
                  onClick={() => {
                    onClearAllDataset();
                    setConfirmClearAll(false);
                    setEditingWord(null);
                    setStatusMessage('Seluruh dataset pribadi telah dihapus.');
                  }}
                  className="rounded-md bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-400"
                >
                  Ya, Hapus Semua
                </button>
              </div>
            </div>
          )}

          {editingWord && (
            <form
              onSubmit={handleSaveEdit}
              className="space-y-2.5 rounded-lg border border-cyan-500/50 bg-[#0B0E17] p-3.5"
              noValidate
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-cyan-300">Edit Kosakata Rekaman</p>
                <button
                  type="button"
                  onClick={() => setEditingWord(null)}
                  aria-label="Batal edit kosakata"
                  className="text-slate-400 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <input
                type="text"
                value={editWordText}
                onChange={(e) => setEditWordText(e.target.value)}
                aria-label="Nama kosakata"
                className="w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
              <select
                value={editWordDomain}
                onChange={(e) => setEditWordDomain(e.target.value as BisindoDomain)}
                aria-label="Kategori kosakata"
                className="w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="dasar">Dasar</option>
                <option value="kesehatan">Kesehatan</option>
                <option value="pendidikan">Pendidikan</option>
                <option value="publik">Fasilitas Publik</option>
              </select>
              <input
                type="text"
                value={editWordNote}
                onChange={(e) => setEditWordNote(e.target.value)}
                placeholder="Catatan gerakan Anda (opsional)"
                aria-label="Catatan gerakan"
                className="w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
              {editErr && (
                <p role="alert" className="text-[11px] text-rose-400">
                  {editErr}
                </p>
              )}
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingWord(null)}
                  className="rounded-md border border-slate-700 px-2.5 py-1 text-xs text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-cyan-500 px-3 py-1 text-xs font-semibold text-slate-950"
                >
                  Simpan
                </button>
              </div>
            </form>
          )}

          {recordedWordGroups.length === 0 ? (
            <div
              data-testid="empty-dataset-state"
              className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#0B0E17] px-5 py-10 text-center"
            >
              <Database className="h-7 w-7 text-slate-600" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-200">Dataset Masih Kosong</p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                Semua dataset bawaan sudah dihapus. Silakan aktifkan kamera di sebelah kiri, rekam
                gerakan Anda selama 30 frame, lalu beri nama kosakata sendiri.
              </p>
            </div>
          ) : (
            <div className="max-h-[540px] space-y-2.5 overflow-y-auto pr-1">
              {recordedWordGroups.map((group) => (
                <article
                  key={group.word}
                  data-testid={`recorded-word-card-${group.word}`}
                  className="rounded-xl border border-slate-800 bg-[#0B0E17] p-3.5 transition-colors hover:border-slate-700"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-100">{group.word}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {DOMAIN_LABELS[group.domain]} ·{' '}
                        <span className="font-mono tabular-nums text-cyan-300">
                          {group.count} frame
                        </span>{' '}
                        · {group.hands} tangan
                      </p>
                      {group.motionNote && (
                        <p className="mt-1 text-xs text-slate-300">{group.motionNote}</p>
                      )}
                      <p className="mt-1 text-[11px] text-slate-500">
                        {formatDateLabel(group.recordedAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTestWordInHud(group.word)}
                        aria-label={`Uji ${group.word} di Layar HUD`}
                        title="Uji di Layar HUD"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-800 bg-[#111827] text-cyan-400 transition-colors hover:border-cyan-500/60 hover:bg-cyan-500/15"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditGroup(group)}
                        aria-label={`Edit kosakata ${group.word}`}
                        title="Edit kosakata"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-800 bg-[#111827] text-slate-400 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteRecordedWord(group.word);
                          if (editingWord === group.word) setEditingWord(null);
                        }}
                        aria-label={`Hapus kosakata ${group.word}`}
                        title="Hapus kosakata"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-800 bg-[#111827] text-slate-400 transition-colors hover:border-rose-500/50 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
