import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {after, before, test} from 'node:test';
import {contactSheet, detectCuts, doctor, extractFrames, inspect, muxAudio, probe} from '../src/media.mjs';

const base = resolve(tmpdir());
const root = mkdtempSync(join(base, 'super-ez-media-'));
const at = (...paths) => join(root, ...paths);
const tools = doctor(root);
const clip = at('三镜头 竖屏.mp4');
const audio = at('tone.wav');
const requiresFF = {skip:tools.ok ? false : tools.issues.join('、')};

function ff(args, encoding) {
  const result = spawnSync(tools.ffmpeg, ['-nostdin', '-v', 'error', '-n', ...args],
    {windowsHide:true, timeout:15000, maxBuffer:16 * 1024 * 1024, encoding});
  assert.equal(result.status, 0, result.stderr?.toString() || result.error?.message);
  return result.stdout;
}

before(() => {
  if (!tools.ok) return;
  const colors = ['red', 'green', 'blue'].flatMap(c =>
    ['-f', 'lavfi', '-i', 'color=' + c + ':s=90x160:r=10:d=0.5']);
  ff([...colors, '-filter_complex', '[0][1][2]concat=n=3:v=1:a=0', '-c:v', 'mpeg4', '-r', '10', clip]);
  ff(['-f', 'lavfi', '-i', 'sine=frequency=440:duration=0.65', audio]);
});

after(() => {
  assert.equal(dirname(resolve(root)), base);
  assert.ok(basename(root).startsWith('super-ez-media-'));
  rmSync(root, {recursive:true, force:true});
});

test('拒绝外部协议、无效帧序列和错误格式', () => {
  assert.throws(() => probe('https://example.invalid/test.mp4'), /本地/);
  assert.throws(() => inspect('file://localhost/test.png', 'image'), /本地/);
  assert.throws(() => probe('x.m3u8'), /扩展名/);
  assert.throws(() => probe(clip, 'image'), /扩展名/);
  assert.throws(() => extractFrames(clip, [], root), /首帧/);
  assert.throws(() => detectCuts(clip, {threshold:0}), /阈值/);
  assert.throws(() => contactSheet(clip, root, {count:10000}), /取样/);
  assert.throws(() => muxAudio(clip, null, 'out.avi'), /MP4/);
  writeFileSync(at('empty.png'), '');
  assert.throws(() => inspect(at('empty.png'), 'image'), /非空/);
});

test('实际解码，提取每镜头第一帧，样图标签不进入生成参考', requiresFF, () => {
  const movie = inspect(clip);
  assert.deepEqual([movie.width, movie.height, movie.duration, movie.fps, movie.hasAudio],
    [90, 160, 1.5, 10, false]);
  const cuts = detectCuts(clip);
  assert.deepEqual(cuts, [0.5, 1]);
  const dir = at('scene 100%');
  const shots = extractFrames(clip, [0, ...cuts], dir);
  const [only] = extractFrames(clip, [0], at('first'));
  assert.deepEqual(readFileSync(only), readFileSync(shots[0]));
  for (const [i, shot] of shots.entries()) {
    const image = inspect(shot, 'image');
    assert.deepEqual([image.width, image.height], [90,160]);
    const rgb = ff(['-i', shot, '-vf', 'scale=1:1:flags=area', '-pix_fmt', 'rgb24',
      '-threads:v', '1', '-f', 'rawvideo', 'pipe:1']);
    assert.equal(rgb.indexOf(Math.max(...rgb)), i);
  }
  const sheet = contactSheet(clip, dir, {count:2, cuts});
  assert.deepEqual(sheet.times, [0,0.4,0.5,0.9,1,1.4]);
  const image = inspect(sheet.file, 'image');
  assert.ok(image.width > movie.width && image.height > movie.height);
  assert.throws(() => extractFrames(clip, [1,0], root), /递增/);
  assert.throws(() => extractFrames(clip, [0,1.5], root), /超过/);
  assert.throws(() => extractFrames(clip, [0], dir), /已存在/);
  assert.deepEqual(readFileSync(only), readFileSync(shots[0]));
  assert.equal(readdirSync(dir).length, 4);
  writeFileSync(at('fake.mp4'), readFileSync(only));
  assert.throws(() => inspect(at('fake.mp4')));
  writeFileSync(at('fake.avif'), readFileSync(clip));
  assert.throws(() => inspect(at('fake.avif'), 'image'));
});

test('变帧率视频使用实际 PTS，不按平均帧率反推', requiresFF, () => {
  const vfr = at('variable.mp4');
  ff(['-i', clip, '-vf', 'setpts=if(lt(N\\,5)\\,PTS\\,PTS+0.4/TB)',
    '-vsync', '0', '-c:v', 'mpeg4', vfr]);
  assert.deepEqual(detectCuts(vfr), [0.9,1.4]);
  const timeline = contactSheet(vfr, at('vfr'), {times:[0,0.45,0.9,1.4]});
  assert.deepEqual(timeline.times, [0,0.9,1.4]);
});

test('旋转元数据影响实际截图和交付画幅', requiresFF, () => {
  const file = at('rotate.mp4');
  const help = ff(['-h', 'full'], 'utf8');
  const input = help.includes('-display_rotation')
    ? ['-display_rotation:v:0', '90', '-i', clip] : ['-i', clip, '-metadata:s:v:0', 'rotate=90'];
  ff([...input,'-c:v','copy',file]);
  const [shot] = extractFrames(file, [0], at('rotated'));
  const delivered = muxAudio(file, audio, at('delivered.mp4'));
  for (const image of [inspect(file), inspect(shot,'image'), inspect(delivered.file)]) {
    assert.deepEqual([image.width,image.height], [160,90]);
  }
});

test('原声音轨对齐、短音补静音、无声回退均保留全片与原件', requiresFF, () => {
  const original = readFileSync(clip);
  assert.equal(inspect(audio,'audio').duration, 0.65);
  const sound = muxAudio(clip, audio, at('music.mp4'), {offset:0.2});
  assert.deepEqual([sound.mode,sound.duration,sound.hasAudio], ['source',1.5,true]);
  const samples = ff(['-i', sound.file, '-vn', '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1']);
  function amplitude(from, to) {
    let peak = 0;
    for (let i = from * 8000; i < to * 8000; i++) peak = Math.max(peak, Math.abs(samples.readInt16LE(i * 2)));
    return peak;
  }
  assert.ok(amplitude(0,0.1) < 120);
  assert.ok(amplitude(0.4,0.5) > 500);
  assert.ok(amplitude(1,1.4) < 120);
  const fromClip = muxAudio(clip, sound.file, at('mux.mp4'));
  assert.equal(fromClip.mode, 'source');
  const fallback = muxAudio(sound.file, clip, at('fallback.mp4'));
  assert.equal(fallback.mode, 'generated');
  const silent = muxAudio(clip, null, at('no-audio.mp4'));
  assert.deepEqual([silent.mode,silent.hasAudio], ['silent',false]);
  assert.throws(() => muxAudio(clip, audio, clip), /已存在/);
  assert.deepEqual(readFileSync(clip), original);
});
