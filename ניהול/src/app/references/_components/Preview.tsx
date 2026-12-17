'use client';

import { Clapperboard, ExternalLink, ImageIcon, Play, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { embedUrl, KIND_LABEL, type InstagramKind } from '@/lib/instagram';
import { tiktokCoverSrc, tiktokId, tiktokPlayerSrc } from '@/lib/tiktok';
import type { RefItem } from '@/lib/types';
import { useInApp, watchHref } from './useInApp';

export const kindLabel = (item: Pick<RefItem, 'kind' | 'media'>) =>
  item.kind === 'file' ? (item.media?.type.startsWith('image/') ? 'תמונה' : 'סרטון') : KIND_LABEL[item.kind];

const isVideo = (item: RefItem) => !!item.media?.url && item.media.type.startsWith('video/');
const isImage = (item: RefItem) => !!item.media?.url && item.media.type.startsWith('image/');

/** Mount children only once the box is near the viewport (keeps long grids light). */
function useNearViewport<T extends HTMLElement>(margin = '400px') {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setNear(true);
        io.disconnect();
      }
    }, { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [near, margin]);
  return { ref, near };
}

/** Size of an element, tracked. */
function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, ...size };
}

const EMBED_W = 400; // Instagram's embed lays out at ≥326px; render at 400 and scale to fit
const EMBED_HEADER = 54; // profile row above the media inside the embed
const EMBED_MEDIA_H = 500; // media height inside the embed at EMBED_W (4:5)

/**
 * The real cover from Instagram's official embed, cropped to the media and scaled
 * to the box. It is display-only (pointer-events: none) so taps stay inside RIMOV.
 */
export function InstagramCover({ item, eager = false }: { item: RefItem; eager?: boolean }) {
  const { ref: nearRef, near } = useNearViewport<HTMLDivElement>();
  const { ref: sizeRef, w, h } = useSize<HTMLDivElement>();
  const [loaded, setLoaded] = useState(false);
  const show = (eager || near) && w > 0 && item.contentKey;
  // Like object-fit: cover — fill the box with the media, crop the rest (header, footer).
  const scale = Math.max(w / EMBED_W, h / EMBED_MEDIA_H);
  const dx = (w - EMBED_W * scale) / 2;
  return (
    <div
      ref={(el) => {
        nearRef.current = el;
        sizeRef.current = el;
      }}
      className={`igcover${loaded ? ' is-loaded' : ''}`}
    >
      <Placeholder item={item} />
      {show && (
        <iframe
          className="igcover__frame"
          src={embedUrl({ kind: item.kind as InstagramKind, contentKey: item.contentKey! })}
          title={`כריכה של ${kindLabel(item)}`}
          loading="lazy"
          tabIndex={-1}
          aria-hidden
          scrolling="no"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin"
          onLoad={() => setLoaded(true)}
          style={{ width: EMBED_W, height: EMBED_W * 1.9, transform: `translate(${dx}px, ${-EMBED_HEADER * scale}px) scale(${scale})` }}
        />
      )}
    </div>
  );
}

const TT_W = 360; // TikTok's player is 9:16; render it at 360×640 and crop to the box
const TT_H = 640;

/** A still frame from TikTok's official player (controls hidden), cropped to fill the box. */
export function TikTokCover({ item, eager = false }: { item: RefItem; eager?: boolean }) {
  const { ref: nearRef, near } = useNearViewport<HTMLDivElement>();
  const { ref: sizeRef, w, h } = useSize<HTMLDivElement>();
  const [loaded, setLoaded] = useState(false);
  const id = tiktokId(item.contentKey);
  const show = (eager || near) && w > 0 && id;
  const scale = Math.max(w / TT_W, h / TT_H);
  const dx = (w - TT_W * scale) / 2;
  const dy = (h - TT_H * scale) / 2;
  return (
    <div
      ref={(el) => {
        nearRef.current = el;
        sizeRef.current = el;
      }}
      className={`igcover${loaded ? ' is-loaded' : ''}`}
    >
      <Placeholder item={item} />
      {show && (
        <iframe
          className="igcover__frame"
          src={tiktokCoverSrc(id)}
          title="כריכה של סרטון טיקטוק"
          loading="lazy"
          tabIndex={-1}
          aria-hidden
          scrolling="no"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="encrypted-media"
          onLoad={() => setLoaded(true)}
          style={{ width: TT_W, height: TT_H, transform: `translate(${dx}px, ${dy}px) scale(${scale})` }}
        />
      )}
    </div>
  );
}

/** TikTok plays inside RIMOV: cover first, the real player on tap (keeps drags and long grids light). */
function TikTokStage({ item, autoStart = false }: { item: RefItem; autoStart?: boolean }) {
  const id = tiktokId(item.contentKey)!;
  const [playing, setPlaying] = useState(autoStart);
  const frame = useRef<HTMLIFrameElement>(null);

  // TikTok's player starts muted. When it reports it is ready, ask it to play with sound.
  useEffect(() => {
    if (!playing) return;
    const send = (type: string) => frame.current?.contentWindow?.postMessage({ 'x-tiktok-player': true, type }, 'https://www.tiktok.com');
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== 'https://www.tiktok.com' || e.source !== frame.current?.contentWindow) return;
      const data = typeof e.data === 'string' ? safeJson(e.data) : e.data;
      if (data?.['x-tiktok-player'] && data.type === 'onPlayerReady') {
        send('unMute');
        send('play');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [playing]);

  return (
    <div className="stage-cover stage-cover--tiktok">
      {playing ? (
        <iframe
          ref={frame}
          className="ttplayer"
          src={tiktokPlayerSrc(id)}
          title={item.title || 'סרטון טיקטוק'}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <>
          <TikTokCover item={item} eager />
          <button type="button" className="stage-cover__play" onClick={() => setPlaying(true)} aria-label="נגן את הסרטון">
            <Play size={30} strokeWidth={1.5} fill="currentColor" aria-hidden />
          </button>
        </>
      )}
      {!playing && item.url && (
        <a className="stage-cover__open" href={item.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={15} strokeWidth={1.8} aria-hidden /> פתח בטיקטוק
        </a>
      )}
    </div>
  );
}

function safeJson(s: string): Record<string, unknown> | null {
  try {
    return JSON.parse(s) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function Placeholder({ item }: { item: RefItem }) {
  const Glyph = item.kind === 'post' || isImage(item) ? ImageIcon : Clapperboard;
  return (
    <div className="frame__ph" aria-hidden>
      <Glyph className="frame__glyph" strokeWidth={1} />
    </div>
  );
}

/** Grid / list cover: own file first, then Instagram's cover, then a plain plate. */
export function Cover({ item }: { item: RefItem }) {
  const ref = useRef<HTMLVideoElement>(null);
  const video = isVideo(item);
  return (
    <div className={`frame frame--${item.kind}`}>
      {video ? (
        <video
          ref={ref}
          className="frame__media"
          src={`${item.media!.url}#t=0.1`}
          muted
          playsInline
          loop
          preload="metadata"
          onMouseEnter={() => void ref.current?.play().catch(() => {})}
          onMouseLeave={() => ref.current?.pause()}
        />
      ) : isImage(item) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="frame__media" src={item.media!.url!} alt="" loading="lazy" />
      ) : item.kind === 'tiktok' ? (
        <TikTokCover item={item} />
      ) : item.contentKey ? (
        <InstagramCover item={item} />
      ) : (
        <Placeholder item={item} />
      )}
      <span className="frame__badges">
        {(video || item.kind === 'reel' || item.kind === 'video' || item.kind === 'tiktok') && <Clapperboard size={15} strokeWidth={2} aria-label="סרטון" />}
        {item.media && <span className="frame__own">בקובץ</span>}
      </span>
    </div>
  );
}

/** Instagram-like player for an attached video: autoplay muted, tap to pause, sound toggle. */
export function VideoPlayer({ src, autoPlay = true }: { src: string; autoPlay?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(!autoPlay);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const v = ref.current;
    if (!v || !autoPlay) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    v.muted = false;
    v.play()
      .then(() => setPaused(false))
      .catch(() => {
        // Autoplay with sound refused (no tap yet): play muted; the sound button turns it on.
        v.muted = true;
        setMuted(true);
        v.play().then(() => setPaused(false)).catch(() => setPaused(true));
      });
  }, [autoPlay, src]);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void v.play().then(() => setPaused(false)).catch(() => {});
    else {
      v.pause();
      setPaused(true);
    }
  };

  return (
    <div className="player">
      <video
        ref={ref}
        className="player__video"
        src={src}
        muted={muted}
        loop
        playsInline
        preload="auto"
        onClick={toggle}
        onTimeUpdate={(e) => {
          const v = e.currentTarget;
          if (v.duration) setProgress(v.currentTime / v.duration);
        }}
      />
      {paused && (
        <button type="button" className="player__play" onClick={toggle} aria-label="נגן">
          <Play size={30} strokeWidth={1.5} fill="currentColor" aria-hidden />
        </button>
      )}
      <button type="button" className="player__mute" onClick={() => setMuted((m) => !m)} aria-label={muted ? 'הפעל קול' : 'השתק'}>
        {muted ? <VolumeX size={16} strokeWidth={2} aria-hidden /> : <Volume2 size={16} strokeWidth={2} aria-hidden />}
      </button>
      <span className="player__bar" aria-hidden><span style={{ transform: `scaleX(${progress})` }} /></span>
    </div>
  );
}

/** Large media area for the item view and the sorter. */
export function MediaStage({ item, autoStart = false }: { item: RefItem; autoStart?: boolean }) {
  if (isVideo(item)) return <VideoPlayer key={item.media!.path} src={item.media!.url!} />;
  if (isImage(item)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="stage-img" src={item.media!.url!} alt={item.title ?? ''} />;
  }
  if (item.kind === 'tiktok' && tiktokId(item.contentKey)) return <TikTokStage key={item.id} item={item} autoStart={autoStart} />;
  return <CoverStage item={item} />;
}

function CoverStage({ item }: { item: RefItem }) {
  const inApp = useInApp();
  return (
    <div className="stage-cover">
      {item.contentKey ? <InstagramCover item={item} eager /> : <Placeholder item={item} />}
      {inApp && item.url && (
        <a className="stage-cover__play" href={watchHref(item.url)} aria-label="נגן את הסרטון">
          <Play size={30} strokeWidth={1.5} fill="currentColor" aria-hidden />
        </a>
      )}
      {item.url && (
        <a className="stage-cover__open" href={item.url} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={15} strokeWidth={1.8} aria-hidden /> פתח באינסטגרם
        </a>
      )}
    </div>
  );
}
