import { type Fit, outletKey, samePlace } from './address';
import { sameName } from './names';
import type { Licence, OurPharmacy } from './types';

export type Decision =
  | { kind: 'matched'; fit: 'street' | 'district'; licences: Licence[] }
  | { kind: 'ambiguous'; candidates: Licence[] }
  | { kind: 'region-only'; candidates: Licence[] }
  | { kind: 'none' };

type FittedLicence = { licence: Licence; fit: Fit };

function uniqueByNumber(licences: Licence[]): Licence[] {
  return [...new Map(licences.map((licence) => [licence.license_number, licence])).values()];
}

const countOutlets = (licences: Licence[]) => new Set(licences.map(outletKey)).size;

const licencesAt = (fitted: FittedLicence[], ...fits: Fit[]) =>
  fitted.filter((entry) => fits.includes(entry.fit)).map((entry) => entry.licence);

// Never guesses between two outlets of the same name.
export function decide(ours: OurPharmacy, found: Licence[]): Decision {
  const named = uniqueByNumber(found.filter((licence) => sameName(ours.name, licence.name)));
  const fitted = named.map((licence) => ({ licence, fit: samePlace(ours, licence) }));

  const street = licencesAt(fitted, 'street');
  const inDistrict = licencesAt(fitted, 'street', 'district');
  const inRegion = licencesAt(fitted, 'street', 'district', 'region-only');

  // Another outlet of that name in the district (even with its town spelt
  // differently, "TESSIE" for Teshie) means we can't tell which one our pin is.
  if (street.length) {
    if (countOutlets(inDistrict) > 1) return { kind: 'ambiguous', candidates: inDistrict };
    return { kind: 'matched', fit: 'street', licences: street };
  }

  if (inDistrict.length) {
    if (countOutlets(inRegion) > 1) return { kind: 'ambiguous', candidates: inRegion };
    return { kind: 'matched', fit: 'district', licences: inDistrict };
  }

  const regionOnly = licencesAt(fitted, 'region-only');

  return regionOnly.length ? { kind: 'region-only', candidates: regionOnly } : { kind: 'none' };
}
