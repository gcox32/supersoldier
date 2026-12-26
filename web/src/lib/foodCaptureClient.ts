import {
  parseAndMatchDictationLocally,
  type CompositeMeal,
  type FoodCaptureResponse,
  type FoodItem,
} from '@supersoldier/shared';
import { supabase, uploadMediaFile } from './supabase';

async function fileToBase64(file: File): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Resolves dictated food text:
 * 1) Tries Supabase Edge Function `resolve-food-text` (DB-first + Gemini LLM fallback)
 * 2) Falls back seamlessly to local deterministic DB-first parser if offline or function not deployed
 */
export async function resolveFoodText(params: {
  transcript: string;
  foods: FoodItem[];
  meals: CompositeMeal[];
}): Promise<FoodCaptureResponse> {
  const { transcript, foods, meals } = params;

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('resolve-food-text', {
        body: { transcript },
      });
      if (!error && data && Array.isArray(data.candidates)) {
        return data as FoodCaptureResponse;
      }
    } catch {
      // Fall back to local DB-first parser
    }
  }

  return parseAndMatchDictationLocally(transcript, foods, meals);
}

/**
 * Resolves a food/meal photo:
 * 1) Uploads photo to ssr-media (or local Data URL in sandbox mode)
 * 2) Tries Supabase Edge Function `resolve-food-photo` (pgvector visual match -> Gemini Vision fallback)
 * 3) Falls back cleanly to hint matching / editable manual entry with attached photo
 */
export async function resolveFoodPhoto(params: {
  file: File;
  hint: string;
  foods: FoodItem[];
  meals: CompositeMeal[];
}): Promise<FoodCaptureResponse> {
  const { file, hint, foods, meals } = params;

  const [photoUrl, imageBase64] = await Promise.all([
    uploadMediaFile(file, 'food_photos'),
    fileToBase64(file),
  ]);

  if (supabase) {
    try {
      const { data, error } = await supabase.functions.invoke('resolve-food-photo', {
        body: {
          imageBase64,
          mimeType: file.type || 'image/jpeg',
          hint,
          photoUrl,
        },
      });
      if (!error && data && Array.isArray(data.candidates)) {
        return { ...(data as FoodCaptureResponse), photoUrl };
      }
    } catch {
      // Fall back to local resolution
    }
  }

  // Local fallback: if user typed a hint, match against personal DB; otherwise return editable item with photo
  if (hint.trim()) {
    const local = parseAndMatchDictationLocally(hint, foods, meals);
    return {
      ...local,
      source: 'photo',
      photoUrl,
      candidates: local.candidates.map((c) => ({ ...c, photoUrl })),
    };
  }

  return {
    source: 'photo',
    transcriptOrHint: hint,
    usedLlm: false,
    photoUrl,
    embedding: null,
    candidates: [
      {
        id: `cand-photo-local-${Date.now()}`,
        rawPhrase: 'Photo captured (deploy resolve-food-photo + GEMINI_API_KEY for auto vision)',
        matchType: 'unmatched',
        confidence: 0,
        displayName: 'Photo Meal',
        quantity: 1,
        unitLabel: 'serving',
        gramWeight: 250,
        kcal: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        saveToLibrary: true,
        photoUrl,
      },
    ],
  };
}

/**
 * Persists a confirmed photo's 768-dim visual embedding into `food_media_embeddings`
 * so future photos of the same dish match locally via pgvector.
 */
export async function saveFoodMediaEmbedding(params: {
  foodId?: string | null;
  mealId?: string | null;
  displayName: string;
  photoUrl: string;
  embedding: number[];
}): Promise<void> {
  if (!supabase || params.embedding.length !== 768) return;
  if (!params.foodId && !params.mealId) return;
  await supabase.from('food_media_embeddings').upsert({
    id: `fme-${Date.now()}`,
    food_id: params.foodId ?? null,
    meal_id: params.mealId ?? null,
    display_name: params.displayName,
    photo_url: params.photoUrl,
    embedding: params.embedding,
  });
}
