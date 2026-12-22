import { type Decision, decide } from './decide';
import { coreName, isTooGeneric, legalName } from './names';
import { searchRegister } from './register';
import type { Licence, OurPharmacy } from './types';

export type Outcome =
  | Exclude<Decision, { kind: 'none' }>
  | { kind: 'not-found'; capped: boolean }
  | { kind: 'skipped'; reason: string }
  | { kind: 'failed' };

const RESULT_CAP = 10;

// The full name first gives fewer, closer hits; the core name is the fallback.
function searchQueries(name: string): string[] {
  const full = legalName(name);
  const core = coreName(name);

  return full === core ? [core] : [full, core];
}

export async function checkPharmacy(pharmacy: OurPharmacy): Promise<Outcome> {
  if (isTooGeneric(pharmacy.name)) return { kind: 'skipped', reason: 'name too generic' };

  const queries = searchQueries(pharmacy.name);
  const seen: Licence[] = [];
  let capped = false;

  for (const query of queries) {
    const found = await searchRegister(query);
    if (!found) return { kind: 'failed' };

    seen.push(...found);
    capped ||= found.length >= RESULT_CAP;

    const decision = decide(pharmacy, seen);
    const isLastQuery = query === queries.at(-1);

    if (decision.kind === 'matched' || decision.kind === 'ambiguous') return decision;
    if (decision.kind === 'region-only' && isLastQuery) return decision;
  }

  const decision = decide(pharmacy, seen);

  return decision.kind === 'none' ? { kind: 'not-found', capped } : decision;
}
