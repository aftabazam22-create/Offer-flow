export type ParsedVideoSource =
  | { type: 'video'; src: string; originalUrl: string; provider: string }
  | { type: 'iframe'; src: string; originalUrl: string; provider: string }
  | { type: 'external'; src: string; originalUrl: string; provider: string };

function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:video/') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }
  // Auto-prepend https:// if user pasted a domain URL without scheme (e.g. youtube.com/..., youtu.be/...)
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/|$)/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

export function parseVideoSource(rawUrl?: string): ParsedVideoSource | null {
  const url = normalizeExternalUrl(rawUrl || '');
  if (!url) return null;

  if (url.startsWith('data:video/') || url.startsWith('blob:')) {
    return { type: 'video', src: url, originalUrl: url, provider: 'Uploaded Video' };
  }

  // Dropbox share link -> direct video stream
  if (/(?:www\.)?dropbox\.com\//i.test(url)) {
    const direct = url
      .replace(/[?&]dl=0/gi, '?raw=1')
      .replace(/[?&]dl=1/gi, '?raw=1');
    const finalSrc = direct.includes('raw=1')
      ? direct
      : `${direct}${direct.includes('?') ? '&' : '?'}raw=1`;
    return { type: 'video', src: finalSrc, originalUrl: url, provider: 'Dropbox Video' };
  }

  // Direct video file extensions (strip query/hash before checking extension)
  const cleanPath = url.toLowerCase().split('#')[0].split('?')[0];
  if (
    cleanPath.endsWith('.mp4') ||
    cleanPath.endsWith('.webm') ||
    cleanPath.endsWith('.mov') ||
    cleanPath.endsWith('.m4v') ||
    cleanPath.endsWith('.ogg') ||
    cleanPath.endsWith('.ogv') ||
    cleanPath.endsWith('.3gp')
  ) {
    return { type: 'video', src: url, originalUrl: url, provider: 'Direct Video' };
  }

  // YouTube (watch, youtu.be, shorts, embed, live, m.youtube.com, youtube-nocookie)
  const ytMatch = url.match(
    /(?:(?:m\.|www\.)?(?:youtube\.com|youtube-nocookie\.com)\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,20})/
  );
  if (ytMatch && ytMatch[1]) {
    return {
      type: 'iframe',
      src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&playsinline=1&modestbranding=1`,
      originalUrl: url,
      provider: 'YouTube',
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/(?:player\.)?vimeo\.com\/(?:video\/|channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      type: 'iframe',
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}?title=0&byline=0&portrait=0`,
      originalUrl: url,
      provider: 'Vimeo',
    };
  }

  // Google Drive (/file/d/<id>, open?id=<id>, uc?id=<id>)
  const driveFileMatch =
    url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/drive\.google\.com\/(?:open|uc)\?(?:.*&)?id=([a-zA-Z0-9_-]+)/);
  if (driveFileMatch && driveFileMatch[1]) {
    return {
      type: 'iframe',
      src: `https://drive.google.com/file/d/${driveFileMatch[1]}/preview`,
      originalUrl: url,
      provider: 'Google Drive',
    };
  }

  // Facebook Reels / Watch / Videos
  if (/(?:www\.|m\.|web\.)?(?:facebook\.com|fb\.watch)\//i.test(url)) {
    return {
      type: 'iframe',
      src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(
        url
      )}&show_text=false&t=0`,
      originalUrl: url,
      provider: 'Facebook',
    };
  }

  // TikTok Videos
  const tiktokMatch = url.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/);
  if (tiktokMatch && tiktokMatch[1]) {
    return {
      type: 'iframe',
      src: `https://www.tiktok.com/embed/v2/${tiktokMatch[1]}`,
      originalUrl: url,
      provider: 'TikTok',
    };
  }

  // Instagram Reels / Posts
  const igMatch = url.match(/instagram\.com\/(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/);
  if (igMatch && igMatch[2]) {
    const kind = igMatch[1] === 'p' ? 'p' : 'reel';
    return {
      type: 'iframe',
      src: `https://www.instagram.com/${kind}/${igMatch[2]}/embed`,
      originalUrl: url,
      provider: 'Instagram',
    };
  }

  // Cloudinary or direct CDN video streams without .mp4 suffix
  if (/cloudinary\.com\/.*\/video\/upload\//i.test(url)) {
    return { type: 'video', src: url, originalUrl: url, provider: 'Cloud Video' };
  }

  if (url.startsWith('http://') || url.startsWith('https://')) {
    return { type: 'external', src: url, originalUrl: url, provider: 'External Link' };
  }

  return null;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Failed to encode video data.'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Failed to read video data.'));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

async function compressVideoBlob(
  file: File,
  maxEncodedLength: number,
  onProgress?: (percent: number, stage: string) => void
): Promise<string> {
  const mimeType = pickSupportedRecorderMime();
  if (!mimeType) {
    throw new Error(
      'আপনার ব্রাউজারে বড় ভিডিও অটো-কম্প্রেস সাপোর্ট নেই। অনুগ্রহ করে ছোট ক্লিপ দিন অথবা YouTube / Google Drive / Facebook লিংক পেস্ট করুন।'
    );
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  // Keep video unmuted so AudioContext can capture audio track; since source isn't routed to audioCtx.destination, it stays silent during compression
  video.muted = false;
  video.volume = 1;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  let audioCtx: AudioContext | null = null;

  try {
    onProgress?.(10, 'Loading video...');

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new Error('Video loading timed out. Please try a shorter clip or paste a link.'));
      }, 12000);

      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(
          new Error(
            'এই ভিডিও ফরম্যাটটি ব্রাউজারে রিড করা যাচ্ছে না (যেমন HEVC/MOV)। MP4 ব্যবহার করুন অথবা YouTube / Drive লিংক দিন।'
          )
        );
      };
    });

    const rawDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 10;
    // Cap recorded clip length to max 14 seconds so it stays crisp and fits within Firestore's document budget
    const targetDuration = Math.min(rawDuration, 14);
    const maxBinaryBytes = Math.floor((maxEncodedLength * 3) / 4) - 2048;
    // Target ~85% of budget to ensure safe base64 encoding headroom
    const safeBinaryBudget = Math.floor(maxBinaryBytes * 0.85);
    const audioBitsPerSecond = 32000;
    const videoBitsPerSecond = Math.max(
      120000,
      Math.min(440000, Math.floor((safeBinaryBudget * 8) / Math.max(targetDuration, 2)) - audioBitsPerSecond)
    );

    const srcWidth = video.videoWidth || 480;
    const srcHeight = video.videoHeight || 480;
    const maxDim = 420;
    const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
    const outWidth = Math.max(160, Math.round((srcWidth * scale) / 2) * 2);
    const outHeight = Math.max(160, Math.round((srcHeight * scale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize video processor.');
    }

    if (typeof canvas.captureStream !== 'function') {
      throw new Error(
        'এই ডিভাইসে ব্রাউজার ভিডিও কম্প্রেশন সাপোর্ট করছে না। অনুগ্রহ করে YouTube / Google Drive লিংক ব্যবহার করুন।'
      );
    }

    const stream = canvas.captureStream(18);

    // Capture audio track from video without playing loudly through speakers
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => {});
        }
        const sourceNode = audioCtx.createMediaElementSource(video);
        const destNode = audioCtx.createMediaStreamDestination();
        sourceNode.connect(destNode);
        destNode.stream.getAudioTracks().forEach((track) => {
          stream.addTrack(track);
        });
      }
    } catch {
      // Fallback gracefully if audio capture isn't permitted
      video.muted = true;
    }

    const hasAudioTrack = stream.getAudioTracks().length > 0;
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond,
      ...(hasAudioTrack ? { audioBitsPerSecond } : {}),
    });

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      let stopped = false;
      let rafId = 0;

      const finishRecording = () => {
        if (stopped) return;
        stopped = true;
        if (rafId) cancelAnimationFrame(rafId);
        try {
          video.pause();
        } catch {
          // ignore
        }
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      };

      recorder.onerror = () => {
        if (rafId) cancelAnimationFrame(rafId);
        reject(new Error('Failed to compress video file.'));
      };

      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType.split(';')[0] || 'video/webm' }));
      };

      const drawFrame = () => {
        if (stopped) return;
        if (video.readyState >= 2) {
          ctx.drawImage(video, 0, 0, outWidth, outHeight);
        }
        const pct = Math.min(92, Math.round(15 + (video.currentTime / targetDuration) * 77));
        onProgress?.(pct, 'Compressing video...');

        if (video.ended || video.currentTime >= targetDuration) {
          finishRecording();
          return;
        }
        rafId = requestAnimationFrame(drawFrame);
      };

      video.onended = finishRecording;
      const safetyTimer = window.setTimeout(
        finishRecording,
        Math.ceil(targetDuration * 1000) + 2500
      );

      recorder.start(250);
      video.currentTime = 0;
      video
        .play()
        .then(() => {
          rafId = requestAnimationFrame(drawFrame);
        })
        .catch(() => {
          // Retry muted if browser autoplay policy rejected unmuted play after async await
          video.muted = true;
          video
            .play()
            .then(() => {
              rafId = requestAnimationFrame(drawFrame);
            })
            .catch((playErr) => {
              window.clearTimeout(safetyTimer);
              reject(
                new Error(
                  playErr?.message ||
                    'Could not play selected video for compression. Please paste a video link instead.'
                )
              );
            });
        });
    });

    onProgress?.(96, 'Finalizing...');
    const dataUrl = await readBlobAsDataUrl(recordedBlob);
    if (dataUrl.length > maxEncodedLength) {
      throw new Error(
        `Compressed clip (${Math.round(
          recordedBlob.size / 1024
        )} KB) is still slightly too large. Please trim the video under 10 seconds or paste a YouTube / Google Drive link.`
      );
    }

    onProgress?.(100, 'Ready!');
    return dataUrl;
  } finally {
    video.src = '';
    URL.revokeObjectURL(objectUrl);
    if (audioCtx && audioCtx.state !== 'closed') {
      await audioCtx.close().catch(() => {});
    }
  }
}

export async function prepareVideoFile(
  file: File,
  onProgress?: (percent: number, stage: string) => void
): Promise<{ dataUrl: string; wasCompressed: boolean; sizeKB: number }> {
  const isVideoMime =
    file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogg|ogv|3gp)$/i.test(file.name);
  if (!isVideoMime) {
    throw new Error('অনুগ্রহ করে একটি সঠিক ভিডিও ফাইল (MP4, WebM, MOV) সিলেক্ট করুন।');
  }

  // Max ~50 MB raw input guard to keep mobile browser memory safe
  if (file.size > 50 * 1024 * 1024) {
    throw new Error(
      'ভিডিও ফাইলটি ৫০ MB-এর বেশি বড়। অনুগ্রহ করে YouTube / Google Drive / Facebook লিংক পেস্ট করুন অথবা ১৫ সেকেন্ডের ছোট ভিডিও দিন।'
    );
  }

  const MAX_ENCODED_CHARS = 780000; // Leaves safe room in Firestore 1MB doc alongside multiple product photos

  if (file.size <= 520000) {
    onProgress?.(60, 'Reading clip...');
    const dataUrl = await readBlobAsDataUrl(file);
    if (dataUrl.length <= MAX_ENCODED_CHARS) {
      onProgress?.(100, 'Ready!');
      return {
        dataUrl,
        wasCompressed: false,
        sizeKB: Math.round(file.size / 1024),
      };
    }
  }

  // Larger video -> automatically compress in browser
  const compressedDataUrl = await compressVideoBlob(file, MAX_ENCODED_CHARS, onProgress);
  const approxKB = Math.round((compressedDataUrl.length * 0.75) / 1024);
  return {
    dataUrl: compressedDataUrl,
    wasCompressed: true,
    sizeKB: approxKB,
  };
}

export function readSmallVideoFile(file: File, _maxBytes = 600000): Promise<string> {
  return prepareVideoFile(file).then((res) => res.dataUrl);
}
