import React, { useState, useEffect, useRef } from 'react';
import { Loader2, AlertCircle, ExternalLink, Play, Volume2, VolumeX } from 'lucide-react';
import { ParsedVideoSource } from '../utils/videoUtils.js';

interface VideoPlayerProps {
  source: ParsedVideoSource;
  title?: string;
  poster?: string;
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  controls?: boolean;
  objectFit?: 'contain' | 'cover';
  className?: string;
  compact?: boolean;
  hideSoundToggle?: boolean;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  source,
  title = 'Product Video',
  poster,
  autoPlay = false,
  muted = false,
  loop = false,
  controls = true,
  objectFit = 'contain',
  className = '',
  compact = false,
  hideSoundToggle = false,
}) => {
  const [isLoading, setIsLoading] = useState(source.type !== 'external');
  const [hasError, setHasError] = useState(false);
  const [isMuted, setIsMuted] = useState(muted);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setIsMuted(muted);
  }, [muted]);

  useEffect(() => {
    setHasError(false);
    setIsLoading(source.type !== 'external');

    if (source.type === 'external') return;
    // Safety guard so a slow mobile embed/stream never keeps a spinner stuck forever
    const fallbackTimer = window.setTimeout(() => {
      setIsLoading(false);
    }, 6500);
    return () => window.clearTimeout(fallbackTimer);
  }, [source.src, source.type]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || source.type !== 'video') return;
    el.muted = isMuted;
    el.volume = 1;
  }, [isMuted, source.type, source.src]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el || source.type !== 'video' || !autoPlay) return;

    el.muted = isMuted;
    el.volume = 1;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Browser blocked unmuted autoplay -> play muted and let user tap Unmute
        el.muted = true;
        setIsMuted(true);
        el.play().catch(() => {});
      });
    }
  }, [autoPlay, source.src, source.type]);

  const handleToggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      videoRef.current.volume = 1;
      if (!nextMuted && videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  if (source.type === 'external' || hasError) {
    return (
      <div
        className={`relative w-full h-full bg-slate-950 text-white flex flex-col items-center justify-center p-4 text-center gap-2.5 ${className}`}
      >
        {poster && (
          <img
            src={poster}
            alt={title}
            className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
          />
        )}
        <div className="relative z-10 flex flex-col items-center gap-2 max-w-xs">
          {hasError ? (
            <>
              <AlertCircle className="w-6 h-6 text-amber-400" />
              <p className="text-[11px] font-semibold text-slate-200 leading-snug">
                ভিডিওটি সরাসরি এই ব্রাউজারে লোড হয়নি। নিচের বাটনে ট্যাপ করে দেখুন:
              </p>
            </>
          ) : (
            <div className="w-11 h-11 rounded-full bg-rose-600/90 text-white flex items-center justify-center shadow-lg">
              <Play className="w-5 h-5 fill-white ml-0.5" />
            </div>
          )}

          {source.originalUrl.startsWith('http') ? (
            <a
              href={source.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Watch on {source.provider}</span>
            </a>
          ) : (
            <span className="text-[11px] text-amber-300 font-medium">
              Unsupported video codec in this browser (try MP4 or YouTube link).
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full bg-black overflow-hidden ${className}`}>
      {isLoading && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/85 text-white gap-2 pointer-events-none">
          <Loader2 className="w-6 h-6 text-rose-500 animate-spin" />
          {!compact && (
            <span className="text-[11px] font-semibold text-slate-300">
              Loading video...
            </span>
          )}
        </div>
      )}

      {source.type === 'video' ? (
        <>
          <video
            ref={videoRef}
            key={source.src}
            src={source.src}
            poster={poster || undefined}
            controls={controls}
            autoPlay={autoPlay}
            muted={isMuted}
            loop={loop}
            playsInline
            preload="metadata"
            onLoadedData={() => setIsLoading(false)}
            onCanPlay={() => setIsLoading(false)}
            onVolumeChange={(e) => {
              const target = e.currentTarget;
              setIsMuted(target.muted || target.volume === 0);
            }}
            onError={() => {
              setIsLoading(false);
              setHasError(true);
            }}
            className={`w-full h-full ${objectFit === 'cover' ? 'object-cover' : 'object-contain'}`}
          />

          {!hideSoundToggle && (
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              className={`absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-bold backdrop-blur-sm border transition-colors ${
                isMuted
                  ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400 shadow-lg'
                  : 'bg-black/65 hover:bg-black/85 text-white border-white/20'
              }`}
            >
              {isMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5" />
                  {!compact && <span>Tap for Sound</span>}
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" />
                  {!compact && <span>Sound On</span>}
                </>
              )}
            </button>
          )}
        </>
      ) : (
        <>
          <iframe
            key={source.src}
            src={source.src}
            title={title}
            referrerPolicy="strict-origin-when-cross-origin"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            onLoad={() => setIsLoading(false)}
            onError={() => {
              setIsLoading(false);
              setHasError(true);
            }}
            className="w-full h-full border-0"
          />
          {!compact && source.originalUrl.startsWith('http') && (
            <a
              href={source.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`Open on ${source.provider}`}
              className="absolute bottom-2 right-2 z-20 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-black/75 hover:bg-rose-600 text-white text-[10px] font-bold border border-white/15 backdrop-blur-xs transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              <span>{source.provider}</span>
            </a>
          )}
        </>
      )}
    </div>
  );
};
