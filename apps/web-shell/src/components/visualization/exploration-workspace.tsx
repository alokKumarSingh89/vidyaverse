'use client';

import dynamic from 'next/dynamic';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import type { ReactNode } from 'react';

import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import {
  Box,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

import type { SceneMode } from './exploration-scene';

import type {
  CameraAction,
  CameraCommand,
} from './scene-controls';

import {
  inspectionContent,
  inspectionGroups,
} from './inspection-content';

const ExplorationScene = dynamic(
  () => import('./exploration-scene'),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="vv-studio-loading"
      >
        Loading 3D workspace…
      </div>
    ),
  },
);

interface ExplorationWorkspaceProps {
  mode: SceneMode;
  locale: 'en' | 'hi';
  fallback: ReactNode;
}

type ViewMode = '2d' | '3d';

export function ExplorationWorkspace({
  mode,
  locale,
  fallback,
}: Readonly<ExplorationWorkspaceProps>) {
  const hi = locale === 'hi';
  const language = hi ? 1 : 0;

  const reducedMotion = useSafeReducedMotion();

  const container = useRef<HTMLDivElement>(null);

  const [view, setView] = useState<ViewMode>('3d');
  const [unavailable, setUnavailable] = useState(false);

  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [labels, setLabels] = useState(false);

  const [revision, setRevision] = useState(0);

  const [command, setCommand] =
    useState<CameraCommand>();

  const [selected, setSelected] = useState('');

  const [expanded, setExpanded] = useState(false);

  const actualView = unavailable ? '2d' : view;

  const objects = inspectionGroups[mode];

  const inspected =
    objects.find((name) => name === selected) ??
    objects[0];

  const information = inspectionContent[inspected];

  const animationPlaying =
    playing && reducedMotion !== true;

  const handleUnavailable = useCallback(() => {
    setUnavailable(true);
    setPlaying(false);
  }, []);

  useEffect(() => {
    function syncFullscreen() {
      setExpanded(
        document.fullscreenElement === container.current,
      );
    }

    document.addEventListener(
      'fullscreenchange',
      syncFullscreen,
    );

    return () => {
      document.removeEventListener(
        'fullscreenchange',
        syncFullscreen,
      );
    };
  }, []);

  function sendCommand(action: CameraAction) {
    setCommand((previous) => ({
      action,
      sequence: (previous?.sequence ?? 0) + 1,
    }));
  }

  function resetScene() {
    setPlaying(false);
    setSpeed(1);
    setLabels(false);
    setSelected('');
    setCommand(undefined);
    setRevision((previous) => previous + 1);
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === container.current) {
        await document.exitFullscreen();
      } else {
        await container.current?.requestFullscreen();
      }
    } catch {
      setExpanded(false);
    }
  }

  return (
    <div
      ref={container}
      className="vv-studio-workspace"
    >
      <div className="vv-studio-topbar">
        <div className="vv-studio-status">
          <span
            className={
              animationPlaying
                ? 'is-running'
                : ''
            }
            aria-hidden="true"
          />

          {actualView === '3d'
            ? hi ? 'त्रिआयामी मॉडल' : 'Interactive 3D'
            : hi ? 'द्विआयामी मॉडल' : 'Interactive 2D'}
        </div>

        <div
          className="vv-studio-view-switch"
          role="group"
          aria-label={hi ? 'दृश्य मोड' : 'View mode'}
        >
          <button
            type="button"
            aria-pressed={actualView === '2d'}
            onClick={() => {
              setView('2d');
              setPlaying(false);
            }}
          >
            2D
          </button>

          <button
            type="button"
            aria-pressed={actualView === '3d'}
            onClick={() => {
              setUnavailable(false);
              setView('3d');
              setRevision((value) => value + 1);
            }}
          >
            <Box size={13} aria-hidden="true" />
            3D
          </button>
        </div>

        <button
          type="button"
          className="vv-studio-icon-button"
          aria-label={
            expanded
              ? hi ? 'पूर्ण स्क्रीन बंद करें' : 'Exit fullscreen'
              : hi ? 'पूर्ण स्क्रीन' : 'Enter fullscreen'
          }
          onClick={() => void toggleFullscreen()}
        >
          {expanded ? (
            <Minimize size={16} aria-hidden="true" />
          ) : (
            <Maximize size={16} aria-hidden="true" />
          )}
        </button>
      </div>

      {unavailable && (
        <p
          role="status"
          className="vv-studio-notice"
        >
          {hi
            ? '3D उपलब्ध नहीं है। 2D मॉडल का उपयोग करें।'
            : '3D rendering is unavailable. Continue exploring with the 2D model.'}
        </p>
      )}

      {actualView === '3d' ? (
        <>
          <div className="vv-studio-stage">
            <ExplorationScene
              key={revision}
              mode={mode}
              playing={animationPlaying}
              speed={speed}
              labels={labels}
              command={command}
              selected={inspected}
              onInspect={setSelected}
              onUnavailable={handleUnavailable}
              label={
                hi
                  ? 'इंटरैक्टिव त्रिआयामी मॉडल'
                  : 'Interactive 3D model'
              }
            />

            <div className="vv-studio-stage-tag">
              {hi
                ? 'शैक्षिक मॉडल'
                : 'Educational model'}
            </div>
          </div>

          <div className="vv-studio-controls">
            <div className="vv-studio-control-group">
              <button
                type="button"
                className="vv-studio-play"
                disabled={reducedMotion === true}
                onClick={() =>
                  setPlaying((value) => !value)
                }
              >
                {animationPlaying ? (
                  <Pause size={15} aria-hidden="true" />
                ) : (
                  <Play size={15} aria-hidden="true" />
                )}

                {animationPlaying
                  ? hi ? 'रोकें' : 'Pause'
                  : hi ? 'चलाएँ' : 'Play'}
              </button>

              <label className="vv-studio-speed">
                <span>{hi ? 'गति' : 'Speed'}</span>

                <select
                  value={speed}
                  onChange={(event) =>
                    setSpeed(Number(event.target.value))
                  }
                >
                  <option value={0.5}>0.5×</option>
                  <option value={1}>1×</option>
                  <option value={2}>2×</option>
                  <option value={4}>4×</option>
                </select>
              </label>
            </div>

            <div
              className="vv-studio-control-group"
              role="group"
              aria-label={
                hi ? 'कैमरा नियंत्रण' : 'Camera controls'
              }
            >
              {[
                {
                  action: 'rotate-left',
                  en: 'Rotate left',
                  hi: 'बाएँ घुमाएँ',
                  Icon: ChevronLeft,
                },
                {
                  action: 'rotate-right',
                  en: 'Rotate right',
                  hi: 'दाएँ घुमाएँ',
                  Icon: ChevronRight,
                },
                {
                  action: 'zoom-out',
                  en: 'Zoom out',
                  hi: 'ज़ूम कम करें',
                  Icon: ZoomOut,
                },
                {
                  action: 'zoom-in',
                  en: 'Zoom in',
                  hi: 'ज़ूम बढ़ाएँ',
                  Icon: ZoomIn,
                },
              ].map(({ action, en, hi: hindi, Icon }) => (
                <button
                  key={action}
                  type="button"
                  className="vv-studio-icon-button"
                  aria-label={hi ? hindi : en}
                  title={hi ? hindi : en}
                  onClick={() =>
                    sendCommand(action as CameraAction)
                  }
                >
                  <Icon size={17} aria-hidden="true" />
                </button>
              ))}

              <button
                type="button"
                className="vv-studio-icon-button"
                aria-label={hi ? 'रीसेट करें' : 'Reset model'}
                onClick={resetScene}
              >
                <RotateCcw size={16} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="vv-studio-secondary-controls">
            <div
              className="vv-studio-control-group"
              role="group"
              aria-label={hi ? 'कैमरा दृश्य' : 'Camera views'}
            >
              <button
                type="button"
                onClick={() => sendCommand('top')}
              >
                {hi ? 'ऊपर से' : 'Top view'}
              </button>

              <button
                type="button"
                onClick={() => sendCommand('perspective')}
              >
                {hi ? 'परिप्रेक्ष्य' : 'Perspective'}
              </button>
            </div>

            {mode === 'space' && (
              <label className="vv-studio-label-toggle">
                <input
                  type="checkbox"
                  checked={labels}
                  onChange={(event) =>
                    setLabels(event.target.checked)
                  }
                />

                {hi ? 'वस्तुओं के नाम' : 'Object labels'}
              </label>
            )}
          </div>

          <p className="vv-studio-hint">
            {hi
              ? 'घुमाने के लिए खींचें और ज़ूम करने के लिए स्क्रॉल करें।'
              : 'Drag to orbit · Scroll or pinch to zoom'}
          </p>

          {reducedMotion === true && (
            <p className="vv-studio-hint">
              {hi
                ? 'कम गति की प्राथमिकता सक्रिय है।'
                : 'Reduced motion preference is enabled.'}
            </p>
          )}
        </>
      ) : (
        <div className="vv-studio-fallback">
          {fallback}
        </div>
      )}

      <div className="vv-studio-inspection">
        <label>
          <span>
            {hi ? 'वस्तु के बारे में जानें' : 'Inspect a concept'}
          </span>

          <select
            value={inspected}
            onChange={(event) =>
              setSelected(event.target.value)
            }
          >
            {objects.map((name) => (
              <option key={name} value={name}>
                {inspectionContent[name].title[language]}
              </option>
            ))}
          </select>
        </label>

        <div
          className="vv-studio-inspection-copy"
          aria-live="polite"
        >
          <strong>
            {information.title[language]}
          </strong>

          <p>
            {information.description[language]}
          </p>
        </div>
      </div>
    </div>
  );
}
