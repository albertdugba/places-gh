import { createRouter } from '../../lib/router';
import { atms, banks, forexBureaus, mobileMoney } from './banking';
import { clinics, hospitals, pharmacies } from './health';
import { markets, telecom, tourism } from './leisure';
import { courts, emergency, government } from './public-services';
import { schools } from './schools';
import { churches, mosques } from './worship';

const collections = [
  schools,
  churches,
  mosques,
  banks,
  atms,
  forexBureaus,
  mobileMoney,
  hospitals,
  clinics,
  pharmacies,
  emergency,
  government,
  courts,
  tourism,
  telecom,
  markets,
];

export const collectionsRoutes = collections.reduce(
  (router, collection) => router.route('/', collection),
  createRouter(),
);
