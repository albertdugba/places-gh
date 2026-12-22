// Saves real API responses as the example for each collection in the docs.
// Start the API first, then: pnpm --filter @placesgh/api examples
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Example = { id: string; name: string; near?: string };

const API = process.env.EXAMPLES_API_URL ?? 'http://localhost:3000';

const OUTPUT = join(import.meta.dirname, '../src/modules/collections/examples.json');

const ACCRA_MALL = '5.6216,-0.1735';

// Each example is a well-known place; `near` gives it a real distance_m.
const EXAMPLES: Record<string, Example> = {
  schools: { id: 'gh_pl_ye3vf4rk7j2g', name: 'Prempeh College' },
  churches: { id: 'gh_pl_jykfcjwm9pnp', name: 'Wesley Methodist Cathedral' },
  mosques: { id: 'gh_pl_8jc3wep7yh59', name: 'Central Mosque', near: '9.4008,-0.8393' },
  banks: { id: 'gh_pl_2s47pjy9tbr1', name: 'Ecobank' },
  atms: { id: 'gh_pl_5tmvp1p33xh4', name: 'Absa ATM', near: ACCRA_MALL },
  hospitals: { id: 'gh_pl_jcxb392b38zb', name: 'Komfo Anokye Teaching Hospital', near: '6.692,-1.623' },
  clinics: { id: 'gh_pl_3sv28nzmndtr', name: 'Pong-Tamale CHPS Clinic' },
  pharmacies: { id: 'gh_pl_tmttb458qgjd', name: 'Jinlet Pharmacy', near: ACCRA_MALL },
  emergency: { id: 'gh_pl_wb8jx2sekpmt', name: 'Airport Police Station', near: '5.6037,-0.187' },
  government: { id: 'gh_pl_5hyd3zvj34wb', name: 'Passport Head Office' },
  courts: { id: 'gh_pl_nrade23r1w2b', name: 'Supreme Court of Ghana' },
  tourism: { id: 'gh_pl_fmnsdj604trr', name: 'Cape Coast Castle' },
  telecom: { id: 'gh_pl_1y27g2vsp32p', name: 'MTN Service Centre' },
  markets: { id: 'gh_pl_hak1jqkpeh7w', name: 'Kejetia' },
};

async function fetchExample({ id, name, near }: Example) {
  const params = new URLSearchParams({ q: name, limit: '50', ...(near && { near }) });
  const response = await fetch(`${API}/v1/places?${params}`);

  if (!response.ok) throw new Error(`${name}: ${response.status} ${await response.text()}`);

  const { data } = (await response.json()) as { data: { id: string }[] };
  const place = data.find((candidate) => candidate.id === id);

  if (!place) throw new Error(`${name} (${id}) is not in the results any more; pick another place.`);

  return place;
}

const entries = await Promise.all(
  Object.entries(EXAMPLES).map(async ([key, example]) => [key, await fetchExample(example)] as const),
);

writeFileSync(OUTPUT, `${JSON.stringify(Object.fromEntries(entries), null, 2)}\n`);
console.log(`Saved ${entries.length} examples to ${OUTPUT}`);
