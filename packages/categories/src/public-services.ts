// Shared by the importer, which reads these from names, and the API, which filters by them.
// Tests allow the misspellings mappers use: "Electral Commission", "Birth and Dirth Registory".
export const AGENCIES = {
  gra: {
    name: 'Ghana Revenue Authority',
    test: /\bgra\b|reven[ue]{2} authority|\bcustoms\b|\bceps\b|domestic tax/i,
  },
  dvla: { name: 'DVLA', test: /\bdvla\b|driv(er|ing)\s*(and|&)?\s*vehicle licen/i },
  nia: { name: 'National Identification Authority', test: /\bnia\b|national identification|ghana card/i },
  passport: { name: 'Passport Office', test: /\bpassport/i },
  immigration: { name: 'Ghana Immigration Service', test: /\bimmigration\b/i },
  ssnit: { name: 'SSNIT', test: /\bssnit\b|social security/i },
  nhia: { name: 'NHIA', test: /\bnhia\b|\bnhis\b|health insurance/i },
  ec: {
    name: 'Electoral Commission',
    test: /\belect(o)?ral commiss?ion\b|\bec (district |regional )?office\b/i,
  },
  births_deaths: {
    name: 'Births and Deaths Registry',
    test: /\bbirths?\s*(and|&)\s*d(ea|i)r?ths?\b/i,
  },
  lands: { name: 'Lands Commission', test: /lands? commission|land(s)? (registry|valuation)/i },
  registrar_general: {
    name: "Registrar-General's Department",
    test: /registrar[- ]general|registrar of companies|\borc\b/i,
  },
  chraj: { name: 'CHRAJ', test: /\bchraj\b|human rights and administrative justice/i },
  ncce: { name: 'NCCE', test: /\bncce\b|commission for civic education/i },
  legal_aid: { name: 'Legal Aid Commission', test: /\blegal aid\b/i },
  labour: { name: 'Labour Department', test: /\blabour (department|office)\b|department of labour/i },
  social_welfare: { name: 'Social Welfare', test: /social welfare/i },
  nadmo: { name: 'NADMO', test: /\bnadmo\b|disaster management/i },
  ges: {
    name: 'Ghana Education Service',
    test: /\bghana education service\b|\b(district|municipal|metro(politan)?|regional) education (directorate|office)\b/i,
  },
  ghs: {
    name: 'Ghana Health Service',
    test: /\bghana health service\b|\b(district|municipal|metro(politan)?|regional) health directorate\b/i,
  },
  nss: { name: 'National Service', test: /\bnational service (scheme|secretariat|authority|office)\b/i },
  statistics: { name: 'Ghana Statistical Service', test: /\bstatistical service\b/i },
  fda: { name: 'Food and Drugs Authority', test: /\bfda\b|food and drugs? authority/i },
  epa: { name: 'Environmental Protection Agency', test: /\bepa\b|environ\w* protection/i },
  forestry: {
    name: 'Forestry Commission',
    test: /\bforest\w* (commission|services? division|department)\b/i,
  },
  ecg: { name: 'Electricity Company of Ghana', test: /\becg\b|electricity company of ghana/i },
  gwl: { name: 'Ghana Water', test: /\bghana water\b|\bgwcl\b|\bgwl\b/i },
} as const;

export type Agency = keyof typeof AGENCIES;

export function agencyOf(name: string): Agency | null {
  for (const [key, agency] of Object.entries(AGENCIES)) {
    if (agency.test.test(name)) return key as Agency;
  }

  return null;
}

export const COURT_LEVELS = ['supreme', 'appeal', 'high', 'circuit', 'district', 'other'] as const;

export type CourtLevel = (typeof COURT_LEVELS)[number];

export function courtLevel(name: string): CourtLevel {
  if (/supreme court/i.test(name)) return 'supreme';
  if (/court of appeal|appeal court/i.test(name)) return 'appeal';
  if (/high court|commercial court|land court|labour court|financial court|fast track/i.test(name))
    return 'high';
  if (/circuit/i.test(name)) return 'circuit';
  // Motor courts hear traffic cases at district level; "majestrate" is a common spelling.
  if (/district court|ma[gj][ie]strate|motor court/i.test(name)) return 'district';
  return 'other';
}
