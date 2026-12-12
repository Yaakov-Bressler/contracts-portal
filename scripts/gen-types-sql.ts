// Generates supabase/contract_types.sql from src/taxonomy.ts: node scripts/gen-types-sql.ts
import { writeFileSync } from 'node:fs';
import { TAXONOMY, REQUIRED_TYPES, TYPE_FIELDS } from '../src/taxonomy.ts';
const q = (s: string) => `'${s.replace(/'/g, "''")}'`;
const rows = TAXONOMY.flatMap((g) => g.types.map((t) => `(${q(t)}, ${q(g.group)}, ${REQUIRED_TYPES.includes(t)}, ARRAY[${(TYPE_FIELDS[t] ?? []).map(q).join(', ')}]::text[])`));
writeFileSync('supabase/contract_types.sql', `-- Contract groups and types. Generated from src/taxonomy.ts.\ninsert into contract_types (name, group_name, required, fields) values\n${rows.join(',\n')}\non conflict (name) do update set group_name = excluded.group_name, required = excluded.required, fields = excluded.fields;\n`);
