'use client';

import {
  Component,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import type {
  ReactNode,
} from 'react';

import dynamic from 'next/dynamic';

import {
  Atom,
  Box,
  Cog,
  Glasses,
  Globe2,
  Layers3,
  Monitor,
  Orbit,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

import { motion, useInView } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import {
  getImmersiveStation,
  immersiveStations,
} from '@/lib/public/immersive/stations';

import type {
  ImmersiveLocale,
  StationId,
} from '@/lib/public/immersive/stations';

import {
  ImmersiveFallback,
} from './immersive-fallback';

const ImmersiveScene = dynamic(
  () => import('./immersive-scene'),
  {
    ssr: false,
    loading: () => null,
  },
);

const stationIcons = {
  overview: Layers3,
  space: Orbit,
  science: Atom,
  engineering: Cog,
};

type BoundaryProps = {
  children: ReactNode;
  fallback: ReactNode;
  onError: () => void;
};

class ImmersiveErrorBoundary extends Component<
  BoundaryProps,
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed
      ? this.props.fallback
      : this.props.children;
  }
}

function supportsWebGL(): boolean {
  try {
    const canvas =
      document.createElement('canvas');

    const context =
      canvas.getContext('webgl2');

    if (!context) return false;

    context.getExtension(
      'WEBGL_lose_context',
    )?.loseContext();

    return true;
  } catch {
    return false;
  }
}

export function ImmersivePreview({
  locale,
}: Readonly<{
  locale: ImmersiveLocale;
}>) {
  const hi = locale === 'hi';

  const stageRef =
    useRef<HTMLDivElement>(null);

  const visible = useInView(
    stageRef,
    { amount: 0.1 },
  );

  const reducedMotion =
    useSafeReducedMotion() !== false;

  const [station, setStation] =
    useState<StationId>('overview');

  const [requestedPlaying, setRequestedPlaying] =
    useState<boolean | null>(null);

  const [documentVisible, setDocumentVisible] =
    useState(true);

  const [mode, setMode] =
    useState<'preview' | 'webgl' | 'fallback'>(
      'preview',
    );

  const [revision, setRevision] =
    useState(0);

  const playing =
    requestedPlaying ?? !reducedMotion;

  const active =
    visible && documentVisible;

  const configuration =
    getImmersiveStation(station);

  const handleUnavailable = useCallback(
    () => setMode('fallback'),
    [],
  );

  useEffect(() => {
    function syncVisibility() {
      setDocumentVisible(
        document.visibilityState !== 'hidden',
      );
    }

    syncVisibility();

    document.addEventListener(
      'visibilitychange',
      syncVisibility,
    );

    return () => {
      document.removeEventListener(
        'visibilitychange',
        syncVisibility,
      );
    };
  }, []);

  function launchEnvironment() {
    setRevision((value) => value + 1);

    setMode(
      supportsWebGL()
        ? 'webgl'
        : 'fallback',
    );
  }

  function resetView() {
    setStation('overview');

    setRevision(
      (value) => value + 1,
    );
  }

  const fallback = (
    <ImmersiveFallback
      station={station}
      locale={locale}
      playing={playing && active}
    />
  );

  return (
    <section
      id="immersive-learning"
      className="vv-marketing-container vv-marketing-section vv-immersive-section"
      aria-labelledby="vv-immersive-heading"
    >
      <div className="vv-immersive-heading">
        <p className="vv-immersive-eyebrow">
          <Glasses
            size={16}
            aria-hidden="true"
          />

          {hi
            ? 'शिक्षा का भविष्य'
            : 'The next dimension of learning'}
        </p>

        <h2 id="vv-immersive-heading">
          {hi
            ? 'सीखने की दुनिया के भीतर जाएँ।'
            : 'Step inside a world of learning.'}
        </h2>

        <p>
          {hi
            ? 'आभासी प्रयोगशालाओं और इंटरैक्टिव शिक्षण वातावरण का ब्राउज़र में अनुभव करें।'
            : 'Explore virtual laboratories and interactive educational environments directly in your browser.'}
        </p>
      </div>

      <div className="vv-immersive-shell">
        <header className="vv-immersive-topbar">
          <div className="vv-immersive-brand">
            <span className="vv-immersive-brand-icon">
              <Box
                size={22}
                aria-hidden="true"
              />
            </span>

            <div>
              <strong>
                {hi
                  ? 'विड्यावर्स खोज केंद्र'
                  : 'VidyaVerse Discovery Centre'}
              </strong>

              <small>
                {hi
                  ? 'आभासी शिक्षण वातावरण'
                  : 'Virtual learning environment'}
              </small>
            </div>
          </div>

          <span className="vv-immersive-mode">
            <span aria-hidden="true" />

            {mode === 'webgl'
              ? hi
                ? '3D वातावरण'
                : '3D environment'
              : hi
                ? '2D पूर्वावलोकन'
                : '2D preview'}
          </span>
        </header>

        <div className="vv-immersive-layout">
          <aside className="vv-immersive-sidebar">
            <h3>
              {hi
                ? 'शिक्षण केंद्र'
                : 'Learning stations'}
            </h3>

            <div
              className="vv-immersive-stations"
              role="group"
              aria-label={
                hi
                  ? 'शिक्षण केंद्र चुनें'
                  : 'Select learning station'
              }
            >
              {immersiveStations.map(
                (item) => {
                  const Icon =
                    stationIcons[item.id];

                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={
                        station === item.id
                      }
                      onClick={() =>
                        setStation(item.id)
                      }
                    >
                      <Icon
                        size={19}
                        aria-hidden="true"
                      />

                      <span>
                        {item.title[locale]}
                      </span>
                    </button>
                  );
                },
              )}
            </div>

            <motion.div
              key={station}
              className="vv-immersive-insight"
              initial={{
                opacity: reducedMotion ? 1 : 0,
                y: reducedMotion ? 0 : 5,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                duration: reducedMotion ? 0 : 0.25,
              }}
              aria-live="polite"
            >
              <small>
                {hi
                  ? 'वर्तमान केंद्र'
                  : 'Current station'}
              </small>

              <h4>
                {configuration.title[locale]}
              </h4>

              <p>
                {configuration.description[locale]}
              </p>
            </motion.div>

            <div className="vv-immersive-browser-note">
              <Monitor
                size={17}
                aria-hidden="true"
              />

              <span>
                {hi
                  ? 'हेडसेट की आवश्यकता नहीं'
                  : 'No headset required'}
              </span>
            </div>
          </aside>

          <div className="vv-immersive-workspace">
            <div
              ref={stageRef}
              className="vv-immersive-stage"
            >
              {mode === 'webgl' ? (
                <ImmersiveErrorBoundary
                  fallback={fallback}
                  onError={handleUnavailable}
                >
                  <ImmersiveScene
                    station={station}
                    playing={playing}
                    visible={active}
                    reducedMotion={reducedMotion}
                    revision={revision}
                    onSelect={setStation}
                    onUnavailable={
                      handleUnavailable
                    }
                  />
                </ImmersiveErrorBoundary>
              ) : fallback}

              <div
                className="vv-immersive-stage-label"
                aria-hidden="true"
              >
                {configuration.title[locale]}
              </div>

              {mode === 'preview' && (
                <div className="vv-immersive-launch">
                  <button
                    type="button"
                    onClick={launchEnvironment}
                  >
                    <Box
                      size={19}
                      aria-hidden="true"
                    />

                    {hi
                      ? '3D वातावरण शुरू करें'
                      : 'Launch virtual environment'}
                  </button>
                </div>
              )}
            </div>

            <div className="vv-immersive-controls">
              <button
                type="button"
                aria-pressed={!playing}
                onClick={() =>
                  setRequestedPlaying(!playing)
                }
              >
                {playing ? (
                  <Pause
                    size={16}
                    aria-hidden="true"
                  />
                ) : (
                  <Play
                    size={16}
                    aria-hidden="true"
                  />
                )}

                {playing
                  ? hi ? 'रोकें' : 'Pause'
                  : hi ? 'चलाएँ' : 'Play'}
              </button>

              <button
                type="button"
                onClick={resetView}
              >
                <RotateCcw
                  size={16}
                  aria-hidden="true"
                />

                {hi
                  ? 'दृश्य रीसेट करें'
                  : 'Reset view'}
              </button>

              {mode === 'webgl' ? (
                <button
                  type="button"
                  onClick={() =>
                    setMode('preview')
                  }
                >
                  <Monitor
                    size={16}
                    aria-hidden="true"
                  />

                  {hi
                    ? '2D दृश्य'
                    : 'Switch to 2D'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={launchEnvironment}
                >
                  <Box
                    size={16}
                    aria-hidden="true"
                  />

                  {hi
                    ? '3D दृश्य'
                    : 'Switch to 3D'}
                </button>
              )}
            </div>

            <p className="vv-immersive-hint">
              {mode === 'webgl'
                ? hi
                  ? 'घुमाने के लिए ड्रैग करें। ज़ूम के लिए स्क्रॉल या पिंच करें। केंद्र चुनने के लिए क्लिक करें।'
                  : 'Drag to orbit. Scroll or pinch to zoom. Click a learning station to inspect it.'
                : mode === 'fallback'
                  ? hi
                    ? '3D उपलब्ध नहीं है। शिक्षण केंद्रों का 2D पूर्वावलोकन जारी रखें।'
                    : '3D rendering is unavailable. Continue exploring the learning stations in 2D.'
                  : hi
                    ? 'शिक्षण केंद्र चुनें या 3D वातावरण शुरू करें।'
                    : 'Choose a learning station or launch the 3D environment.'}
            </p>
          </div>
        </div>

        <footer className="vv-immersive-footer">
          {hi
            ? 'शैक्षिक प्रदर्शन · मॉडल और दूरियाँ वास्तविक पैमाने पर नहीं हैं।'
            : 'Educational demonstration · Models and distances are illustrative and not to scale.'}
        </footer>
      </div>

      <div className="vv-immersive-capabilities">
        {[
          {
            icon: Monitor,
            title: hi
              ? 'ब्राउज़र आधारित 3D'
              : 'Browser-based 3D',
            description: hi
              ? 'इस पृष्ठ पर इंटरैक्टिव डेमो।'
              : 'Interactive demonstration on this page.',
            future: false,
          },
          {
            icon: Glasses,
            title: hi
              ? 'आभासी वास्तविकता'
              : 'Virtual reality',
            description: hi
              ? 'भविष्य में हेडसेट आधारित प्रयोगशालाएँ।'
              : 'Planned headset-based virtual laboratories.',
            future: true,
          },
          {
            icon: Globe2,
            title: hi
              ? 'मिश्रित वास्तविकता'
              : 'Mixed reality and XR',
            description: hi
              ? 'भविष्य में वास्तविक और डिजिटल वातावरण का संयोजन।'
              : 'Planned experiences combining physical and digital environments.',
            future: true,
          },
        ].map((item) => (
          <article key={item.title}>
            <span className="vv-immersive-capability-icon">
              <item.icon
                size={24}
                aria-hidden="true"
              />
            </span>

            <div>
              <small>
                {item.future
                  ? hi
                    ? 'भविष्य की सुविधा'
                    : 'Future capability'
                  : hi
                    ? 'इंटरैक्टिव डेमो'
                    : 'Interactive demo'}
              </small>

              <h3>{item.title}</h3>

              <p>{item.description}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
