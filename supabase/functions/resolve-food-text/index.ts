// Supabase Edge Function: resolve-food-text
// Flow: Transcript -> Parse clauses -> Match personal DB (meals/foods) first -> Gemini LLM fallback for unknowns
// Deploy: supabase functions deploy resolve-food-text
// Secret: supabase secrets set GEMINI_API_KEY=your_key

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ResolvedCandidate {
  id: string;
  rawPhrase: string;
  matchType: 'db_food' | 'db_meal' | 'llm_estimate' | 'unmatched';
  confidence: number;
  foodId?: string | null;
  mealId?: string | null;
  displayName: string;
  quantity: number;
  unitLabel: string;
  gramWeight: number;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fiberG: number;
  saveToLibrary: boolean;
  suggestedAliases?: string[];
}

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, half: 0.5, quarter: 0.25,
};

function parseQtyAndClause(raw: string): { qty: number; unitHint: string | null; rest: string } {
  const cleaned = raw.trim().replace(/^(i had|i ate|ate|had|my|some)\s+/i, '');
  const tokens = cleaned.split(/\s+/);
  if (tokens.length === 0) return { qty: 1, unitHint: null, rest: '' };

  let qty = 1;
  let idx = 0;
  const first = tokens[0].toLowerCase();
  if (/^\d+(\.\d+)?$/.test(first)) {
    qty = parseFloat(first);
    idx = 1;
  } else if (/^\d+\/\d+$/.test(first)) {
    const [n, d] = first.split('/').map(Number);
    qty = d > 0 ? n / d : 1;
    idx = 1;
  } else if (NUMBER_WORDS[first] != null) {
    qty = NUMBER_WORDS[first];
    idx = 1;
  }

  let unitHint: string | null = null;
  const units = ['oz', 'ounces', 'ounce', 'g', 'grams', 'gram', 'lb', 'lbs', 'scoop', 'scoops', 'cup', 'cups', 'tbsp', 'tablespoon', 'tablespoons', 'tsp', 'slice', 'slices', 'can', 'fillet', 'medium', 'large', 'serving', 'servings'];
  if (idx < tokens.length && units.includes(tokens[idx].toLowerCase())) {
    unitHint = tokens[idx].toLowerCase();
    idx += 1;
    if (idx < tokens.length && tokens[idx].toLowerCase() === 'of') idx += 1;
  }

  return { qty, unitHint, rest: tokens.slice(idx).join(' ').trim() || cleaned };
}

const MATCH_STOPWORDS = new Set(['of', 'the', 'a', 'an', 'in', 'from', 'my', 'some', 'with', 'and']);

function normalizeMatchText(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim();
}

function stripParentheticals(text: string): string {
  return text.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
}

function singularizeToken(token: string): string {
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

function tokenizeForMatch(text: string): string[] {
  const norm = normalizeMatchText(text);
  if (!norm) return [];
  const raw = norm.split(/\s+/).filter((t) => t.length >= 2 && !MATCH_STOPWORDS.has(t));
  return Array.from(new Set(raw.map(singularizeToken)));
}

function scoreSingleTarget(
  phraseNorm: string,
  phraseTokens: string[],
  targetRaw: string,
  isMeal: boolean
): number {
  const targetNorm = normalizeMatchText(targetRaw);
  if (!phraseNorm || !targetNorm) return 0;
  if (phraseNorm === targetNorm) return 1.0;

  const targetTokens = tokenizeForMatch(targetRaw);
  if (phraseTokens.length === 0 || targetTokens.length === 0) return 0;

  const targetSet = new Set(targetTokens);
  const hits = phraseTokens.filter((t) => targetSet.has(t)).length;
  if (hits === 0) return 0;

  const precision = hits / phraseTokens.length;
  const recall = hits / targetTokens.length;
  const f1 = (2 * precision * recall) / (precision + recall);

  if (precision === 1 && recall === 1) return 0.96;

  if (isMeal) {
    return precision >= 0.75 && recall >= 0.6 && f1 >= 0.75 ? f1 * 0.9 : 0;
  }
  return precision >= 0.66 && f1 >= 0.72 ? f1 * 0.9 : 0;
}

function scoreNameMatch(phrase: string, name: string, aliases: string[] = [], isMeal = false): number {
  const phraseNorm = normalizeMatchText(phrase);
  const phraseTokens = tokenizeForMatch(phrase);
  if (!phraseNorm || phraseTokens.length === 0) return 0;

  const baseName = stripParentheticals(name);
  const targets = baseName && baseName !== name ? [name, baseName, ...aliases] : [name, ...aliases];

  let best = 0;
  for (const target of targets) {
    const score = scoreSingleTarget(phraseNorm, phraseTokens, target, isMeal);
    if (score > best) best = score;
  }
  return best;
}

function resolveGrams(qty: number, unitHint: string | null, servings: Array<{ label: string; gram_weight: number; is_default: boolean }>): { grams: number; unitLabel: string } {
  if (unitHint === 'g' || unitHint === 'gram' || unitHint === 'grams') return { grams: qty, unitLabel: 'g' };
  if (unitHint === 'oz' || unitHint === 'ounce' || unitHint === 'ounces') return { grams: qty * 28.3495, unitLabel: 'oz' };
  if (unitHint === 'lb' || unitHint === 'lbs') return { grams: qty * 453.592, unitLabel: 'lb' };

  if (unitHint) {
    const singular = unitHint.replace(/s$/, '');
    const matched = servings.find((s) => s.label.toLowerCase().includes(singular));
    if (matched) return { grams: qty * Number(matched.gram_weight), unitLabel: matched.label };
  }
  const def = servings.find((s) => s.is_default) ?? servings[0];
  if (def) return { grams: qty * Number(def.gram_weight), unitLabel: def.label };
  return { grams: qty * 100, unitLabel: '100g' };
}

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

    const { transcript } = (await req.json()) as { transcript?: string };
    const text = (transcript ?? '').trim();
    if (!text) {
      return new Response(JSON.stringify({ error: 'transcript is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 1. Load personal foods, servings, and meals
    const [foodsRes, servingsRes, mealsRes, mealIngRes] = await Promise.all([
      supabase.from('foods').select('*'),
      supabase.from('food_servings').select('*'),
      supabase.from('meals').select('*'),
      supabase.from('meal_ingredients').select('*'),
    ]);

    const foods = foodsRes.data ?? [];
    const servingsByFood = new Map<string, Array<{ label: string; gram_weight: number; is_default: boolean }>>();
    for (const s of servingsRes.data ?? []) {
      const list = servingsByFood.get(s.food_id) ?? [];
      list.push(s);
      servingsByFood.set(s.food_id, list);
    }
    const foodsById = new Map(foods.map((f) => [f.id, f]));
    const meals = mealsRes.data ?? [];
    const ingsByMeal = new Map<string, Array<{ food_id: string; gram_weight: number }>>();
    for (const i of mealIngRes.data ?? []) {
      const list = ingsByMeal.get(i.meal_id) ?? [];
      list.push(i);
      ingsByMeal.set(i.meal_id, list);
    }

    // 2. Segment transcript and match DB first
    const clauses = text
      .split(/\s*(?:,|;|\+|\n|\band\b|\bwith\b)\s*/i)
      .map((s) => s.trim())
      .filter(Boolean);

    const candidates: ResolvedCandidate[] = [];
    const unmatchedPhrases: string[] = [];

    for (const [idx, clause] of clauses.entries()) {
      const { qty, unitHint, rest } = parseQtyAndClause(clause);

      // Score saved meals
      let bestMeal: { meal: (typeof meals)[number]; score: number } | null = null;
      for (const m of meals) {
        const s = scoreNameMatch(rest, m.name, [], true);
        if (s >= 0.72 && (!bestMeal || s > bestMeal.score)) {
          bestMeal = { meal: m, score: s };
        }
      }

      // Score foods (name & aliases)
      let bestFood: { food: (typeof foods)[number]; score: number } | null = null;
      for (const fd of foods) {
        const aliases: string[] = fd.aliases ?? [];
        const s = scoreNameMatch(rest, fd.name, aliases, false);
        if (s >= 0.65 && (!bestFood || s > bestFood.score)) {
          bestFood = { food: fd, score: s };
        }
      }

      if (bestMeal && (!bestFood || bestMeal.score >= bestFood.score)) {
        const matchedMeal = bestMeal.meal;
        const ings = ingsByMeal.get(matchedMeal.id) ?? [];
        const scale = qty / Math.max(0.1, Number(matchedMeal.servings_yield ?? 1));
        let kcal = 0, p = 0, c = 0, f = 0, fib = 0, g = 0;
        for (const ing of ings) {
          const food = foodsById.get(ing.food_id);
          if (!food) continue;
          const gw = Number(ing.gram_weight) * scale;
          const factor = gw / 100;
          kcal += Number(food.kcal_per_100g) * factor;
          p += Number(food.protein_per_100g) * factor;
          c += Number(food.carbs_per_100g) * factor;
          f += Number(food.fat_per_100g) * factor;
          fib += Number(food.fiber_per_100g ?? 0) * factor;
          g += gw;
        }
        candidates.push({
          id: `cand-meal-${Date.now()}-${idx}`,
          rawPhrase: clause,
          matchType: 'db_meal',
          confidence: Number(bestMeal.score.toFixed(2)),
          mealId: matchedMeal.id,
          displayName: matchedMeal.name,
          quantity: qty,
          unitLabel: qty === 1 ? 'serving' : 'servings',
          gramWeight: Math.round(g),
          kcal: Math.round(kcal),
          proteinG: Number(p.toFixed(1)),
          carbsG: Number(c.toFixed(1)),
          fatG: Number(f.toFixed(1)),
          fiberG: Number(fib.toFixed(1)),
          saveToLibrary: false,
        });
        continue;
      }

      if (bestFood) {
        const matchedFood = bestFood.food;
        const { grams, unitLabel } = resolveGrams(qty, unitHint, servingsByFood.get(matchedFood.id) ?? []);
        const factor = grams / 100;
        candidates.push({
          id: `cand-food-${Date.now()}-${idx}`,
          rawPhrase: clause,
          matchType: 'db_food',
          confidence: Number(bestFood.score.toFixed(2)),
          foodId: matchedFood.id,
          displayName: matchedFood.name,
          quantity: qty,
          unitLabel,
          gramWeight: Number(grams.toFixed(1)),
          kcal: Math.round(Number(matchedFood.kcal_per_100g) * factor),
          proteinG: Number((Number(matchedFood.protein_per_100g) * factor).toFixed(1)),
          carbsG: Number((Number(matchedFood.carbs_per_100g) * factor).toFixed(1)),
          fatG: Number((Number(matchedFood.fat_per_100g) * factor).toFixed(1)),
          fiberG: Number((Number(matchedFood.fiber_per_100g ?? 0) * factor).toFixed(1)),
          saveToLibrary: false,
        });
        continue;
      }

      unmatchedPhrases.push(clause);
    }

    // 3. LLM Fallback for unmatched phrases via Gemini
    let usedLlm = false;
    let llmSuggestedMealName: string | null = null;
    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-3.8-flash';
    let llmResolvedCount = 0;

    if (unmatchedPhrases.length > 0 && geminiKey) {
      const alreadyMatched = candidates.map((c) => `${c.displayName} (from "${c.rawPhrase}")`);
      const prompt = `You are a nutrition parser. For each unmatched food phrase below, estimate accurate nutrition values.
Important: Some parts of the full meal may ALREADY be matched from the user's personal DB (listed under "Already matched"). Do NOT double-count already-matched ingredients or separately listed unmatched toppings/sides inside a bowl/combo base—estimate only the portion represented by each unmatched phrase.
Also include a concise 2-5 word "mealName" summarizing the overall meal if the full transcript contains multiple items (otherwise null).
Return ONLY valid JSON matching: {"mealName":string|null,"items":[{"rawPhrase":string,"displayName":string,"quantity":number,"unitLabel":string,"gramWeight":number,"kcal":number,"proteinG":number,"carbsG":number,"fatG":number,"fiberG":number}]}
Full transcript: ${JSON.stringify(text)}
Already matched from DB: ${JSON.stringify(alreadyMatched)}
Unmatched phrases to estimate: ${JSON.stringify(unmatchedPhrases)}`;

      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );

        if (resp.ok) {
          const json = await resp.json();
          const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
          const parsed = JSON.parse(rawText) as {
            mealName?: string | null;
            items?: Array<Record<string, unknown>>;
          };
          if (typeof parsed.mealName === 'string' && parsed.mealName.trim()) {
            llmSuggestedMealName = parsed.mealName.trim();
          }
          const items = Array.isArray(parsed.items) ? parsed.items : [];
          for (const [idx, item] of items.entries()) {
            candidates.push({
              id: `cand-llm-${Date.now()}-${idx}`,
              rawPhrase: String(item.rawPhrase ?? unmatchedPhrases[idx] ?? ''),
              matchType: 'llm_estimate',
              confidence: 0.78,
              displayName: String(item.displayName ?? item.rawPhrase ?? 'Estimated Food'),
              quantity: Number(item.quantity ?? 1),
              unitLabel: String(item.unitLabel ?? 'serving'),
              gramWeight: Number(item.gramWeight ?? 100),
              kcal: Math.round(Number(item.kcal ?? 0)),
              proteinG: Number(Number(item.proteinG ?? 0).toFixed(1)),
              carbsG: Number(Number(item.carbsG ?? 0).toFixed(1)),
              fatG: Number(Number(item.fatG ?? 0).toFixed(1)),
              fiberG: Number(Number(item.fiberG ?? 0).toFixed(1)),
              saveToLibrary: true,
            });
            llmResolvedCount += 1;
          }
          if (llmResolvedCount > 0) {
            usedLlm = true;
          }
        } else {
          console.error('Gemini resolve-food-text HTTP error:', resp.status, await resp.text());
        }
      } catch (llmErr) {
        console.error('Gemini resolve-food-text exception:', llmErr);
      }
    }

    // Always emit editable unmatched candidates if LLM wasn't configured or failed to return items
    if (unmatchedPhrases.length > 0 && llmResolvedCount === 0) {
      for (const [idx, phrase] of unmatchedPhrases.entries()) {
        candidates.push({
          id: `cand-unmatched-${Date.now()}-${idx}`,
          rawPhrase: phrase,
          matchType: 'unmatched',
          confidence: 0,
          displayName: phrase,
          quantity: 1,
          unitLabel: 'serving',
          gramWeight: 100,
          kcal: 0,
          proteinG: 0,
          carbsG: 0,
          fatG: 0,
          fiberG: 0,
          saveToLibrary: true,
        });
      }
    }

    let suggestedMealName: string | null = llmSuggestedMealName;
    if (!suggestedMealName && candidates.length >= 2) {
      const labels = Array.from(
        new Set(
          candidates
            .map((c) =>
              (c.displayName || c.rawPhrase)
                .replace(/\s*\([^)]*\)\s*/g, ' ')
                .replace(/\s+/g, ' ')
                .trim()
            )
            .filter(Boolean)
        )
      );
      if (labels.length === 2) suggestedMealName = `${labels[0]} & ${labels[1]}`;
      else if (labels.length === 3) suggestedMealName = `${labels[0]}, ${labels[1]} & ${labels[2]}`;
      else if (labels.length > 3) suggestedMealName = `${labels[0]}, ${labels[1]} + ${labels.length - 2} more`;
    }

    return new Response(
      JSON.stringify({
        source: 'dictate',
        transcriptOrHint: text,
        candidates,
        usedLlm,
        suggestedMealName,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
