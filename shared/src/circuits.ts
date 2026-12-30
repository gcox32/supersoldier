import type { TemplateExercise } from './types';

export interface IndexedTemplateExercise {
  item: TemplateExercise;
  index: number;
  slotLabel: string;
}

export type TemplateBlock =
  | {
      kind: 'single';
      blockNumber: number;
      entry: IndexedTemplateExercise;
    }
  | {
      kind: 'circuit';
      blockNumber: number;
      groupId: string;
      /** 'Superset' when 2 exercises, 'Circuit' when 3+ exercises */
      kindLabel: 'Superset' | 'Circuit';
      entries: IndexedTemplateExercise[];
    };

function letterSuffix(pos: number): string {
  // 0 -> A, 1 -> B, ..., 25 -> Z, 26 -> AA
  let n = pos;
  let result = '';
  do {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return result;
}

/**
 * Groups contiguous TemplateExercise rows sharing a non-empty `circuitGroup`
 * into `circuit` blocks (Superset for 2, Circuit for 3+). Any isolated single
 * exercise (even if it still carries a stale `circuitGroup`) renders as `single`.
 */
export function groupTemplateExercises(exercises: TemplateExercise[]): TemplateBlock[] {
  const blocks: TemplateBlock[] = [];
  let blockNumber = 0;
  let i = 0;

  while (i < exercises.length) {
    const current = exercises[i];
    const groupId = current.circuitGroup?.trim() || null;

    if (groupId) {
      let j = i + 1;
      while (j < exercises.length && (exercises[j].circuitGroup?.trim() || null) === groupId) {
        j += 1;
      }
      const runLength = j - i;
      if (runLength >= 2) {
        blockNumber += 1;
        const entries: IndexedTemplateExercise[] = [];
        for (let k = i; k < j; k += 1) {
          entries.push({
            item: exercises[k],
            index: k,
            slotLabel: `${blockNumber}${letterSuffix(k - i)}`,
          });
        }
        blocks.push({
          kind: 'circuit',
          blockNumber,
          groupId,
          kindLabel: runLength === 2 ? 'Superset' : 'Circuit',
          entries,
        });
        i = j;
        continue;
      }
    }

    blockNumber += 1;
    blocks.push({
      kind: 'single',
      blockNumber,
      entry: {
        item: current,
        index: i,
        slotLabel: `${blockNumber}`,
      },
    });
    i += 1;
  }

  return blocks;
}

/**
 * Normalizes `orderIndex` and strips `circuitGroup` from any isolated single
 * exercise whose contiguous group has fewer than 2 members.
 */
export function normalizeTemplateExercises(exercises: TemplateExercise[]): TemplateExercise[] {
  const result = exercises.map((te, idx) => ({
    ...te,
    orderIndex: idx,
    circuitGroup: te.circuitGroup?.trim() || null,
  }));

  let i = 0;
  while (i < result.length) {
    const gid = result[i].circuitGroup;
    if (!gid) {
      i += 1;
      continue;
    }
    let j = i + 1;
    while (j < result.length && result[j].circuitGroup === gid) {
      j += 1;
    }
    if (j - i < 2) {
      result[i].circuitGroup = null;
    }
    i = j;
  }

  return result;
}

export function countTemplateCircuits(exercises: TemplateExercise[]): {
  supersets: number;
  circuits: number;
  totalGroups: number;
} {
  let supersets = 0;
  let circuits = 0;
  for (const block of groupTemplateExercises(exercises)) {
    if (block.kind === 'circuit') {
      if (block.kindLabel === 'Superset') supersets += 1;
      else circuits += 1;
    }
  }
  return { supersets, circuits, totalGroups: supersets + circuits };
}

export function createCircuitGroupId(): string {
  return `cg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
