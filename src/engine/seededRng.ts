/**
 * Pure seeded pseudo-random number generator (Mulberry32)
 * Allows deterministic replay of simulation stories with the same seed.
 */
export interface SeededRngState {
  seed: number;
}

export function nextRandom(state: SeededRngState): { value: number; nextState: SeededRngState } {
  let t = (state.seed + 0x6d2b79f5) | 0;
  const nextSeed = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return {
    value,
    nextState: { seed: nextSeed },
  };
}

export function randomFloatFromSeed(seed: number): { value: number; nextSeed: number } {
  const res = nextRandom({ seed });
  return { value: res.value, nextSeed: res.nextState.seed };
}

export function pickFromArray<T>(items: readonly T[], randValue: number): T | undefined {
  if (items.length === 0) return undefined;
  const idx = Math.min(items.length - 1, Math.max(0, Math.floor(randValue * items.length)));
  return items[idx];
}

export function pickWeighted<T>(
  entries: Array<{ item: T; weight: number }>,
  randValue: number
): T | undefined {
  if (entries.length === 0) return undefined;
  const total = entries.reduce((sum, e) => sum + Math.max(0, e.weight), 0);
  if (total <= 0) {
    return entries[0].item;
  }
  let target = randValue * total;
  for (const entry of entries) {
    const w = Math.max(0, entry.weight);
    if (target <= w) {
      return entry.item;
    }
    target -= w;
  }
  return entries[entries.length - 1].item;
}
