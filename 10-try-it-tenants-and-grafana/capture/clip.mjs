// Turns a recorded browser video into the clip a post shows: the wait cut
// down and labeled with its speed, as docs/guidelines/video.md asks, then an
// MP4 and a GIF of the result.
//
// capture.mjs keeps each take and its cut points. To cut a take again:
//   node clip.mjs <the folder capture.mjs printed> <clip name>
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static');
const font = process.env.CLIP_FONT ?? '/System/Library/Fonts/Helvetica.ttc';
// A wait shorter than this plays at its own speed: a label would only flash.
const shortestWait = 5;

// Run before a take: a missing font would only show when the clip is cut.
export function checkClipTools() {
  if (!ffmpeg || !existsSync(ffmpeg)) throw new Error('No ffmpeg binary: run npm install');
  if (!existsSync(font)) throw new Error(`No font at ${font}: set CLIP_FONT to a .ttf or .ttc file`);
}

// The video's length, in seconds, as ffmpeg reads it.
function duration(webm) {
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(spawnSync(ffmpeg, ['-i', webm], { encoding: 'utf8' }).stderr);
  if (!m) throw new Error(`ffmpeg reads no duration in ${webm}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

// waits: [{ from, to }] in seconds, each sped up by `speed`. start: where the
// clip begins, after the blank page a recording opens on. end: when the take
// ended. The times are the script's clock. Playwright's video counts each
// frame as at least 1/25 s, so it runs longer than the clock, most where the
// page moves; the times are stretched evenly to the video's length. That is
// close, not exact: keep a second or two of margin around each cut.
export function makeClip(webm, out, { waits = [], speed = 10, start = 0, end }) {
  const k = end ? duration(webm) / end : 1;
  const parts = [];
  let at = start * k;
  waits = waits.map((w) => ({ from: w.from * k, to: w.to * k }));
  const label = `drawtext=fontfile=${font}:text='Sped up ${speed}× while waiting':fontsize=30:fontcolor=white`
    + ':box=1:boxcolor=0x1F2933@0.85:boxborderw=14:x=w-tw-48:y=h-th-48';
  for (const w of waits.filter((w) => w.to - w.from >= shortestWait)) {
    parts.push(`trim=${at}:${w.from},setpts=PTS-STARTPTS`);
    parts.push(`trim=${w.from}:${w.to},setpts=(PTS-STARTPTS)/${speed},${label}`);
    at = w.to;
  }
  parts.push(`trim=${at},setpts=PTS-STARTPTS`);
  const graph = parts.map((p, i) => `[0:v]${p}[p${i}]`).join(';')
    + ';' + parts.map((_, i) => `[p${i}]`).join('') + `concat=n=${parts.length}:v=1[v]`;
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', webm, '-filter_complex', graph, '-map', '[v]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', `${out}.mp4`]);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', `${out}.mp4`, '-vf',
    'fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    `${out}.gif`]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, name] = process.argv.slice(2);
  if (!dir || !name) throw new Error('usage: node clip.mjs <raw folder> <clip name>');
  const cuts = JSON.parse(readFileSync(path.join(dir, `${name}.json`), 'utf8'));
  const clips = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'clips');
  checkClipTools();
  makeClip(path.join(dir, `${name}.webm`), path.join(clips, name), { ...cuts, speed: 10 });
}
