import { PainSignal } from "../schemas/campaign";
import { MatchedSignal } from "../schemas/personSignal";

export function classifyPainInText(
  text: string,
  painSignals: PainSignal[],
  foundIn: MatchedSignal["foundIn"]
): MatchedSignal[] {
  const lower = text.toLowerCase();
  const matched: MatchedSignal[] = [];

  for (const signal of painSignals) {
    const phrase = signal.phrase.toLowerCase();
    if (lower.includes(phrase)) {
      matched.push({
        phrase: signal.phrase,
        category: signal.category,
        weight: signal.weight,
        foundIn,
      });
    }
  }

  return matched;
}

export function dedupeMatches(matches: MatchedSignal[]): MatchedSignal[] {
  const seen = new Set<string>();
  return matches.filter((m) => {
    const key = `${m.phrase}:${m.foundIn}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
