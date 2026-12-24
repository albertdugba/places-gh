import { createDb } from '@placesgh/db';
import { sql } from 'drizzle-orm';
import rawInstitutions from './data/financial-institutions.json' with { type: 'json' };
import { createInstitutionMatcher, type Institution } from './sources/match-institution';

const apply = process.argv.includes('--apply');

const matchInstitution = createInstitutionMatcher(rawInstitutions as Institution[]);

const { db, close } = createDb(process.env.DATABASE_URL!, { max: 2, statementTimeoutMs: 120_000 });

type Row = {
  id: string;
  name: string;
  category: string;
  brand: string | null;
  operator: string | null;
};

async function main() {
  const rows = (await db.execute(sql`
      select id, name, category, attributes ->> 'brand' as brand, attributes ->> 'operator' as operator
      from places
      where category like 'finance.%' and status = 'active'
    `)) as unknown as Row[];

  const byType: Record<string, number> = {};
  let matched = 0;

  for (const row of rows) {
    const inst = matchInstitution(row.brand, row.operator, row.name);
    if (!inst) continue;
    matched++;
    byType[inst.type] = (byType[inst.type] ?? 0) + 1;

    const payload = {
      institution: {
        slug: inst.slug,
        name: inst.name,
        type: inst.type,
        logo: inst.logo,
        ...(inst.ussd ? { ussd: inst.ussd } : {}),
        ...(inst.swift ? { swift: inst.swift } : {}),
      },
    };

    if (apply) {
      await db.execute(
        sql`update places set attributes = attributes || ${JSON.stringify(payload)}::jsonb where id = ${row.id}`,
      );
    }
  }

  const summary = Object.entries(byType)
    .map(([type, n]) => `${type} ${n}`)
    .join(', ');
  console.log(
    `${matched} of ${rows.length} finance places matched an institution${apply ? ' and were updated' : ' (dry run)'}` +
      `${summary ? ` — ${summary}` : ''}.${apply ? '' : ' Re-run with --apply to write them.'}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => close());
