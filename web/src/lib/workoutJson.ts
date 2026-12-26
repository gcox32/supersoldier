import {
  EQUIPMENT_LABELS,
  MUSCLE_GROUP_LABELS,
  type EquipmentType,
  type Exercise,
  type MuscleGroup,
  type TemplateExercise,
  type WorkoutTemplate,
} from '@supersoldier/shared';

const MUSCLE_GROUPS = Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[];
const EQUIPMENT_TYPES = Object.keys(EQUIPMENT_LABELS) as EquipmentType[];

export interface ParsedWorkoutDraft {
  template: WorkoutTemplate;
  newExercises: Exercise[];
}

export type ParseWorkoutJsonResult =
  | { ok: true; draft: ParsedWorkoutDraft }
  | { ok: false; errors: string[] };

export const SAMPLE_WORKOUT_JSON = JSON.stringify(
  {
    name: 'Upper Body Power',
    codename: 'UPPER // POWER',
    focus: 'Chest / Back / Shoulders',
    description: 'Heavy compound pressing and pulling with arm finishers.',
    exercises: [
      {
        name: 'Incline Dumbbell Press',
        targetSets: 4,
        targetReps: '8-10',
        restSeconds: 120,
      },
      {
        name: 'Weighted Pull-Up',
        targetSets: 4,
        targetReps: '6-10',
        restSeconds: 120,
      },
      {
        name: 'Standing Overhead Press',
        targetSets: 3,
        targetReps: '6-8',
        restSeconds: 120,
      },
      {
        name: 'Cable Lateral Raise',
        targetSets: 4,
        targetReps: '12-15',
        restSeconds: 60,
      },
    ],
  },
  null,
  2
);

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return null;
}

function readOptionalString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string') {
      return val.trim();
    }
  }
  return '';
}

function readNumber(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      return val;
    }
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return null;
}

function parseMuscleGroup(raw: string | null): MuscleGroup {
  if (!raw) return 'full_body';
  const normalized = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (MUSCLE_GROUPS.includes(normalized as MuscleGroup)) {
    return normalized as MuscleGroup;
  }
  return 'full_body';
}

function parseEquipment(raw: string | null): EquipmentType {
  if (!raw) return 'other';
  const normalized = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (EQUIPMENT_TYPES.includes(normalized as EquipmentType)) {
    return normalized as EquipmentType;
  }
  return 'other';
}

export function parseWorkoutJsonPayload(
  rawJson: string,
  existingExercises: Exercise[]
): ParseWorkoutJsonResult {
  const trimmed = rawJson.trim();
  if (!trimmed) {
    return { ok: false, errors: ['Paste a JSON payload to parse.'] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Syntax error';
    return { ok: false, errors: [`Invalid JSON: ${message}`] };
  }

  if (!isRecord(parsed)) {
    return {
      ok: false,
      errors: ['JSON root must be an object describing a workout (e.g. { "name": "...", "exercises": [...] }).'],
    };
  }

  // Unwrap optional { workout: { ... } } or { template: { ... } } envelope
  const root: Record<string, unknown> = isRecord(parsed.workout)
    ? parsed.workout
    : isRecord(parsed.template)
      ? parsed.template
      : parsed;

  const errors: string[] = [];

  const name = readString(root, ['name', 'title']);
  if (!name) {
    errors.push('Missing required "name" field (non-empty string).');
  }

  const codename = readOptionalString(root, ['codename', 'tag', 'label']);
  const focus = readOptionalString(root, ['focus', 'muscleFocus', 'muscle_focus']);
  const description = readOptionalString(root, ['description', 'summary', 'notes']);

  const rawExercises = root.exercises ?? root.items ?? root.movements;
  if (rawExercises !== undefined && !Array.isArray(rawExercises)) {
    errors.push('"exercises" must be an array.');
  }

  const now = new Date().toISOString();
  const stamp = Date.now();
  const templateId = `tpl-${stamp}-${Math.random().toString(36).slice(2, 5)}`;

  const existingById = new Map(existingExercises.map((ex) => [ex.id, ex]));
  const existingByName = new Map(existingExercises.map((ex) => [normalizeName(ex.name), ex]));
  const createdByName = new Map<string, Exercise>();
  const newExercises: Exercise[] = [];
  const templateExercises: TemplateExercise[] = [];

  if (Array.isArray(rawExercises)) {
    rawExercises.forEach((entry, idx) => {
      if (!isRecord(entry)) {
        errors.push(`Exercise #${idx + 1} must be a JSON object.`);
        return;
      }

      const rawExerciseId = readString(entry, ['exerciseId', 'exercise_id']);
      const rawName = readString(entry, ['name', 'exerciseName', 'exercise_name', 'exercise']);

      let matched: Exercise | undefined;
      if (rawExerciseId) {
        matched = existingById.get(rawExerciseId);
      }
      if (!matched && rawName) {
        const key = normalizeName(rawName);
        matched = existingByName.get(key) ?? createdByName.get(key);
      }

      if (!matched) {
        if (rawName) {
          const created: Exercise = {
            id: `ex-${stamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            name: rawName,
            muscleGroup: parseMuscleGroup(readString(entry, ['muscleGroup', 'muscle_group'])),
            equipment: parseEquipment(readString(entry, ['equipment'])),
            cues: readOptionalString(entry, ['cues']),
            createdAt: now,
            updatedAt: now,
          };
          createdByName.set(normalizeName(rawName), created);
          newExercises.push(created);
          matched = created;
        } else if (rawExerciseId) {
          errors.push(
            `Exercise #${idx + 1}: unknown exerciseId "${rawExerciseId}". Provide a valid exerciseId or include a "name" to create it.`
          );
          return;
        } else {
          errors.push(`Exercise #${idx + 1}: missing "exerciseId" or "name".`);
          return;
        }
      }

      const rawSets = readNumber(entry, ['targetSets', 'target_sets', 'sets']);
      const targetSets = rawSets !== null ? Math.max(1, Math.min(20, Math.round(rawSets))) : 3;

      const rawRepsVal = entry.targetReps ?? entry.target_reps ?? entry.reps;
      const targetReps =
        typeof rawRepsVal === 'string' && rawRepsVal.trim() !== ''
          ? rawRepsVal.trim()
          : typeof rawRepsVal === 'number' && Number.isFinite(rawRepsVal)
            ? String(rawRepsVal)
            : '8-12';

      const rawRest = readNumber(entry, ['restSeconds', 'rest_seconds', 'rest']);
      const restSeconds = rawRest !== null ? Math.max(0, Math.round(rawRest)) : 90;

      const notes = readString(entry, ['notes', 'note']);

      templateExercises.push({
        id: `te-${stamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        templateId,
        exerciseId: matched.id,
        orderIndex: templateExercises.length,
        targetSets,
        targetReps,
        restSeconds,
        notes: notes ?? null,
      });
    });
  }

  if (errors.length > 0 || !name) {
    return { ok: false, errors };
  }

  const template: WorkoutTemplate = {
    id: templateId,
    name,
    codename: codename || 'CUSTOM',
    description,
    focus: focus || 'Full Body',
    exercises: templateExercises,
    createdAt: now,
  };

  return {
    ok: true,
    draft: {
      template,
      newExercises,
    },
  };
}
