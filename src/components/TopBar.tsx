import { Camera, CameraOff } from 'lucide-react';

export type WorkspaceTab = 'hud' | 'dataset' | 'evaluation';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  cameraActive: boolean;
  cameraLoading: boolean;
  onToggleCamera: () => void;
}

const NAV_ITEMS: ReadonlyArray<{ id: WorkspaceTab; label: string }> = [
  { id: 'hud', label: 'Layar HUD' },
  { id: 'dataset', label: 'Dataset & Latih' },
  { id: 'evaluation', label: 'Evaluasi ADDIE' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  cameraActive,
  cameraLoading,
  onToggleCamera,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0B0E17]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-3 px-3 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('hud')}
          className="text-sm font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0 sm:text-base focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400"
        >
          SIGNLENS
        </button>

        {/* Zone 2: Concise single-line text nav links */}
        <nav aria-label="Navigasi utama" className="flex items-center gap-3.5 sm:gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const shortLabel =
              item.id === 'hud' ? 'HUD' : item.id === 'dataset' ? 'Dataset' : 'Evaluasi';
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`relative py-4 text-xs font-medium whitespace-nowrap shrink-0 transition-colors sm:text-sm focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  isActive
                    ? 'text-cyan-400 after:absolute after:inset-x-0 after:bottom-0 after:h-[2px] after:bg-cyan-400'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <span className="sm:hidden">{shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onToggleCamera}
            disabled={cameraLoading}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors sm:gap-2 sm:px-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${
              cameraActive
                ? 'border border-rose-500/50 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
            } disabled:opacity-60`}
          >
            {cameraActive ? (
              <>
                <CameraOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Stop</span>
                <span className="hidden sm:inline">Matikan Kamera</span>
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">{cameraLoading ? '...' : 'Kamera'}</span>
                <span className="hidden sm:inline">
                  {cameraLoading ? 'Menyiapkan...' : 'Aktifkan Kamera'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
