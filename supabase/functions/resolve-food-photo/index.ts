// Supabase Edge Function: resolve-food-photo
// Flow: Photo -> Visual similarity search against food_media_embeddings (pgvector) -> Multimodal Gemini Vision fallback -> DB cross-check
// Deploy: supabase functions deploy resolve-food-photo
// Secret: supabase secrets set GEMINI_API_KEY=your_key

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { imageBase64, mimeType = 'image/jpeg', hint = '', photoUrl = null, queryEmbedding = null } =
      (await req.json()) as {
        imageBase64?: string;
        mimeType?: string;
        hint?: string;
        photoUrl?: string | null;
        queryEmbedding?: number[] | null;
      };

    if (!imageBase64) {
      return new Response(JSON.stringify({ error: 'imageBase64 is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const [foodsRes, mealsRes, mealIngRes] = await Promise.all([
      supabase.from('foods').select('*'),
      supabase.from('meals').select('*'),
      supabase.from('meal_ingredients').select('*'),
    ]);
    const foods = foodsRes.data ?? [];
    const foodsById = new Map(foods.map((f) => [f.id, f]));
    const meals = mealsRes.data ?? [];
    const ingsByMeal = new Map<string, Array<{ food_id: string; gram_weight: number }>>();
    for (const i of mealIngRes.data ?? []) {
      const list = ingsByMeal.get(i.meal_id) ?? [];
      list.push(i);
      ingsByMeal.set(i.meal_id, list);
    }

    // 1. Visual DB Match First (when a 768-dim embedding is supplied)
    if (Array.isArray(queryEmbedding) && queryEmbedding.length === 768) {
      const { data: matches } = await supabase.rpc('match_food_media_embeddings', {
        query_embedding: queryEmbedding,
        match_threshold: 0.86,
        match_count: 1,
      });

      const best = matches?.[0];
      if (best) {
        if (best.meal_id) {
          const meal = meals.find((m) => m.id === best.meal_id);
          if (meal) {
            const ings = ingsByMeal.get(meal.id) ?? [];
            const scale = 1 / Math.max(0.1, Number(meal.servings_yield ?? 1));
            let kcal = 0, p = 0, c = 0, f = 0, fib = 0, g = 0;
            for (const ing of ings) {
              const fd = foodsById.get(ing.food_id);
              if (!fd) continue;
              const gw = Number(ing.gram_weight) * scale;
              const factor = gw / 100;
              kcal += Number(fd.kcal_per_100g) * factor;
              p += Number(fd.protein_per_100g) * factor;
              c += Number(fd.carbs_per_100g) * factor;
              f += Number(fd.fat_per_100g) * factor;
              fib += Number(fd.fiber_per_100g ?? 0) * factor;
              g += gw;
            }
            return new Response(
              JSON.stringify({
                source: 'photo',
                transcriptOrHint: hint,
                usedLlm: false,
                visualMatchScore: best.similarity,
                photoUrl,
                candidates: [
                  {
                    id: `cand-vis-${Date.now()}`,
                    rawPhrase: `Visual match (${Math.round(best.similarity * 100)}%)`,
                    matchType: 'visual_match',
                    confidence: best.similarity,
                    mealId: meal.id,
                    displayName: meal.name,
                    quantity: 1,
                    unitLabel: 'serving',
                    gramWeight: Math.round(g),
                    kcal: Math.round(kcal),
                    proteinG: Number(p.toFixed(1)),
                    carbsG: Number(c.toFixed(1)),
                    fatG: Number(f.toFixed(1)),
                    fiberG: Number(fib.toFixed(1)),
                    saveToLibrary: false,
                    photoUrl,
                  },
                ],
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }
      }
    }

    // 2. Multimodal Gemini Vision Fallback + DB Cross-Check
    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiKey) {
      return new Response(
        JSON.stringify({
          source: 'photo',
          transcriptOrHint: hint,
          usedLlm: false,
          photoUrl,
          candidates: [
            {
              id: `cand-photo-unmatched-${Date.now()}`,
              rawPhrase: hint || 'Meal Photo (configure GEMINI_API_KEY for auto-vision)',
              matchType: 'unmatched',
              confidence: 0,
              displayName: hint || 'Photo Meal',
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
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const visionPrompt = `Analyze this food photo${hint ? ` (user note: "${hint}")` : ''}.
Identify each distinct food item visible on the plate/bowl, estimate its gram weight and macros.
Return ONLY valid JSON: {"items":[{"displayName":string,"quantity":number,"unitLabel":string,"gramWeight":number,"kcal":number,"proteinG":number,"carbsG":number,"fatG":number,"fiberG":number}]}`;

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: visionPrompt },
                { inlineData: { mimeType, data: imageBase64 } },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Gemini Vision error: ${errText}`);
    }

    const json = await resp.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const parsed = JSON.parse(rawText) as { items?: Array<Record<string, unknown>> };

    const candidates = (parsed.items ?? []).map((item, idx) => {
      const name = String(item.displayName ?? 'Food Item');
      const grams = Math.max(1, Number(item.gramWeight ?? 100));
      const lower = name.toLowerCase();

      // Cross-check identified food name against personal DB for consistent macros
      const dbFood = foods.find((f) => {
        const fn = f.name.toLowerCase();
        const aliases: string[] = (f.aliases ?? []).map((a: string) => a.toLowerCase());
        return fn === lower || fn.includes(lower) || lower.includes(fn) || aliases.includes(lower);
      });

      if (dbFood) {
        const factor = grams / 100;
        return {
          id: `cand-vis-db-${Date.now()}-${idx}`,
          rawPhrase: `Detected: ${name}`,
          matchType: 'db_food',
          confidence: 0.88,
          foodId: dbFood.id,
          displayName: dbFood.name,
          quantity: Number(item.quantity ?? 1),
          unitLabel: String(item.unitLabel ?? `${Math.round(grams)}g`),
          gramWeight: grams,
          kcal: Math.round(Number(dbFood.kcal_per_100g) * factor),
          proteinG: Number((Number(dbFood.protein_per_100g) * factor).toFixed(1)),
          carbsG: Number((Number(dbFood.carbs_per_100g) * factor).toFixed(1)),
          fatG: Number((Number(dbFood.fat_per_100g) * factor).toFixed(1)),
          fiberG: Number((Number(dbFood.fiber_per_100g ?? 0) * factor).toFixed(1)),
          saveToLibrary: false,
          photoUrl,
        };
      }

      return {
        id: `cand-vis-llm-${Date.now()}-${idx}`,
        rawPhrase: `Detected: ${name}`,
        matchType: 'llm_estimate',
        confidence: 0.75,
        displayName: name,
        quantity: Number(item.quantity ?? 1),
        unitLabel: String(item.unitLabel ?? 'serving'),
        gramWeight: grams,
        kcal: Math.round(Number(item.kcal ?? 0)),
        proteinG: Number(Number(item.proteinG ?? 0).toFixed(1)),
        carbsG: Number(Number(item.carbsG ?? 0).toFixed(1)),
        fatG: Number(Number(item.fatG ?? 0).toFixed(1)),
        fiberG: Number(Number(item.fiberG ?? 0).toFixed(1)),
        saveToLibrary: true,
        photoUrl,
      };
    });

    return new Response(
      JSON.stringify({ source: 'photo', transcriptOrHint: hint, candidates, usedLlm: true, photoUrl }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
