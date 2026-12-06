import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlOverlay } from './components/ControlOverlay';
import { CameraMode, ShowcaseEngine } from './scene/ShowcaseEngine';
import { FLOWER_CHAPTERS } from './scene/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ShowcaseEngine | null>(null);

  const [currentTime, setCurrentTime] = useState<number>(1.6);
  const [activeChapterIndex, setActiveChapterIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [cameraMode, setCameraMode] = useState<CameraMode>('cinema');
  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);
  const [contextLost, setContextLost] = useState<boolean>(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new ShowcaseEngine(container, {
      onTimelineUpdate: (timeSec, chapterIndex) => {
        setCurrentTime(timeSec);
        setActiveChapterIndex(chapterIndex);
      },
      onCameraModeChange: (mode) => {
        setCameraMode(mode);
      },
      onContextLostChange: (lost) => {
        setContextLost(lost);
      },
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      engineRef.current?.setPlaying(next);
      return next;
    });
  }, []);

  const handleSeek = useCallback((timeSec: number) => {
    engineRef.current?.seekToTime(timeSec);
    setCurrentTime(timeSec);
  }, []);

  const handleSelectChapter = useCallback((index: number) => {
    engineRef.current?.jumpToChapter(index);
    const ch = FLOWER_CHAPTERS[index];
    if (ch) {
      setActiveChapterIndex(index);
      setCurrentTime(ch.startTime + (index === 0 ? 1.5 : 0.85));
    }
  }, []);

  const handleChangeSpeed = useCallback((newSpeed: number) => {
    setSpeed(newSpeed);
    engineRef.current?.setSpeed(newSpeed);
  }, []);

  const handleToggleCameraMode = useCallback(() => {
    setCameraMode((prev) => {
      const next: CameraMode = prev === 'cinema' ? 'free' : 'cinema';
      engineRef.current?.setCameraMode(next);
      return next;
    });
  }, []);

  const handleCaptureFrame = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const dataUrl = engine.captureHighResFrame();
    const ch = FLOWER_CHAPTERS[activeChapterIndex] ?? FLOWER_CHAPTERS[0];
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${ch.id}-4k.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [activeChapterIndex]);

  const handleToggleHud = useCallback(() => {
    setHudCollapsed((prev) => !prev);
  }, []);

  // Keyboard shortcuts: Space (Play/Pause), H (Hide/Show Controls), 1-6 (Select Flower)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        handleToggleHud();
      } else if (e.key >= '1' && e.key <= '6') {
        handleSelectChapter(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleToggleHud, handleSelectChapter]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-black">
      {/* Isolated WebGL canvas mount container */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="3D Neon Flower Showcase Canvas"
      />

      {contextLost && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-black/90 text-sm text-white/80">
          Restoring 3D graphics context...
        </div>
      )}

      <ControlOverlay
        currentTime={currentTime}
        activeChapterIndex={activeChapterIndex}
        isPlaying={isPlaying}
        speed={speed}
        cameraMode={cameraMode}
        hudCollapsed={hudCollapsed}
        onTogglePlay={handleTogglePlay}
        onSeek={handleSeek}
        onSelectChapter={handleSelectChapter}
        onChangeSpeed={handleChangeSpeed}
        onToggleCameraMode={handleToggleCameraMode}
        onCaptureFrame={handleCaptureFrame}
        onToggleHud={handleToggleHud}
      />
    </main>
  );
}
