#!/usr/bin/env node
/**
 * scripts/yt-clip.mjs
 * End-to-end YouTube -> H.264 clip -> contact sheet -> trim -> Supabase upload lever.
 * Orchestrates `yt-dlp`, `scripts/clip-media.swift`, and `scripts/upload-media.mjs`.
 *
 * Usage:
 *   node scripts/yt-clip.mjs fetch <youtube_url> --name <slug> [--audio] [--interval 4] [--cols 5]
 *   node scripts/yt-clip.mjs zoom  <slug> --start <t> --end <t> [--interval 1] [--cols 4]
 *   node scripts/yt-clip.mjs cut   <slug> --start <t> --end <t> [--slot <slot_key>] [--mute] [--preset 720p] [--loop true|false] [--muted true|false] [--quote "..."] [--no-upload] [--keep-raw]
 *
 * Example:
 *   node scripts/yt-clip.mjs fetch "https://www.youtube.com/watch?v=..." --name elevator --audio
 *   node scripts/yt-clip.mjs zoom elevator --start 0:20 --end 0:35 --interval 1
 *   node scripts/yt-clip.mjs cut elevator --start 0:24.5 --end 0:29.5 --slot workout_start --loop false --muted false --quote "Before we get started, does anyone want to get out?"
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CLIPS_DIR = path.join(ROOT, 'assets', 'clips');
const CLIP_SWIFT = path.join(ROOT, 'scripts', 'clip-media.swift');
const UPLOAD_MJS = path.join(ROOT, 'scripts', 'upload-media.mjs');

function printUsage() {
  console.log(`Usage:
  node scripts/yt-clip.mjs fetch <youtube_url> --name <slug> [--audio] [--interval 4] [--cols 5]
  node scripts/yt-clip.mjs zoom  <slug> --start <t> --end <t> [--interval 1] [--cols 4]
  node scripts/yt-clip.mjs cut   <slug> --start <t> --end <t> [--slot <slot_key>] [--mute] [--preset 720p] [--loop true|false] [--muted true|false] [--quote "..."] [--no-upload] [--keep-raw]`);
}

function parseFlags(args) {
  const flags = {};
  const bools = new Set();
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      if (i + 1 < args.length && !args[i + 1].startsWith('--')) {
        flags[key] = args[i + 1];
        i++;
      } else {
        bools.add(key);
      }
    }
  }
  return { flags, bools };
}

function run(cmd, args, label) {
  const res = spawnSync(cmd, args, { stdio: 'inherit', cwd: ROOT });
  if (res.error) {
    console.error(`Error running ${label || cmd}: ${res.error.message}`);
    process.exit(1);
  }
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

function rawPath(slug) {
  return path.join(CLIPS_DIR, `${slug}_raw.mp4`);
}

function outPath(slug) {
  return path.join(CLIPS_DIR, `${slug}.mp4`);
}

function handleFetch(url, args) {
  const { flags, bools } = parseFlags(args);
  const slug = flags.name;
  if (!url || !slug) {
    console.error('Error: fetch requires <youtube_url> and --name <slug>');
    process.exit(1);
  }
  fs.mkdirSync(CLIPS_DIR, { recursive: true });
  const dest = rawPath(slug);
  if (fs.existsSync(dest)) fs.unlinkSync(dest);

  const wantAudio = bools.has('audio');
  const format = wantAudio
    ? 'b[ext=mp4][height<=720]/b[ext=mp4]/bv*[vcodec^=avc1][ext=mp4][height<=720]'
    : 'bv*[vcodec^=avc1][ext=mp4][height<=720]/b[ext=mp4]';

  run('yt-dlp', ['-f', format, '-o', dest, url], 'yt-dlp');
  run('swift', ['-suppress-warnings', CLIP_SWIFT, 'probe', dest], 'probe');

  const sheetOut = `/tmp/${slug}_sheet.jpg`;
  run(
    'swift',
    [
      '-suppress-warnings',
      CLIP_SWIFT,
      'sheet',
      dest,
      '--out',
      sheetOut,
      '--interval',
      flags.interval || '4',
      '--cols',
      flags.cols || '5',
    ],
    'sheet'
  );
  console.log(`\nNext:\n  Inspect ${sheetOut}\n  Zoom: node scripts/yt-clip.mjs zoom ${slug} --start <t> --end <t> --interval 1`);
}

function handleZoom(slug, args) {
  const { flags } = parseFlags(args);
  if (!slug || !flags.start || !flags.end) {
    console.error('Error: zoom requires <slug> --start <t> --end <t>');
    process.exit(1);
  }
  const src = rawPath(slug);
  if (!fs.existsSync(src)) {
    console.error(`Error: Raw file not found: ${src}`);
    process.exit(1);
  }
  const zoomOut = `/tmp/${slug}_zoom.jpg`;
  run(
    'swift',
    [
      '-suppress-warnings',
      CLIP_SWIFT,
      'sheet',
      src,
      '--start',
      flags.start,
      '--end',
      flags.end,
      '--interval',
      flags.interval || '1',
      '--cols',
      flags.cols || '4',
      '--out',
      zoomOut,
    ],
    'zoom'
  );
}

function handleCut(slug, args) {
  const { flags, bools } = parseFlags(args);
  if (!slug || !flags.start || !flags.end) {
    console.error('Error: cut requires <slug> --start <t> --end <t>');
    process.exit(1);
  }
  const src = rawPath(slug);
  if (!fs.existsSync(src)) {
    console.error(`Error: Raw file not found: ${src}`);
    process.exit(1);
  }
  const dest = outPath(slug);
  const trimArgs = [
    '-suppress-warnings',
    CLIP_SWIFT,
    'trim',
    src,
    '--start',
    flags.start,
    '--end',
    flags.end,
    '--preset',
    flags.preset || '720p',
    '--out',
    dest,
  ];
  if (bools.has('mute')) trimArgs.push('--mute');
  run('swift', trimArgs, 'trim');

  if (!bools.has('no-upload')) {
    const upArgs = [UPLOAD_MJS, dest];
    if (flags.slot) upArgs.push('--slot', flags.slot);
    if (flags.folder) upArgs.push('--folder', flags.folder);
    if (flags.loop !== undefined) upArgs.push('--loop', flags.loop);
    if (flags.muted !== undefined) upArgs.push('--muted', flags.muted);
    if (flags.quote !== undefined) upArgs.push('--quote', flags.quote);
    run('node', upArgs, 'upload-media');
  }

  if (!bools.has('keep-raw')) {
    for (const tmp of [src, `/tmp/${slug}_sheet.jpg`, `/tmp/${slug}_zoom.jpg`]) {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    }
    console.log(`Cleaned up raw & temp files for '${slug}'.`);
  }
}

const argv = process.argv.slice(2);
if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
  printUsage();
  process.exit(argv.length === 0 ? 1 : 0);
}

const [cmd, target, ...rest] = argv;
switch (cmd) {
  case 'fetch':
    handleFetch(target, rest);
    break;
  case 'zoom':
    handleZoom(target, rest);
    break;
  case 'cut':
    handleCut(target, rest);
    break;
  default:
    console.error(`Unknown command '${cmd}'.`);
    printUsage();
    process.exit(1);
}
