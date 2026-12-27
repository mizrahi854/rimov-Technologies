import { SLIDE, STORY, type Story } from '@/lib/story';
import { labelColour } from '@/lib/mp4-colour';
import type { Painter, Picture } from './paint';
import { createShow } from './photos';

export type SaveProblem = 'old' | 'open' | 'fail';
export class SaveError extends Error { constructor(public kind: SaveProblem) { super(kind); } }
export interface Saved { blob: Blob; /** the clip had sound that this browser could not keep */ mute: boolean }

/** As sharp as possible, while a whole minute still fits the library (50MB). */
const rate = (seconds: number) => Math.min(14_000_000, Math.round(330_000_000 / Math.max(1, seconds)));

/**
 * The finished story as an MP4, made on the device: every frame is drawn by the painter, and the sound is copied as it is.
 * Nothing is uploaded, and it does not have to play through in real time.
 */
export async function saveStory(file: File, story: Story, painter: Painter, onProgress: (p: number) => void, signal: AbortSignal): Promise<Saved> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoDecoder === 'undefined') throw new SaveError('old');
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality } = await import('mediabunny');
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack().catch(() => null);
    if (!track || !(await track.canDecode())) throw new SaveError('open');
    const audio = await input.getPrimaryAudioTrack();
    const { averagePacketRate } = await track.computePacketStats(120);
    const frameRate = averagePacketRate > 40 ? 60 : 30;

    const canvas = document.createElement('canvas');
    canvas.width = STORY.w; canvas.height = STORY.h;
    const g = canvas.getContext('2d', { alpha: false })!;
    const frame = document.createElement('canvas');
    const f = frame.getContext('2d', { alpha: false })!;
    let first: number | null = null;
    let at: ReturnType<Painter['layout']> | null = null;

    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
    const job = await Conversion.init({
      input, output, tracks: 'primary',
      trim: { end: (await input.getFirstTimestamp()) + STORY.seconds },
      video: {
        codec: 'avc', quality: new Quality({ bitrate: rate(Math.min(STORY.seconds, await track.computeDuration())) }), frameRate, forceTranscode: true, keyFrameInterval: 2,
        processedWidth: STORY.w, processedHeight: STORY.h,
        process: (sample) => {
          const w = sample.displayWidth, h = sample.displayHeight;
          if (frame.width !== w || frame.height !== h) { frame.width = w; frame.height = h; at = null; }
          at ??= painter.layout(story, w / h);
          first ??= sample.timestamp;
          sample.draw(f, 0, 0, w, h);
          painter.paint(g, story, at, { image: frame, w, h }, sample.timestamp - first);
          return canvas;
        },
      },
      audio: story.sound ? { codec: 'aac' } : { discard: true },
    });
    if (!job.isValid || !job.utilizedTracks.includes(track)) throw new SaveError('fail');
    job.onProgress = onProgress;
    const stop = () => { void job.cancel(); };
    signal.addEventListener('abort', stop, { once: true });
    if (signal.aborted) throw new SaveError('fail');
    try { await job.execute(); } finally { signal.removeEventListener('abort', stop); }
    return { blob: new Blob([labelColour(output.target.buffer!)], { type: 'video/mp4' }), mute: story.sound && !!audio && !job.utilizedTracks.includes(audio) };
  } catch (e) {
    throw e instanceof SaveError ? e : Object.assign(new SaveError('fail'), { cause: e });
  } finally { input.dispose(); }
}

function page() {
  const canvas = document.createElement('canvas');
  canvas.width = STORY.w; canvas.height = STORY.h;
  return { canvas, g: canvas.getContext('2d', { alpha: false })! };
}

/** One photo: the story is a picture, as sharp as it can be. */
export async function savePhoto(photo: Picture, story: Story, painter: Painter): Promise<Blob> {
  const { canvas, g } = page();
  painter.paint(g, story, painter.layout(story, photo.w / photo.h), photo, 99);
  const blob = await new Promise<Blob | null>((ok) => { canvas.toBlob(ok, 'image/png'); });
  if (!blob) throw new SaveError('fail');
  return blob;
}

/** Several photos: a silent film in which they follow one another. */
export async function saveSlides(photos: Picture[], story: Story, painter: Painter, onProgress: (p: number) => void, signal: AbortSignal): Promise<Blob> {
  if (typeof VideoEncoder === 'undefined') throw new SaveError('old');
  const { BufferTarget, CanvasSource, Mp4OutputFormat, Output, Quality } = await import('mediabunny');
  const { canvas, g } = page(), fps = 30, frames = photos.length * SLIDE.seconds * fps;
  const at = painter.layout(story, photos[0]!.w / photos[0]!.h), show = createShow(photos, story.template);
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const source = new CanvasSource(canvas, { codec: 'avc', quality: new Quality({ bitrate: rate(frames / fps) }), keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: fps });
  try {
    await output.start();
    for (let i = 0; i < frames; i++) {
      if (signal.aborted) throw new SaveError('fail');
      painter.paint(g, story, at, show(i / fps), i / fps);
      await source.add(i / fps, 1 / fps);
      // lets the page draw the progress and hear the stop button
      if (i % 6 === 0) { onProgress(i / frames); await new Promise((ok) => { setTimeout(ok); }); }
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e instanceof SaveError ? e : Object.assign(new SaveError('fail'), { cause: e });
  }
  return new Blob([labelColour(output.target.buffer!)], { type: 'video/mp4' });
}
