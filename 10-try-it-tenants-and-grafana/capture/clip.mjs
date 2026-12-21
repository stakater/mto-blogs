// Turns a recorded browser video into the clip a post shows: the wait cut
// down and labeled with its speed, as docs/guidelines/video.md asks, then an
// MP4 and a GIF of the result.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const ffmpeg = createRequire(import.meta.url)('ffmpeg-static');
const font = '/System/Library/Fonts/Helvetica.ttc';

// waits: [{ from, to }] in seconds into the video, each sped up by `speed`.
export function makeClip(webm, out, { waits = [], speed = 10, end }) {
  const parts = [];
  let at = 0;
  const label = `drawtext=fontfile=${font}:text='Sped up ${speed}× while waiting':fontsize=30:fontcolor=white`
    + ':box=1:boxcolor=0x1F2933@0.85:boxborderw=14:x=w-tw-48:y=h-th-48';
  for (const w of waits) {
    parts.push(`trim=${at}:${w.from},setpts=PTS-STARTPTS`);
    parts.push(`trim=${w.from}:${w.to},setpts=(PTS-STARTPTS)/${speed},${label}`);
    at = w.to;
  }
  parts.push(`trim=${at}${end ? `:${end}` : ''},setpts=PTS-STARTPTS`);
  const graph = parts.map((p, i) => `[0:v]${p}[p${i}]`).join(';')
    + ';' + parts.map((_, i) => `[p${i}]`).join('') + `concat=n=${parts.length}:v=1[v]`;
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', webm, '-filter_complex', graph, '-map', '[v]',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', `${out}.mp4`]);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', `${out}.mp4`, '-vf',
    'fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
    `${out}.gif`]);
}
