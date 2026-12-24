export type Institution = {
  slug: string;
  name: string;
  type: string;
  logo: string;
  aliases: string[];
  ussd?: string;
  swift?: string;
};

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const wholeWord = (haystack: string, needle: string) =>
  new RegExp(`(^| )${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( |$)`).test(haystack);

export function createInstitutionMatcher(institutions: Institution[]) {
  const matchers = institutions
    .flatMap((inst) => inst.aliases.map((a) => ({ alias: norm(a), len: norm(a).length, inst })))
    .sort((a, b) => b.len - a.len);

  return (brand: string | null, operator: string | null, name: string): Institution | null => {
    const fields = [brand, operator].filter(Boolean).map((f) => norm(f as string));
    const nameNorm = norm(name);
    for (const m of matchers) {
      if (fields.some((f) => wholeWord(f, m.alias))) return m.inst;
      if (m.len >= 6 && wholeWord(nameNorm, m.alias)) return m.inst;
    }
    return null;
  };
}
