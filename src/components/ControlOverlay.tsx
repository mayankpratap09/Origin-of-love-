import {
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import React from 'react';
import { CameraMode } from '../scene/ShowcaseEngine';
import { FLOWER_CHAPTERS, TOTAL_SHOWCASE_DURATION } from '../scene/types';

interface ControlOverlayProps {
  currentTime: number;
  activeChapterIndex: number;
  isPlaying: boolean;
  speed: number;
  cameraMode: CameraMode;
  hudCollapsed: boolean;
  onTogglePlay: () => void;
  onSeek: (timeSec: number) => void;
  onSelectChapter: (index: number) => void;
  onChangeSpeed: (speed: number) => void;
  onToggleCameraMode: () => void;
  onCaptureFrame: () => void;
  onToggleHud: () => void;
}

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const ControlOverlay: React.FC<ControlOverlayProps> = ({
  currentTime,
  activeChapterIndex,
  isPlaying,
  speed,
  cameraMode,
  hudCollapsed,
  onTogglePlay,
  onSeek,
  onSelectChapter,
  onChangeSpeed,
  onToggleCameraMode,
  onCaptureFrame,
  onToggleHud,
}) => {
  const activeChapter = FLOWER_CHAPTERS[activeChapterIndex] ?? FLOWER_CHAPTERS[0];
  const progressPct = (currentTime / TOTAL_SHOWCASE_DURATION) * 100;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-5 sm:p-7">
      {/* Top-Left Minimal Editorial Title & Active Flower Caption */}
      <header
        className={`max-w-xl transition-opacity duration-300 ${
          hudCollapsed ? 'opacity-65' : 'opacity-100'
        }`}
      >
        <p className="text-xs tracking-widest text-white/55">
          The Garden of a Thousand Dreams
        </p>
        <div className="mt-1.5 flex items-baseline gap-3">
          <span
            className="font-mono-tabular text-xs font-medium"
            style={{ color: activeChapter.accentHex }}
          >
            0{activeChapter.index}.
          </span>
          <h1 className="font-display text-2xl font-medium tracking-wide text-white sm:text-3xl">
            {activeChapter.title}
          </h1>
        </div>
        {!hudCollapsed && (
          <p className="mt-1 text-xs leading-relaxed text-white/60 sm:text-sm">
            {activeChapter.subtitle}
          </p>
        )}
      </header>

      {/* Bottom-Center Collapsible Cinema Dock */}
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={onToggleHud}
          className="pointer-events-auto mb-2 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 bg-[#08080c]/90 px-3.5 py-1.5 text-xs font-medium text-white/75 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
          aria-expanded={!hudCollapsed}
          title="Toggle controls (H)"
        >
          {hudCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span className="whitespace-nowrap">Hide Controls</span>
            </>
          )}
        </button>

        <div
          className={`pointer-events-auto w-full max-w-[940px] rounded-xl border border-white/10 bg-[#08080c]/90 px-4 py-3.5 shadow-2xl transition-all duration-300 ${
            hudCollapsed
              ? 'pointer-events-none translate-y-6 opacity-0'
              : 'translate-y-0 opacity-100'
          }`}
          style={{ display: hudCollapsed ? 'none' : 'block' }}
        >
          {/* Row 1: Chapter Selector Buttons */}
          <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6">
            {FLOWER_CHAPTERS.map((ch, idx) => {
              const isActive = idx === activeChapterIndex;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChapter(idx)}
                  className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors focus-visible:outline-2 focus-visible:outline-white/70 ${
                    isActive
                      ? 'border-white/25 bg-white/10 text-white'
                      : 'border-white/5 bg-white/[0.02] text-white/65 hover:border-white/15 hover:bg-white/[0.06] hover:text-white'
                  }`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: ch.accentHex }}
                    aria-hidden="true"
                  />
                  <span className="truncate font-medium whitespace-nowrap">
                    0{ch.index} · {ch.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Row 2: Scrubber Timeline + Transport & Camera Controls */}
          <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
            {/* Play / Pause */}
            <button
              type="button"
              onClick={onTogglePlay}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white/70"
              aria-label={isPlaying ? 'Pause showcase' : 'Play showcase'}
              title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            {/* Restart */}
            <button
              type="button"
              onClick={() => onSeek(0)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
              aria-label="Restart sequence"
              title="Restart from opening"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {/* Timeline Scrubber */}
            <div className="flex min-w-[180px] flex-1 items-center gap-3">
              <div className="relative flex-1 py-1">
                <input
                  type="range"
                  min={0}
                  max={TOTAL_SHOWCASE_DURATION}
                  step={0.1}
                  value={currentTime}
                  onChange={(e) => onSeek(parseFloat(e.target.value))}
                  className="cinema-scrubber relative z-10 w-full"
                  aria-label="Showcase timeline"
                  style={{
                    background: `linear-gradient(to right, ${activeChapter.accentHex} ${progressPct}%, rgba(255,255,255,0.16) ${progressPct}%)`,
                    height: '4px',
                    borderRadius: '9999px',
                  }}
                />
              </div>
              <span className="font-mono-tabular shrink-0 text-xs text-white/70">
                {formatTime(currentTime)} / {formatTime(TOTAL_SHOWCASE_DURATION)}
              </span>
            </div>

            {/* Speed Selector */}
            <div className="flex items-center rounded-lg border border-white/10 bg-white/[0.03] p-0.5">
              {[0.5, 1, 1.5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onChangeSpeed(s)}
                  className={`rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    speed === s
                      ? 'bg-white/15 text-white'
                      : 'text-white/60 hover:text-white'
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>

            {/* Camera Orbit Mode */}
            <button
              type="button"
              onClick={onToggleCameraMode}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-white/70 ${
                cameraMode === 'cinema'
                  ? 'border-white/25 bg-white/12 text-white'
                  : 'border-white/10 bg-white/[0.04] text-white/70 hover:text-white'
              }`}
              title="Toggle automated macro orbit or drag anywhere to inspect freely"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>{cameraMode === 'cinema' ? 'Cinema Orbit' : 'Free Orbit'}</span>
            </button>

            {/* Capture 4K Frame */}
            <button
              type="button"
              onClick={onCaptureFrame}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white/90 whitespace-nowrap transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white/70"
              title="Export 3840x2160 16:9 PNG snapshot"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Save 4K Still</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
