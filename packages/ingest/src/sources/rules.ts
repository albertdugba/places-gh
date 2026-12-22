// Small lookup helpers for the classifiers, so each one reads as a table.
import type { Tags } from './osm-records';

// A tag value to a category. Only the table's own keys count, so a tag value
// such as "constructor" can't reach an object's built-in properties.
export function lookup<T>(table: Record<string, T>, key: string | undefined): T | undefined {
  return key !== undefined && Object.hasOwn(table, key) ? table[key] : undefined;
}

export type NameRule = { category: string; test: RegExp };

// Rules run most specific first; the first whose pattern fits the name wins.
export const firstNameMatch = (rules: NameRule[], name: string) =>
  rules.find((rule) => rule.test.test(name))?.category ?? null;

// [tag, values, category]: the first rule whose tag has one of its values wins.
export type TagRule = [tag: string, values: string[], category: string];

export function firstTagMatch(rules: TagRule[], tags: Tags) {
  const rule = rules.find(([tag, values]) => {
    const value = tags[tag];
    return value !== undefined && values.includes(value);
  });

  return rule?.[2] ?? null;
}
