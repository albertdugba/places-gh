import { z } from '@hono/zod-openapi';

export const COMMON_HELP =
  'Combine with `near=lat,lng` (closest first), `q` (name search), and area filters ' +
  '(`region`, `district`, `locality`, `neighbourhood`).';

export const describe = (...lines: string[]) => [...lines, '', COMMON_HELP].join('\n');

// A comma-separated list of known keys, such as `police,fire`.
export const listOf = (allowed: readonly string[], what: string) =>
  z.string().regex(new RegExp(`^(${allowed.join('|')})(,(${allowed.join('|')}))*$`), `unknown ${what}`);

export const splitList = (value: string) => value.split(',');

export function categoriesOf<T extends Record<string, string>>(types: T, value: string | undefined) {
  return value ? { categories: splitList(value).map((key) => types[key as keyof T]!) } : {};
}

export const nonEmptyKeys = <T extends string>(list: T[]) => list as [T, ...T[]];
