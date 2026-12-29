// Local tool discovery and validation adapted from EZAI TikTok / Video Auto Studio (MIT).
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {
  accessSync, closeSync, constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync,
  openSync, readdirSync, realpathSync, rmdirSync, statSync, unlinkSync, writeSync
} from 'node:fs';
import {basename, delimiter, dirname, extname, join, parse, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const windows = process.platform === 'win32';

// Reject URLs, protocol handlers, UNC paths and Windows alternate data streams.
function localPath(value) {
  if (typeof value !== 'string' || !value.trim() || /[\0\r\n]|^[/\\]{2}/.test(value)) return false;
  const tail = windows ? value.replace(/^[a-z]:[/\\]/i, '') : value;
  return !tail.includes(':');
}

// Other fixed drives can contain the editor even when the studio is unpacked
// on the system drive. Avoid network shares, removable media and recursive scans.
let localVolumes;
function* additionalVolumes(known) {
  if (!process.env.SystemRoot) return;
  if (!localVolumes) {
    const shell = join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe');
    const result = spawnSync(shell, ['-NoLogo','-NoProfile','-NonInteractive','-Command',
      "[IO.DriveInfo]::GetDrives() | Where-Object { $_.DriveType -eq 'Fixed' } | ForEach-Object { $_.Name }"],
      {encoding:'utf8',windowsHide:true,timeout:5000});
    localVolumes = result.status===0 ? result.stdout.split(/\r?\n/).filter(v=>/^[A-Za-z]:\\$/.test(v)) : [];
  }
  for (const drive of localVolumes) if (!known.has(drive)) yield drive;
}

function* searchDirs(root) {
  yield join(root, 'tools');
  yield join(root, 'tools', 'bin');
  yield join(root, 'tools', 'ffmpeg', 'bin');
  for (const dir of (process.env.PATH ?? '').split(delimiter)) {
    const clean = dir.replace(/^"|"$/g, '');
    if (localPath(clean) && parse(clean).root) yield clean;
  }
  if (!windows) {
    yield* ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'];
    return;
  }

  const {ProgramFiles, LOCALAPPDATA, SystemRoot} = process.env;
  if (LOCALAPPDATA) yield join(LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links');
  const bases = new Set([ProgramFiles, process.env['ProgramFiles(x86)'], LOCALAPPDATA,
    ...[root, project, process.cwd(), SystemRoot].filter(Boolean).map(p => parse(resolve(p)).root)]);
  yield* editorDirs(bases);
  yield* editorDirs(additionalVolumes(bases));
}

function* editorDirs(bases) {
  for (const base of bases) {
    if (!base || !localPath(base)) continue;
    yield join(base, 'ffmpeg', 'bin');
    for (const app of ['JianyingPro', 'CapCut']) {
      for (const dir of [join(base, app), join(base, app, 'Apps')]) {
        let versions;
        try { versions = readdirSync(dir); } catch { continue; }
        for (const ver of versions.filter(v => /^\d+(?:\.\d+)+$/.test(v))
          .sort((a, b) => b.localeCompare(a, 'en', {numeric:true}))) yield join(dir, ver);
      }
    }
  }
}

function executable(path) {
  if (!localPath(path)) return false;
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile() && localPath(realpathSync(path));
  } catch { return false; }
}

function binary(name, root) {
  const filename = name + (windows ? '.exe' : '');
  const configured = process.env[name.toUpperCase() + '_PATH'];
  if (configured) {
    if (!localPath(configured)) return null;
    const path = resolve(root, configured);
    if (executable(path)) return path;
    return executable(join(path, filename)) ? join(path, filename) : null;
  }
  const peer = process.env[name === 'ffmpeg' ? 'FFPROBE_PATH' : 'FFMPEG_PATH'];
  if (peer && localPath(peer)) {
    const path = resolve(root, peer);
    const sibling = join(executable(path) ? dirname(path) : path, filename);
    if (executable(sibling)) return sibling;
  }
  for (const dir of searchDirs(root)) {
    const path = join(dir, filename);
    if (executable(path)) return path;
  }
  return null;
}

function execute(path, args, timeout = 180000, input) {
  if (!path) throw Error('需要先安装或配置 FFmpeg 和 ffprobe');
  const out = spawnSync(path, args, {windowsHide:true, timeout, input,
    stdio:[input ? 'pipe' : 'ignore', 'pipe', 'pipe'], maxBuffer: 96 * 1024 * 1024});
  if (out.error || out.status !== 0) {
    const detail = out.error?.code || out.stderr?.toString().trim().split(/\r?\n/).at(-1);
    throw Error('媒体工具执行失败或超时 ' + (detail ?? '').slice(0, 300));
  }
  return out;
}
function run(path, args, timeout) {
  return execute(path, args, timeout).stdout.toString('utf8');
}

function writable(root) {
  const path = join(root, '.write-test-' + randomUUID());
  try {
    const fd = openSync(path, 'wx', 0o600);
    try { writeSync(fd, 'ok'); }
    finally { closeSync(fd); unlinkSync(path); }
    return true;
  } catch { return false; }
}

export function doctor(root = project) {
  const issues = [];
  const node = process.versions.node;
  const nodeOK = parseInt(node, 10) >= 22;
  const write = writable(root);
  if (!nodeOK) issues.push('需要 Node.js 22 或更高版本');
  if (!write) issues.push('工作目录不可写');
  function check(name) {
    const path = binary(name, root);
    try {
      if (path && run(path, ['-version'], 6000).startsWith(name + ' version')) return path;
    } catch { /* Report the broken tool alongside any other missing dependencies. */ }
    issues.push('找不到可用的 ' + name + '，请检查 ' + name.toUpperCase() + '_PATH 或 PATH');
    return null;
  }
  const ffmpeg = check('ffmpeg'), ffprobe = check('ffprobe');
  return {ok:issues.length === 0, node, nodeOK, write, ffmpeg, ffprobe, issues};
}

// Force a single-file demuxer even when a playlist masquerades as an accepted extension.
const formats = {
  image: {png:'png_pipe', jpg:'jpeg_pipe', jpeg:'jpeg_pipe', webp:'webp_pipe', bmp:'bmp_pipe', gif:'gif', avif:'mov'},
  video: {mp4:'mov', m4v:'mov', mov:'mov', mkv:'matroska', webm:'matroska', avi:'avi'},
  audio: {wav:'wav', mp3:'mp3', m4a:'mov', aac:'aac', ogg:'ogg', opus:'ogg', flac:'flac'}
};

function mediaInput(file, kind) {
  if (!Object.hasOwn(formats, kind)) throw Error('媒体类型应为 image、video 或 audio');
  if (!localPath(file)) throw Error('只接受本地文件路径');
  const path = resolve(file);
  const ext = extname(path).slice(1).toLowerCase();
  if (!Object.hasOwn(formats[kind], ext)) throw Error('不支持该媒体扩展名或类型');
  const info = lstatSync(path);
  if (!info.isFile() || !info.size || !localPath(realpathSync(path))) throw Error('需要非空本地普通文件');
  return {info, input:['-protocol_whitelist', 'file', '-f', formats[kind][ext], '-i', path]};
}

function metadata(file, kind, decode) {
  const {info, input} = mediaInput(file, kind);
  const ffprobe = binary('ffprobe', project);
  if (!ffprobe) throw Error('需要先安装或配置 ffprobe');
  let probe;
  try {
    const fields = 'stream=index,codec_name,codec_type,width,height,duration,avg_frame_rate,start_time' +
      ':stream_disposition=attached_pic:stream_side_data=rotation:format=duration,format_name,start_time:format_tags=major_brand';
    probe = JSON.parse(run(ffprobe, ['-v', 'error', '-of', 'json', '-show_entries', fields, ...input], 30000));
  } catch { throw Error('媒体无法读取，请检查格式、文件完整性和 ffprobe'); }
  const streams = probe.streams ?? [];
  const video = streams.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
  const audio = streams.find(s => s.codec_type === 'audio');
  const main = kind === 'audio' ? audio : video;
  if (!main || (kind === 'audio' && video)) throw Error('文件与指定媒体类型不符');
  if (kind === 'image' && extname(file).toLowerCase() === '.avif' &&
      (probe.format?.tags?.major_brand !== 'avif' || video.codec_name !== 'av1' || audio)) {
    throw Error('需要静态 AVIF 图片');
  }
  const duration = kind === 'image' ? 0 : Number(main.duration) || Number(probe.format?.duration);
  if (kind !== 'image' && !(duration > 0 && Number.isFinite(duration))) throw Error('媒体时长无效');
  let width = video?.width ?? 0, height = video?.height ?? 0;
  if (video && !(width > 0 && height > 0)) throw Error('画面尺寸无效');
  const rotation = video?.side_data_list?.find(x => x.rotation != null)?.rotation ?? 0;
  if (Math.abs(rotation) % 180 === 90) [width, height] = [height, width];
  const [num, den] = (video?.avg_frame_rate ?? '').split('/').map(Number);
  const fps = kind === 'video' && den && num > 0 ? num / den : 0;

  if (decode) checkDecode(input, main.index, kind === 'video' ? audio?.index : undefined);
  const start = Number(probe.format?.start_time) || 0;
  return {kind, bytes:info.size, width, height, duration, hasAudio:!!audio, fps, rotation,
    codec:main.codec_name, format:probe.format?.format_name, videoIndex:video?.index,
    audioIndex:audio?.index, videoStart:Number(video?.start_time ?? start) || 0,
    audioStart:Number(audio?.start_time ?? start) || 0, start};
}

function checkDecode(input, main, audio) {
  const maps = ['-map', '0:' + main];
  if (audio != null) maps.push('-map', '0:' + audio);
  try {
    run(binary('ffmpeg', project), ['-nostdin', '-v', 'error', '-xerror', '-abort_on', 'empty_output_stream',
      '-err_detect', 'explode', ...input, ...maps, '-f', 'null', '-'], 180000);
  } catch { throw Error('媒体无法完整解码，文件损坏、解码超时或 FFmpeg 不可用'); }
}

export function probe(file, kind = 'video') {
  return metadata(file, kind, false);
}

export function inspect(file, kind = 'video') {
  return metadata(file, kind, true);
}

function ffmpeg(args, {trace = false, input} = {}) {
  return execute(binary('ffmpeg', project), ['-hide_banner', '-nostats', '-nostdin',
    '-xerror', '-n', '-v', trace ? 'info' : 'error', ...args], 180000, input);
}

function readVideo(file) {
  return [...mediaInput(file, 'video').input, '-map', '0:V:0', '-an', '-sn', '-dn'];
}

// Use actual display timestamps, measured from the first visible frame. Frame
// numbers and RGB samples come from a single decode even for variable frame rates.
const side = 24;
const stride = side * side * 3;
let lastScan;
function scan(file) {
  const {info, input} = mediaInput(file, 'video');
  const key = JSON.stringify([input.at(-1), info.ino, info.size, info.mtimeMs, info.ctimeMs]);
  if (lastScan?.key === key) return lastScan;
  const {stdout, stderr} = ffmpeg([...input, '-map', '0:V:0', '-an', '-sn', '-dn',
    '-vf', 'settb=AVTB,setpts=PTS-STARTPTS,scale=' + side + ':' + side + ':flags=area,format=rgb24,showinfo',
    '-vsync', '0', '-c:v', 'rawvideo', '-threads:v', '1', '-f', 'rawvideo', 'pipe:1'], {trace:true});
  const times = [], changes = [0];
  for (const [, index, micros] of stderr.toString().matchAll(/Parsed_showinfo[^\r\n]*?\bn:\s*(\d+)\s+pts:\s*(-?\d+)/g)) {
    const sec = Number(micros) / 1e6;
    if (+index !== times.length || sec < 0 || (times.length && sec < times.at(-1))) {
      throw Error('画面时间戳异常，请先核实原视频');
    }
    times.push(sec);
  }
  if (!times.length || times.length * stride !== stdout.length) throw Error('无法匹配视频帧和实际时间戳');
  for (let i = stride; i < stdout.length; i += stride) {
    let sum = 0;
    for (let j = i; j < i + stride; j++) sum += Math.abs(stdout[j] - stdout[j - stride]);
    changes.push(sum / (255 * stride));
  }
  // Retain only timing and motion scores, never the decoded pixels.
  lastScan = {key, times, changes};
  return lastScan;
}

// Large adjacent-frame changes are candidates, not verified cuts. A whip pan,
// flash or occlusion can cause a false positive, and a dissolve may be missed.
export function detectCuts(file, {threshold = 0.16, minGap = 0.10} = {}) {
  if (!(Number.isFinite(threshold) && threshold > 0 && threshold <= 1 &&
    Number.isFinite(minGap) && minGap >= 0)) throw Error('切镜阈值或最小间隔无效');
  const {times, changes} = scan(file);
  const chosen = [];
  for (let i = 1; i < times.length; i++) {
    if (changes[i] < threshold || !times[i]) continue;
    const previous = chosen.at(-1);
    if (previous != null && (times[i] === times[previous] || times[i] - times[previous] < minGap - 1e-6)) {
      if (changes[i] > changes[previous]) chosen[chosen.length - 1] = i;
    } else chosen.push(i);
  }
  return chosen.map(i => times[i]);
}

function frameAt(times, sec) {
  if (!Number.isFinite(sec) || sec < 0) throw Error('帧时间必须是非负秒数');
  let a = 0, b = times.length;
  while (a < b) {
    const mid = (a + b) >>> 1;
    if (times[mid] + 0.000001 < sec) a = mid + 1;
    else b = mid;
  }
  if (a === times.length) throw Error('请求时间超过最后一个可提取帧 ' + times.at(-1) + ' 秒');
  return a;
}

function selection(indices) {
  return 'select=' + indices.map(i => 'eq(n\\,' + i + ')').join('+');
}

// Render into a fresh local staging directory. A failed command or colliding
// filename must never clobber the original clip or a previous deliverable.
function publish(dir, names, render) {
  if (!localPath(dir)) throw Error('输出目录必须为本地路径');
  const base = resolve(dir);
  mkdirSync(base, {recursive:true});
  if (!localPath(realpathSync(base)) || !lstatSync(base).isDirectory()) throw Error('不支持该输出目录');
  const temp = mkdtempSync(join(base, '.media-'));
  const created = [];
  try {
    render(temp);
    for (const name of names) {
      const from = join(temp, name), to = join(base, name);
      if (!lstatSync(from).size) throw Error('输出文件为空');
      copyFileSync(from, to, constants.COPYFILE_EXCL);
      created.push(to);
    }
    return created;
  } catch (error) {
    for (const path of created) unlinkSync(path);
    if (error.code === 'EEXIST') throw Error('输出文件已存在，请换用新目录或新文件名');
    throw error;
  } finally {
    for (const name of readdirSync(temp)) unlinkSync(join(temp, name));
    rmdirSync(temp);
  }
}

// Use selected decoder frame indices, not keyframe seeks or a guessed frame rate.
// The resulting PNGs have no timestamps or other analysis overlays.
export function extractFrames(file, starts, dir) {
  if (!Array.isArray(starts) || starts.length < 1 || starts.length > 512) throw Error('请提供 1–512 个首帧时刻');
  const times = starts.length === 1 && starts[0] === 0 ? [0] : scan(file).times;
  const indices = starts.map(sec => frameAt(times, sec));
  if (indices.some((v, i) => i && v <= indices[i - 1])) throw Error('首帧时刻须递增且对应不同画面帧');
  const names = indices.map((_, i) => 'shot-' + String(i + 1).padStart(3, '0') + '.png');
  return publish(dir, names, temp => {
    const pattern = join(temp.replaceAll('%', '%%'), 'shot-%03d.png');
    ffmpeg([...readVideo(file), '-vf', selection(indices), '-vsync', '0',
      '-frames:v', String(indices.length), '-threads:v', '1', '-c:v', 'png', '-f', 'image2', pattern]);
  });
}

// Some bundled FFmpeg builds omit drawtext. Draw a tiny fixed bitmap clock in
// the margin of the analysis sheet so labels work without host fonts.
const digits = {
  0:'111101101101111', 1:'010110010010111', 2:'111001111100111', 3:'111001111001111',
  4:'101101111001001', 5:'111100111001111', 6:'111100111101111', 7:'111001010010010',
  8:'111101111101111', 9:'111101111001111', '.':'000000000000010', s:'000011110011110'
};
function stamp(raw, width, x, y, text) {
  for (const char of text) {
    for (let i = 0; i < 15; i++) if (digits[char]?.[i] === '1') {
      for (let dy = 0; dy < 3; dy++) {
        const pos = ((y + Math.floor(i / 3) * 3 + dy) * width + x + (i % 3) * 3) * 3;
        raw.fill(245, pos, pos + 9);
      }
    }
    x += 12;
  }
}

export function contactSheet(file, dir, {count = 16, cuts = [], times: requested} = {}) {
  if (!Number.isInteger(count) || count < 1 || count > 64) throw Error('取样帧数范围为 1–64');
  const {width, height} = probe(file);
  const {times} = scan(file);
  let indices;
  if (requested) {
    if (!Array.isArray(requested) || requested.length < 1 || requested.length > 64) throw Error('指定 1–64 个取样时刻');
    indices = requested.map(sec => frameAt(times, sec));
  } else {
    indices = Array.from({length:count}, (_, i) =>
      frameAt(times, times.at(-1) * i / Math.max(1, count - 1)));
    // Include both sides of a candidate cut in the overview, within a single
    // 64-tile sheet. The full list of candidates is kept by detectCuts.
    for (const cut of cuts) {
      if (indices.length + 2 > 64) break;
      const index = frameAt(times, cut);
      indices.push(Math.max(0, index - 1), index);
    }
  }
  indices = [...new Set(indices)].sort((a, b) => a - b);
  const columns = Math.min(indices.length, indices.length > 25 ? 6 : 4);
  const rows = Math.ceil(indices.length / columns);
  const [w, h] = width < height ? [204, 336] : [288, 184];
  const W = w * columns, H = h * rows;
  const filter = [selection(indices),
    'scale=' + (w - 6) + ':' + (h - 32) + ':force_original_aspect_ratio=decrease',
    'format=rgb24', 'pad=' + w + ':' + h + ':(ow-iw)/2:(oh-28-ih)/2:color=0x101820',
    'tile=' + columns + 'x' + rows + ':color=0x101820'].join(',');
  const raw = ffmpeg([...readVideo(file), '-vf', filter, '-frames:v', '1',
    '-threads:v', '1', '-c:v', 'rawvideo', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1']).stdout;
  if (raw.length !== W * H * 3) throw Error('无法排版视频取样图');
  const selected = indices.map(i => times[i]);
  selected.forEach((sec, i) => stamp(raw, W, i % columns * w + 9,
    Math.floor(i / columns) * h + h - 22, sec.toFixed(3) + ' s'));
  const [path] = publish(dir, ['contact.jpg'], temp => {
    ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', W + 'x' + H, '-i', 'pipe:0',
      '-frames:v', '1', '-q:v', '2', '-c:v', 'mjpeg', '-update', '1', join(temp, 'contact.jpg')], {input:raw});
  });
  return {file:path, times:selected};
}

// Positive offsets start the soundtrack later. Trim/pad audio only, keeping
// every video frame and preserving the source pitch and playback speed.
export function muxAudio(video, source, output, {offset = 0} = {}) {
  if (!localPath(output) || extname(output).toLowerCase() !== '.mp4') throw Error('输出必须是本地 MP4 路径');
  if (!Number.isFinite(offset)) throw Error('音轨偏移量应为秒数');
  const movie = probe(video);
  const kind = source && Object.hasOwn(formats.audio, extname(source).slice(1).toLowerCase()) ? 'audio' : 'video';
  const original = source ? probe(source, kind) : null;
  const useSource = !!original?.hasAudio;
  const track = useSource ? original : movie;
  const mode = useSource ? 'source' : movie.hasAudio ? 'generated' : 'silent';
  const inputs = mediaInput(video, 'video').input;
  if (useSource) inputs.push(...mediaInput(source, kind).input);
  const streams = ['-map', '0:' + movie.videoIndex, '-c:v'];
  if (['h264','hevc','mpeg4','vp9','av1','mjpeg'].includes(movie.codec)) streams.push('copy');
  else streams.push('mpeg4', '-q:v', '2', '-pix_fmt', 'yuv420p');
  if (track.hasAudio) {
    const delay = track.audioStart - (track.kind === 'audio' ? track.start : track.videoStart)
      + movie.videoStart - movie.start + offset;
    if (delay >= movie.duration || delay <= -track.duration) throw Error('音轨偏移超出画面范围');
    const filters = ['asetpts=PTS-STARTPTS'];
    if (delay < 0) filters.push('atrim=start=' + (-delay).toFixed(6), 'asetpts=PTS-STARTPTS');
    if (delay > 0) filters.push('adelay=' + Math.round(delay * 1000) + ':all=1');
    filters.push('apad', 'atrim=duration=' + (movie.duration + movie.videoStart - movie.start).toFixed(6));
    streams.push('-map', (useSource ? '1:' : '0:') + track.audioIndex,
      '-af', filters.join(','), '-c:a', 'aac', '-b:a', '192k');
  } else streams.push('-an');
  const name = basename(output);
  let result;
  const [path] = publish(dirname(output), [name], temp => {
    const staged = join(temp, name);
    ffmpeg([...inputs, ...streams, '-map_metadata', '-1', '-movflags', '+faststart', '-f', 'mp4', staged]);
    result = inspect(staged);
    if (result.hasAudio !== track.hasAudio || Math.abs(result.duration - movie.duration) > 0.1) {
      throw Error('合并后的音轨或画面时长异常，原件已保留');
    }
  });
  return {file:path, mode, duration:result.duration, hasAudio:result.hasAudio};
}
