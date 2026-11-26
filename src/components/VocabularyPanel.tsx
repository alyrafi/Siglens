import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Volume2, X } from 'lucide-react';
import { DOMAIN_LABELS, type BisindoDomain } from '../data/bisindoCatalog';

export interface RecordedWordSummary {
  word: string;
  domain: BisindoDomain;
  sampleCount: number;
  hands: 1 | 2;
  motionNote?: string;
  recordedAt?: number;
}

interface VocabularyPanelProps {
  recordedWords: RecordedWordSummary[];
  activeWord: string | null;
  activeDomainFilter: BisindoDomain | 'all';
  onChangeDomainFilter: (domain: BisindoDomain | 'all') => void;
  onSelectWord: (item: RecordedWordSummary) => void;
  onEditWord: (
    oldWord: string,
    patch: {
      word: string;
      domain: BisindoDomain;
      motionNote: string;
    }
  ) => void;
  onDeleteWord: (word: string) => void;
  onGoToRecorder: () => void;
}

const FILTER_TABS: ReadonlyArray<{ id: BisindoDomain | 'all'; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'dasar', label: 'Dasar' },
  { id: 'kesehatan', label: 'Kesehatan' },
  { id: 'pendidikan', label: 'Pendidikan' },
  { id: 'publik', label: 'Publik' },
];

export function VocabularyPanel({
  recordedWords,
  activeWord,
  activeDomainFilter,
  onChangeDomainFilter,
  onSelectWord,
  onEditWord,
  onDeleteWord,
  onGoToRecorder,
}: VocabularyPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTarget, setEditingTarget] = useState<RecordedWordSummary | null>(null);
  const [editWord, setEditWord] = useState('');
  const [editDomain, setEditDomain] = useState<BisindoDomain>('dasar');
  const [editMotionNote, setEditMotionNote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const openEditor = (item: RecordedWordSummary) => {
    setEditingTarget(item);
    setEditWord(item.word);
    setEditDomain(item.domain);
    setEditMotionNote(item.motionNote ?? '');
    setEditError(null);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTarget) return;
    setEditError(null);

    const trimmedWord = editWord.trim();
    if (trimmedWord.length < 1) {
      setEditError('Nama kosakata minimal terdiri dari 1 karakter.');
      return;
    }

    onEditWord(editingTarget.word, {
      word: trimmedWord,
      domain: editDomain,
      motionNote: editMotionNote.trim(),
    });
    setEditingTarget(null);
  };

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recordedWords.filter((item) => {
      const matchesDomain = activeDomainFilter === 'all' || item.domain === activeDomainFilter;
      const matchesQuery =
        !q ||
        item.word.toLowerCase().includes(q) ||
        (item.motionNote ?? '').toLowerCase().includes(q) ||
        DOMAIN_LABELS[item.domain].toLowerCase().includes(q);
      return matchesDomain && matchesQuery;
    });
  }, [recordedWords, activeDomainFilter, searchQuery]);

  return (
    <aside
      aria-label="Daftar kosakata rekaman pribadi"
      className="flex h-full flex-col rounded-xl border border-slate-800 bg-[#111827] p-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-100">Kosakata Rekaman Anda</h2>
        <span className="font-mono text-xs tabular-nums text-slate-400">
          {filteredWords.length} kosakata
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        Hanya menampilkan kosakata & gerakan 30 frame yang Anda rekam sendiri.
      </p>

      {/* Inline Editor */}
      {editingTarget && (
        <form
          onSubmit={handleSaveEdit}
          data-testid="vocab-edit-form"
          className="mt-3 space-y-2.5 rounded-lg border border-cyan-500/50 bg-[#0B0E17] p-3"
          noValidate
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-cyan-300">Edit Kosakata Rekaman</p>
            <button
              type="button"
              onClick={() => setEditingTarget(null)}
              aria-label="Tutup editor kosakata"
              className="inline-flex h-6 w-6 items-center justify-center rounded text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label htmlFor="edit-vocab-word" className="block text-[11px] font-medium text-slate-300">
              Nama Kosakata / Frasa
            </label>
            <input
              id="edit-vocab-word"
              type="text"
              value={editWord}
              onChange={(e) => {
                setEditWord(e.target.value);
                if (editError) setEditError(null);
              }}
              className="mt-1 w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="edit-vocab-domain"
              className="block text-[11px] font-medium text-slate-300"
            >
              Kategori
            </label>
            <select
              id="edit-vocab-domain"
              value={editDomain}
              onChange={(e) => setEditDomain(e.target.value as BisindoDomain)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              <option value="dasar">Dasar</option>
              <option value="kesehatan">Kesehatan</option>
              <option value="pendidikan">Pendidikan</option>
              <option value="publik">Fasilitas Publik</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-vocab-note"
              className="block text-[11px] font-medium text-slate-300"
            >
              Catatan Gerakan (Opsional)
            </label>
            <input
              id="edit-vocab-note"
              type="text"
              value={editMotionNote}
              onChange={(e) => setEditMotionNote(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {editError && (
            <p role="alert" className="text-[11px] font-medium text-rose-400">
              {editError}
            </p>
          )}

          <div className="flex justify-end gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setEditingTarget(null)}
              className="rounded-md border border-slate-700 bg-[#111827] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              Batal
            </button>
            <button
              type="submit"
              data-testid="save-vocab-edit-btn"
              className="rounded-md bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Simpan
            </button>
          </div>
        </form>
      )}

      {/* Domain Filter */}
      <div
        role="tablist"
        aria-label="Filter kategori kosakata"
        className="mt-3 flex flex-wrap items-center gap-1 rounded-lg bg-[#0B0E17] p-1"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = activeDomainFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onChangeDomainFilter(tab.id)}
              className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                isSelected
                  ? 'bg-cyan-500 font-semibold text-slate-950'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search */}
      {recordedWords.length > 0 && (
        <div className="relative mt-3">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <label htmlFor="bisindo-vocab-search" className="sr-only">
            Cari kosakata rekaman Anda
          </label>
          <input
            id="bisindo-vocab-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kosakata rekaman Anda..."
            className="w-full rounded-lg border border-slate-800 bg-[#0B0E17] py-2 pr-3 pl-8 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      )}

      {/* Scrollable Vocabulary List or Empty State */}
      <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1 max-h-[485px]">
        {recordedWords.length === 0 ? (
          <div
            data-testid="vocab-empty-state"
            className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#0B0E17] px-4 py-10 text-center"
          >
            <p className="text-sm font-semibold text-slate-200">Belum Ada Kosakata</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Dataset bawaan telah dihapus. Rekam gerakan Anda sendiri selama 30 frame untuk mulai
              membangun kamus pribadi.
            </p>
            <button
              type="button"
              onClick={onGoToRecorder}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rekam Kosakata (30 Frame)</span>
            </button>
          </div>
        ) : filteredWords.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#0B0E17] px-4 py-8 text-center">
            <p className="text-xs text-slate-400">
              Tidak ada kosakata yang cocok dengan filter atau pencarian.
            </p>
          </div>
        ) : (
          filteredWords.map((item) => {
            const isActive = item.word === activeWord;
            return (
              <div
                key={item.word}
                className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-2.5 transition-colors ${
                  isActive
                    ? 'border-cyan-500/70 bg-cyan-500/12'
                    : 'border-slate-800/90 bg-[#0B0E17]/70 hover:border-slate-700 hover:bg-[#0B0E17]'
                }`}
              >
                <button
                  type="button"
                  aria-label={`Uji kosakata ${item.word}`}
                  onClick={() => onSelectWord(item)}
                  className="flex min-w-0 flex-1 items-start justify-between gap-2 text-left focus-visible:outline-2 focus-visible:outline-cyan-400"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        isActive ? 'text-white' : 'text-slate-100'
                      }`}
                    >
                      {item.word}
                    </p>
                    {item.motionNote && (
                      <p className="mt-0.5 truncate text-xs text-slate-400">{item.motionNote}</p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-500">
                      {DOMAIN_LABELS[item.domain]} ·{' '}
                      <span className="font-mono tabular-nums">{item.sampleCount} frame</span> ·{' '}
                      {item.hands} tangan
                    </p>
                  </div>
                  <Volume2
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      isActive ? 'text-cyan-400' : 'text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditor(item)}
                    aria-label={`Edit kosakata ${item.word}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-[#0B0E17] text-slate-400 transition-colors hover:border-cyan-500/50 hover:text-cyan-200"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteWord(item.word)}
                    aria-label={`Hapus kosakata ${item.word}`}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-800 bg-[#0B0E17] text-slate-400 transition-colors hover:border-rose-500/50 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {recordedWords.length > 0 && (
        <button
          type="button"
          onClick={onGoToRecorder}
          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/20"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Rekam Kosakata Baru (30 Frame)</span>
        </button>
      )}
    </aside>
  );
}
