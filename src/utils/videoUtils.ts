export type ParsedVideoSource =
  | { type: 'video'; src: string }
  | { type: 'iframe'; src: string }
  | { type: 'external'; src: string };

export function parseVideoSource(rawUrl?: string): ParsedVideoSource | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;

  if (url.startsWith('data:video/')) {
    return { type: 'video', src: url };
  }

  const lower = url.toLowerCase().split('?')[0];
  if (
    lower.endsWith('.mp4') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.m4v') ||
    lower.endsWith('.ogg')
  ) {
    return { type: 'video', src: url };
  }

  // YouTube (watch, youtu.be, shorts, embed)
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,20})/
  );
  if (ytMatch && ytMatch[1]) {
    return {
      type: 'iframe',
      src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&playsinline=1`,
    };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch && vimeoMatch[1]) {
    return {
      type: 'iframe',
      src: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
    };
  }

  // Google Drive preview
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch && driveMatch[1]) {
    return {
      type: 'iframe',
      src: `https://drive.google.com/file/d/${driveMatch[1]}/preview`,
    };
  }

  if (url.startsWith('http://') || url.startsWith('https://')) {
    return { type: 'external', src: url };
  }

  return null;
}

export function readSmallVideoFile(file: File, maxBytes = 600000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('video/')) {
      reject(new Error('Please select a valid video file (MP4, WebM, MOV).'));
      return;
    }
    if (file.size > maxBytes) {
      reject(
        new Error(
          `Video file is ${Math.round(file.size / 1024)} KB. Direct upload supports clips up to ${Math.round(
            maxBytes / 1024
          )} KB. For longer videos, paste a YouTube / Google Drive / MP4 link.`
        )
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result || result.length > 840000) {
        reject(new Error('Encoded video exceeds limit. Please paste a Video URL instead.'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Failed to read video file.'));
    reader.readAsDataURL(file);
  });
}
