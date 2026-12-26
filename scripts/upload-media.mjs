#!/usr/bin/env node
/**
 * scripts/upload-media.mjs
 * Reusable CLI to upload a local movie clip or still into Supabase Storage (`ssr-media`)
 * and bind it to a slot in `public.media_assets` (so both Web & iOS sync it immediately).
 *
 * Usage:
 *   node scripts/upload-media.mjs <file> [--slot <slot_key>] [--folder <folder>] [--name <basename>] [--loop true|false] [--muted true|false] [--quote "..."]
 *
 * If --slot is provided, uploads to `scenes/<slot_key>/...` and binds the slot in `public.media_assets`.
 * If --slot is omitted, uploads to `<folder>/...` (default `clips`) in Storage without displacing any slot.
 *
 * Valid slots:
 *   hero_banner | workout_start | pr_celebration | rest_timer_bg | transformation_before | transformation_after
 *
 * Reads VITE_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or VITE_PUBLIC_SUPABASE_ANON_KEY)
 * from environment variables or web/.env.local.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const STORAGE_BUCKET = 'ssr-media';

const SLOT_DEFAULTS = {
  hero_banner: {
    id: 'media-hero',
    title: 'SSR Headquarters Banner',
    caption: 'Header still or silent loop on Dashboard & Mobile HQ',
    scene_quote: 'Strategic Scientific Reserve // Project: Rebirth — Brooklyn, 1943',
    loop: true,
    muted: true,
  },
  workout_start: {
    id: 'media-start',
    title: 'Mission Briefing / Start Clip',
    caption: 'Plays when launching a workout (e.g., Flagpole or "I can do this all day")',
    scene_quote: '“I can do this all day.”',
    loop: false,
    muted: false,
  },
  workout_complete: {
    id: 'media-complete',
    title: 'Mission Debrief / Post-Workout Clip',
    caption: 'Plays when you finish a workout alongside your session stats',
    scene_quote: '“How do you feel?” — “Taller.”',
    loop: false,
    muted: false,
  },
  pr_celebration: {
    id: 'media-pr',
    title: 'Vita-Ray PR Celebration Clip',
    caption: 'Triggers automatically whenever you smash a new Personal Record',
    scene_quote: 'VITA-RAY SATURATION 100% — NEW PERSONAL RECORD LOGGED',
    loop: true,
    muted: false,
  },
  rest_timer_bg: {
    id: 'media-rest',
    title: 'Camp Lehigh Rest Timer Loop',
    caption: 'Background still or montage loop while resting between sets',
    scene_quote: 'Recover. Breathe. Prepare for the next set.',
    loop: true,
    muted: true,
  },
  exercise_complete: {
    id: 'media-exercise-complete',
    title: 'Between-Exercise Vita-Ray Dial-Up',
    caption: 'Plays during recovery when you finish the last set of an exercise',
    scene_quote: 'STATION COMPLETE // DIALING UP VITA-RAY OUTPUT',
    loop: true,
    muted: true,
  },
  transformation_before: {
    id: 'media-before',
    title: 'Pre-Serum Reference Still (4-F)',
    caption: 'Before-frame on the Project: Rebirth Transformation Dossier',
    scene_quote: 'CLASSIFICATION: 4-F // PRE-SERUM BASELINE',
    loop: true,
    muted: true,
  },
  transformation_after: {
    id: 'media-after',
    title: 'Post-Serum Target Still (Super Soldier)',
    caption: 'Target / After-frame on the Project: Rebirth Transformation Dossier',
    scene_quote: 'SUBJECT 01 // PEAK HUMAN POTENTIAL',
    loop: true,
    muted: true,
  },
};

const MIME_BY_EXT = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function printUsage() {
  console.log(`Usage:
  node scripts/upload-media.mjs <file> [--slot <slot_key>] [--folder <folder>] [--name <basename>] [--loop true|false] [--muted true|false] [--quote "..."]

Valid slots (optional; omit to upload to Storage only without displacing a slot):
  ${Object.keys(SLOT_DEFAULTS).join(', ')}`);
}

function loadEnvFile(filePath) {
  const env = {};
  if (!fs.existsSync(filePath)) return env;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function parseArgs(argv) {
  if (argv.length === 0 || argv.includes('--help') || argv.includes('-h')) {
    printUsage();
    process.exit(argv.length === 0 ? 1 : 0);
  }
  const filePath = argv[0];
  const flags = {};
  for (let i = 1; i < argv.length; i++) {
    if (argv[i].startsWith('--') && i + 1 < argv.length) {
      flags[argv[i].slice(2)] = argv[i + 1];
      i++;
    }
  }
  return { filePath, flags };
}

async function main() {
  const { filePath, flags } = parseArgs(process.argv.slice(2));
  const slotKey = flags.slot;
  if (slotKey && !SLOT_DEFAULTS[slotKey]) {
    console.error(`Error: --slot must be one of: ${Object.keys(SLOT_DEFAULTS).join(', ')}`);
    process.exit(1);
  }

  const absFile = path.resolve(filePath);
  if (!fs.existsSync(absFile)) {
    console.error(`Error: File not found: ${absFile}`);
    process.exit(1);
  }

  const fileEnv = loadEnvFile(path.join(ROOT, 'web', '.env.local'));
  const supabaseUrl = (
    process.env.VITE_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    fileEnv.VITE_PUBLIC_SUPABASE_URL ||
    fileEnv.SUPABASE_URL ||
    ''
  ).replace(/\/$/, '');
  const apiKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_PUBLIC_SUPABASE_ANON_KEY ||
    fileEnv.SUPABASE_SERVICE_ROLE_KEY ||
    fileEnv.VITE_PUBLIC_SUPABASE_ANON_KEY ||
    '';

  if (!supabaseUrl || !apiKey) {
    console.error('Error: Missing Supabase URL or API key in environment or web/.env.local.');
    process.exit(1);
  }

  const ext = path.extname(absFile).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
  const mediaType = contentType.startsWith('video/') ? 'video' : 'image';
  const rawName = flags.name || path.basename(absFile, ext);
  const baseName = rawName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
  const folder = (flags.folder || (slotKey ? `scenes/${slotKey}` : 'clips')).replace(/^\/+|\/+$/g, '');
  const objectPath = `${folder}/${baseName}${ext}`;
  const bytes = fs.readFileSync(absFile);

  // 1. Upload (upsert) to Supabase Storage
  const uploadRes = await fetch(
    `${supabaseUrl}/storage/v1/object/${STORAGE_BUCKET}/${objectPath}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        apikey: apiKey,
        'Content-Type': contentType,
        'x-upsert': 'true',
        'cache-control': '3600',
      },
      body: bytes,
    }
  );
  if (!uploadRes.ok) {
    const body = await uploadRes.text();
    console.error(`Storage upload failed (${uploadRes.status}): ${body}`);
    process.exit(1);
  }

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/${STORAGE_BUCKET}/${objectPath}`;
  console.log(`Uploaded (${(bytes.length / (1024 * 1024)).toFixed(2)} MB) -> ${publicUrl}`);

  if (!slotKey) {
    console.log('Upload-only mode (no --slot provided); existing media_assets slots left unchanged.');
    return;
  }

  // 2. Upsert media_assets row for the slot
  const defaults = SLOT_DEFAULTS[slotKey];
  const row = {
    id: defaults.id,
    slot_key: slotKey,
    title: defaults.title,
    caption: defaults.caption,
    scene_quote: flags.quote ?? defaults.scene_quote,
    media_type: mediaType,
    url: publicUrl,
    loop: flags.loop !== undefined ? flags.loop === 'true' : defaults.loop,
    muted: flags.muted !== undefined ? flags.muted === 'true' : defaults.muted,
    updated_at: new Date().toISOString(),
  };

  const dbRes = await fetch(
    `${supabaseUrl}/rest/v1/media_assets?on_conflict=slot_key`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        apikey: apiKey,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify(row),
    }
  );
  if (!dbRes.ok) {
    const body = await dbRes.text();
    console.error(`Database upsert failed (${dbRes.status}): ${body}`);
    process.exit(1);
  }

  console.log(`Bound slot '${slotKey}' (${mediaType}, loop=${row.loop}, muted=${row.muted}) in media_assets.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
