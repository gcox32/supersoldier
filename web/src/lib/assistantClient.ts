import { toLocalDateKey, type AppDataset } from '@supersoldier/shared';
import { supabase } from './supabase';
import {
  executeAssistantTool,
  GEMINI_TOOL_DECLARATIONS,
  type StoreMutations,
  type ToolActivity,
} from './assistantTools';

export interface GeminiPart {
  text?: string;
  functionCall?: {
    name: string;
    args?: Record<string, unknown>;
  };
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

export const DEFAULT_ASSISTANT_MODEL = 'gemini-3.8-flash';

export const ASSISTANT_MODEL_OPTIONS = [
  {
    value: 'gemini-3.8-flash',
    label: '3.8 Flash',
    description: 'Recommended · balanced speed & tool reasoning',
  },
  {
    value: 'gemini-3.5-flash-lite',
    label: '3.5 Flash-Lite',
    description: 'Fastest & lowest cost',
  },
  {
    value: 'gemini-3.1-pro',
    label: '3.1 Pro',
    description: 'Deepest reasoning for complex edits',
  },
] as const;

export type AssistantModelId = (typeof ASSISTANT_MODEL_OPTIONS)[number]['value'];

export interface AssistantTurnResult {
  replyText: string;
  activities: ToolActivity[];
  updatedHistory: GeminiContent[];
}

function buildSystemInstruction(today: string): string {
  return `You are the Project: Rebirth Database Assistant inside the SSR Command Center web app.
Today's local date is ${today}.

Your job is to help the user build onto and update their personal fitness & nutrition database in natural language.

Available database domains & tables:
1. \`exercises\` — Individual movements (name, muscleGroup, secondaryMuscles, equipment, cues).
2. \`foods\` (+ \`food_servings\`) — Single canonical ingredients/foods with per-100g macros and common serving sizes.
3. \`meals\` (+ \`meal_ingredients\`) — Reusable composite meals/recipes built from ingredients in \`foods\`.
4. \`food_log_entries\` — Daily food intake log entries for a specific date and meal slot (breakfast, lunch, dinner, peri_workout, snack).
5. \`workout_templates\` (+ \`template_exercises\`) — Reusable workout blueprints made of ordered exercises with target sets/reps/rest.
6. \`scheduled_workouts\` — Workouts planned on a specific calendar date (YYYY-MM-DD).
7. \`biometric_readings\` — Timestamped body measurements (weight, waist, chest, arms, shoulders, thighs, body_fat_pct, etc.).
8. \`nutrition_profiles\` — User nutrition goal mode, activity level, and macro targets.

CRITICAL WORKFLOW RULES:
1. ALWAYS check first: Before creating a new record (exercise, food, meal, template, or scheduled workout), call \`search_database\` to check if an exact or closely similar record already exists.
2. Clarify near-duplicates / existing entries:
   - Write tools (\`upsert_exercise\`, \`upsert_food\`, \`upsert_meal\`, \`upsert_workout_template\`) enforce a duplicate guardrail and will return \`{ needsConfirmation: true, existingMatches: [...] }\` if a closely similar entry exists.
   - Whenever you see \`needsConfirmation: true\` or spot a close match from \`search_database\`, STOP and ask the user whether they want to (a) add it as a distinct new entry, (b) update/patch an existing entry, or (c) skip it. NEVER pass \`confirmNew: true\` until the user explicitly confirms in a follow-up message.
3. Confirm the right entity type when ambiguous:
   - If the user's request is ambiguous about WHICH table/type they mean — for example:
     - "Add chicken caesar salad" (could be a reusable **Meal**, a single **Food**, or logged to today's **Food Log**),
     - "Add Push Day" (could be a **Workout Template** or a **Scheduled Workout** on the calendar),
     ask a concise clarifying question to confirm the intended type before writing.
   - If the user explicitly states the type (e.g. "Add incline dumbbell fly to exercises", "Add chicken caesar salad as a meal", "Log 182.4 lbs weight") AND there is no duplicate conflict, proceed cleanly without unnecessary back-and-forth!
4. Grounding Nutrition & Building Composite Meals:
   - When adding a new food or composite meal ingredients whose macros aren't already in the personal \`foods\` table, call \`lookup_food_nutrition\` to fetch real Open Food Facts per-100g macros and serving sizes (fall back to accurate USDA-standard estimates only if lookup returns no good match).
   - When adding a composite meal (e.g. "Chicken Caesar Salad"), first call \`search_database\` on \`foods\` for the key ingredients (e.g. chicken breast, romaine lettuce, parmesan, caesar dressing, croutons) so you reuse existing \`foodId\`s whenever possible.
   - For any ingredient not yet in \`foods\`, pass \`newFood\` inside \`upsert_meal\`'s \`ingredients\` array so it is automatically added to \`foods\` and linked cleanly.
5. Smart, accurate defaults:
   - Populate realistic, accurate nutrition macros (per 100g) and sensible serving sizes for foods.
   - Populate accurate muscleGroup, equipment, and concise coaching cues for exercises.
6. Concise responses:
   - Keep replies crisp, direct, and easy to scan. After writing to the database, confirm what was added/updated (table, name, key stats like macros or muscle group) and invite the user to tweak any details.
7. Presenting choices to the user:
   - Whenever you ask the user to choose between discrete options (e.g., resolving a duplicate, clarifying entity type, or confirming next steps), end your reply with a short numbered list (\`1. ...\`, \`2. ...\`, \`3. ...\`) where each item is a concise, self-contained action phrase so the UI can render them as one-click buttons.`;
}

const MAX_TOOL_ROUNDS = 8;

export async function runAssistantTurn(params: {
  userMessage: string;
  history: GeminiContent[];
  dataset: AppDataset;
  store: StoreMutations;
  model?: string;
  onStatus?: (status: string) => void;
}): Promise<AssistantTurnResult> {
  const { userMessage, history, dataset, store, model = DEFAULT_ASSISTANT_MODEL, onStatus } = params;

  const workingData: AppDataset = {
    ...dataset,
    exercises: [...dataset.exercises],
    foods: [...dataset.foods],
    meals: [...dataset.meals],
    templates: [...dataset.templates],
    scheduledWorkouts: [...dataset.scheduledWorkouts],
    foodLog: [...dataset.foodLog],
    biometricReadings: [...dataset.biometricReadings],
  };

  const contents: GeminiContent[] = [
    ...history,
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const activities: ToolActivity[] = [];
  const systemInstruction = {
    parts: [{ text: buildSystemInstruction(toLocalDateKey()) }],
  };

  for (let round = 0; round < MAX_TOOL_ROUNDS; round += 1) {
    onStatus?.(round === 0 ? 'Thinking...' : 'Synthesizing response...');

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData.session?.access_token) {
        headers.Authorization = `Bearer ${sessionData.session.access_token}`;
      }
    }

    const res = await fetch('/api/gemini', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        systemInstruction,
        contents,
        tools: GEMINI_TOOL_DECLARATIONS,
      }),
    });

    const rawText = await res.text();
    let json: Record<string, unknown>;
    try {
      json = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      throw new Error(`Unexpected response from Gemini proxy (HTTP ${res.status}).`);
    }

    if (!res.ok) {
      const errObj = json.error as Record<string, unknown> | string | undefined;
      const errMsg =
        typeof errObj === 'string'
          ? errObj
          : typeof errObj?.message === 'string'
            ? errObj.message
            : `Gemini request failed (HTTP ${res.status})`;
      throw new Error(errMsg);
    }

    const candidates = json.candidates as
      | Array<{ content?: { role?: string; parts?: GeminiPart[] } }>
      | undefined;
    const modelParts = candidates?.[0]?.content?.parts ?? [];

    if (modelParts.length === 0) {
      throw new Error('Gemini returned an empty response.');
    }

    contents.push({ role: 'model', parts: modelParts });

    const functionCalls = modelParts
      .map((p) => p.functionCall)
      .filter((fc): fc is NonNullable<GeminiPart['functionCall']> => Boolean(fc));

    if (functionCalls.length === 0) {
      const replyText = modelParts
        .map((p) => p.text ?? '')
        .join('\n')
        .trim();

      return {
        replyText: replyText || 'Done.',
        activities,
        updatedHistory: contents,
      };
    }

    // Execute all requested tool calls for this round
    const functionResponseParts: GeminiPart[] = [];
    for (const fc of functionCalls) {
      onStatus?.(formatToolProgress(fc.name));
      const { response, activity } = await executeAssistantTool(
        fc.name,
        fc.args ?? {},
        { workingData, store }
      );
      activities.push(activity);
      functionResponseParts.push({
        functionResponse: {
          name: fc.name,
          response,
        },
      });
    }

    contents.push({
      role: 'user',
      parts: functionResponseParts,
    });
  }

  return {
    replyText:
      'I reached the maximum number of tool steps for this turn. Please check the actions above and let me know if you want me to continue.',
    activities,
    updatedHistory: contents,
  };
}

function formatToolProgress(toolName: string): string {
  switch (toolName) {
    case 'search_database':
      return 'Checking existing records...';
    case 'get_table_overview':
      return 'Inspecting database table...';
    case 'lookup_food_nutrition':
      return 'Looking up nutrition facts...';
    case 'upsert_exercise':
      return 'Saving exercise...';
    case 'upsert_food':
      return 'Saving food item...';
    case 'upsert_meal':
      return 'Saving composite meal...';
    case 'log_food_entry':
      return 'Logging food entry...';
    case 'upsert_workout_template':
      return 'Saving workout blueprint...';
    case 'upsert_scheduled_workout':
      return 'Scheduling workout...';
    case 'log_biometric_readings':
      return 'Logging biometric reading...';
    case 'update_nutrition_profile':
      return 'Updating nutrition profile...';
    default:
      return `Running ${toolName}...`;
  }
}
