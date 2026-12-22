const LEGAL_WORDS = /\b(LTD|LIMITED|CO|COMPANY|PLC|GH|GHANA|ENTERPRISES?|VENTURES?|THE)\b/g;
const TRADE_WORDS =
  /\b(PHARMACY|PHARMACIES|PHARMA|PHARMACEUTICALS?|CHEMISTS?|CHEMICALS?|DRUG ?STORE|HEALTH ?CARE|MEDICAL STORES?)\b/g;

const MIN_CORE_LENGTH = 3;

const collapseSpaces = (text: string) => text.replace(/\s+/g, ' ').trim();

export const clean = (text: string) =>
  collapseSpaces(
    text
      .toUpperCase()
      .replace(/&/g, ' AND ')
      .replace(/['’`.]/g, '')
      .replace(/[^A-Z0-9 ]+/g, ' '),
  );

// "Kendicks Pharmacy Ltd." → "KENDICKS PHARMACY"
export const legalName = (name: string) => collapseSpaces(clean(name).replace(LEGAL_WORDS, ' '));

// "Kendicks Pharmacy Ltd." → "KENDICKS"
export const coreName = (name: string) => collapseSpaces(legalName(name).replace(TRADE_WORDS, ' '));

export const isTooGeneric = (name: string) => coreName(name).length < MIN_CORE_LENGTH;

// An empty core never matches: "Pharmacy" alone says nothing.
export function sameName(ours: string, theirs: string): boolean {
  if (legalName(ours) === legalName(theirs)) return true;

  const core = coreName(ours);

  return core.length >= MIN_CORE_LENGTH && core === coreName(theirs);
}
