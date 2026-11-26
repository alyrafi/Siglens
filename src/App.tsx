import { useCallback, useEffect, useMemo, useState } from 'react';
import { Trash2, Volume2 } from 'lucide-react';
import { DOMAIN_LABELS, type BisindoDomain } from './data/bisindoCatalog';
import type { KeypointSample } from './lib/bisindoEngine';
import {
  clearPermanentDataset,
  loadPermanentDataset,
  savePermanentDataset,
  type StoragePersistenceInfo,
} from './lib/datasetStorage';
import { speakIndonesian, stopSpeaking } from './lib/speechService';
import type { CameraFacingMode } from './lib/cameraStream';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { SmartGlassLens, type ActiveTranslation } from './components/SmartGlassLens';
import { VocabularyPanel, type RecordedWordSummary } from './components/VocabularyPanel';
import { DatasetHub } from './components/DatasetHub';
import { EvaluationView } from './components/EvaluationView';

interface TranscriptEntry {
  id: string;
  word: string;
  domain: BisindoDomain;
  timeLabel: string;
}

function formatShortTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('hud');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<CameraFacingMode>('environment');
  const [cameraLoading, setCameraLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);

  const [audioEnabled, setAudioEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeDomainFilter, setActiveDomainFilter] = useState<BisindoDomain | 'all'>('all');

  // Personal 30-frame recorded dataset only (zero pre-seeded datasets)
  const [recordedSamples, setRecordedSamples] = useState<KeypointSample[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [storageInfo, setStorageInfo] = useState<StoragePersistenceInfo>({
    engine: 'indexeddb',
    persistent: false,
  });

  const [activeWord, setActiveWord] = useState<string | null>(null);
  const [activeTranslation, setActiveTranslation] = useState<ActiveTranslation | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  // Load permanently saved personal dataset from IndexedDB on startup
  useEffect(() => {
    let active = true;
    void loadPermanentDataset().then(({ samples, info }) => {
      if (!active) return;
      setRecordedSamples(samples);
      setStorageInfo(info);
      setStorageReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist every dataset change permanently to IndexedDB once initial load completes
  useEffect(() => {
    if (!storageReady) return;
    void savePermanentDataset(recordedSamples).then((info) => {
      setStorageInfo(info);
    });
  }, [recordedSamples, storageReady]);

  const recordedWords = useMemo<RecordedWordSummary[]>(() => {
    const map = new Map<string, RecordedWordSummary>();
    for (const s of recordedSamples) {
      const curr = map.get(s.word);
      if (curr) {
        curr.sampleCount += 1;
        if (s.hands === 2) curr.hands = 2;
      } else {
        map.set(s.word, {
          word: s.word,
          domain: s.domain,
          sampleCount: 1,
          hands: s.hands,
          motionNote: s.motionNote,
          recordedAt: s.recordedAt,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => (b.recordedAt ?? 0) - (a.recordedAt ?? 0));
  }, [recordedSamples]);

  const previewSample = useMemo<KeypointSample | null>(() => {
    if (!activeWord) return null;
    return (
      recordedSamples.find((s) => s.word === activeWord && s.previewLandmarks?.length) ??
      recordedSamples.find((s) => s.word === activeWord) ??
      null
    );
  }, [recordedSamples, activeWord]);

  const triggerSpeech = useCallback(
    (text: string) => {
      if (!audioEnabled) return;
      speakIndonesian(text, {
        callbacks: {
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        },
      });
    },
    [audioEnabled]
  );

  const appendToTranscript = useCallback((word: string, domain: BisindoDomain) => {
    setTranscript((prev) => {
      const next: TranscriptEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        word,
        domain,
        timeLabel: formatShortTime(Date.now()),
      };
      return [...prev.slice(-7), next];
    });
  }, []);

  const handleSelectRecordedWord = useCallback(
    (item: RecordedWordSummary) => {
      setActiveWord(item.word);
      setActiveTranslation({
        word: item.word,
        domain: item.domain,
        confidence: 98.0,
        latencyMs: 28,
        engine: 'Rekaman Pribadi (30 Frame)',
        motionNote: item.motionNote,
        keypointsCount: item.hands * 21,
        timestamp: Date.now(),
      });
      appendToTranscript(item.word, item.domain);
      triggerSpeech(item.word);
    },
    [appendToTranscript, triggerSpeech]
  );

  const handleTestWordInHud = useCallback(
    (word: string) => {
      const target = recordedWords.find((w) => w.word === word);
      if (target) {
        handleSelectRecordedWord(target);
      }
      setActiveTab('hud');
    },
    [recordedWords, handleSelectRecordedWord]
  );

  const handleEditRecordedWord = useCallback(
    (
      oldWord: string,
      patch: {
        word: string;
        domain: BisindoDomain;
        motionNote: string;
      }
    ) => {
      setRecordedSamples((prev) =>
        prev.map((sample) =>
          sample.word === oldWord
            ? {
                ...sample,
                word: patch.word,
                domain: patch.domain,
                motionNote: patch.motionNote || undefined,
              }
            : sample
        )
      );
      setActiveWord((prev) => (prev === oldWord ? patch.word : prev));
      setActiveTranslation((prev) =>
        prev && prev.word === oldWord
          ? {
              ...prev,
              word: patch.word,
              domain: patch.domain,
              motionNote: patch.motionNote || undefined,
            }
          : prev
      );
    },
    []
  );

  const handleAddRecordedSamples = useCallback((samples: KeypointSample[]) => {
    setRecordedSamples((prev) => [...prev, ...samples]);
  }, []);

  const handleDeleteRecordedWord = useCallback((word: string) => {
    setRecordedSamples((prev) => prev.filter((s) => s.word !== word));
    setActiveWord((prev) => (prev === word ? null : prev));
    setActiveTranslation((prev) => (prev?.word === word ? null : prev));
  }, []);

  const handleClearAllDataset = useCallback(() => {
    setRecordedSamples([]);
    setActiveWord(null);
    setActiveTranslation(null);
    setTranscript([]);
    void clearPermanentDataset();
  }, []);

  const handleLivePrediction = useCallback(
    (prediction: ActiveTranslation) => {
      setActiveWord(prediction.word);
      setActiveTranslation(prediction);
      appendToTranscript(prediction.word, prediction.domain);
      triggerSpeech(prediction.word);
    },
    [appendToTranscript, triggerSpeech]
  );

  const handleToggleCamera = useCallback(() => {
    if (cameraActive) {
      setCameraActive(false);
      setCameraLoading(false);
      setCameraError(null);
      return;
    }
    setActiveTab('hud');
    setCameraError(null);
    setCameraLoading(true);
    setCameraActive(true);
  }, [cameraActive]);

  const handleToggleCameraFacing = useCallback(() => {
    setCameraFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
    if (cameraActive) {
      setCameraLoading(true);
    }
  }, [cameraActive]);

  const handleCameraReady = useCallback(() => {
    setCameraLoading(false);
  }, []);

  const handleCameraError = useCallback((message: string | null) => {
    setCameraLoading(false);
    setCameraError(message);
    if (message) {
      setCameraActive(false);
    }
  }, []);

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      if (prev) stopSpeaking();
      return !prev;
    });
  }, []);

  const handleSpeakSentence = useCallback(() => {
    if (transcript.length === 0) return;
    const sentence = transcript.map((t) => t.word).join('. ');
    speakIndonesian(sentence, {
      callbacks: {
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
      },
    });
  }, [transcript]);

  const goToRecorderTab = useCallback(() => {
    setFocusMode(false);
    setCameraActive(false);
    setActiveTab('dataset');
  }, []);

  return (
    <div className="min-h-screen bg-[#0B0E17] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'hud') {
            setFocusMode(false);
            setCameraActive(false);
          }
        }}
        cameraActive={cameraActive}
        cameraLoading={cameraLoading}
        onToggleCamera={handleToggleCamera}
      />

      <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">
        {activeTab === 'hud' && (
          <div className="space-y-5">
            {!focusMode && (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-slate-50 sm:text-2xl">
                    Layar Kacamata Pintar Penerjemah BISINDO
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-400 sm:text-sm">
                    Menerjemahkan gerakan 30 frame buatan Anda sendiri secara waktu nyata ke teks
                    HUD lensa dan audio Bahasa Indonesia.
                  </p>
                </div>
                <p className="font-mono text-xs tabular-nums text-slate-400 shrink-0">
                  {recordedWords.length} kosakata · {recordedSamples.length} frame tersimpan permanen
                </p>
              </div>
            )}

            <div
              className={
                focusMode
                  ? 'mx-auto max-w-5xl space-y-4'
                  : 'grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start'
              }
            >
              <div className={focusMode ? 'w-full space-y-4' : 'space-y-4 lg:col-span-8'}>
                <SmartGlassLens
                  cameraActive={cameraActive}
                  cameraFacingMode={cameraFacingMode}
                  onToggleCameraFacing={handleToggleCameraFacing}
                  onCameraError={handleCameraError}
                  onCameraReady={handleCameraReady}
                  cameraError={cameraError}
                  activeTranslation={activeTranslation}
                  previewSample={previewSample}
                  onLivePrediction={handleLivePrediction}
                  audioEnabled={audioEnabled}
                  onToggleAudio={handleToggleAudio}
                  isSpeaking={isSpeaking}
                  onReplayAudio={() => {
                    if (activeTranslation) triggerSpeech(activeTranslation.word);
                  }}
                  focusMode={focusMode}
                  onToggleFocusMode={() => setFocusMode((v) => !v)}
                  datasetSamples={recordedSamples}
                  recordedWordsCount={recordedWords.length}
                  onGoToRecorder={goToRecorderTab}
                />

                {focusMode && recordedWords.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-800 bg-[#111827] p-3">
                    {recordedWords.slice(0, 8).map((item) => (
                      <button
                        key={item.word}
                        type="button"
                        onClick={() => handleSelectRecordedWord(item)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          activeWord === item.word
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100'
                            : 'border-slate-800 bg-[#0B0E17] text-slate-300 hover:border-slate-600 hover:text-white'
                        }`}
                      >
                        {item.word}
                      </button>
                    ))}
                  </div>
                )}

                {!focusMode && (
                  <section
                    aria-label="Susunan kalimat dan riwayat terjemahan"
                    className="rounded-xl border border-slate-800 bg-[#111827] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-semibold text-slate-100">
                          Riwayat & Rangkaian Kalimat Suara
                        </h2>
                        <p className="text-xs text-slate-400">
                          Setiap gerakan rekaman Anda yang terdeteksi dirangkai agar dapat diucapkan
                          utuh.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleSpeakSentence}
                          disabled={transcript.length === 0}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-100 transition-colors hover:bg-cyan-500/25 disabled:opacity-40 whitespace-nowrap"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Ucapkan Kalimat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setTranscript([])}
                          disabled={transcript.length === 0}
                          aria-label="Hapus riwayat kalimat"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0E17] px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-slate-500 hover:text-white disabled:opacity-40 whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    </div>

                    <div
                      data-testid="transcript-list"
                      className="mt-3 min-h-[44px] rounded-lg border border-slate-800/90 bg-[#0B0E17] px-3.5 py-2.5"
                    >
                      {transcript.length === 0 ? (
                        <p className="text-xs text-slate-500">
                          Riwayat kosong. Rekam gerakan 30 frame Anda lalu peragakan di depan
                          kamera untuk menerjemahkan secara langsung.
                        </p>
                      ) : (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-100">
                          {transcript.map((entry, idx) => (
                            <span key={entry.id} className="inline-flex items-baseline gap-1.5">
                              {idx > 0 && (
                                <span aria-hidden="true" className="text-slate-600">
                                  /
                                </span>
                              )}
                              <span className="font-medium">{entry.word}</span>
                              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                                ({DOMAIN_LABELS[entry.domain]} · {entry.timeLabel})
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </section>
                )}
              </div>

              {!focusMode && (
                <div className="lg:col-span-4">
                  <VocabularyPanel
                    recordedWords={recordedWords}
                    activeWord={activeWord}
                    activeDomainFilter={activeDomainFilter}
                    onChangeDomainFilter={setActiveDomainFilter}
                    onSelectWord={handleSelectRecordedWord}
                    onEditWord={handleEditRecordedWord}
                    onDeleteWord={handleDeleteRecordedWord}
                    onGoToRecorder={goToRecorderTab}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'dataset' && (
          <DatasetHub
            datasetSamples={recordedSamples}
            storageInfo={storageInfo}
            onAddRecordedSamples={handleAddRecordedSamples}
            onEditRecordedWord={handleEditRecordedWord}
            onDeleteRecordedWord={handleDeleteRecordedWord}
            onClearAllDataset={handleClearAllDataset}
            onTestWordInHud={handleTestWordInHud}
          />
        )}

        {activeTab === 'evaluation' && (
          <EvaluationView datasetSamples={recordedSamples} onGoToRecorder={goToRecorderTab} />
        )}
      </main>
    </div>
  );
}
