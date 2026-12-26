import { createRouter } from '../../lib/router';
import { atms, banks, forexBureaus, mobileMoney } from './banking';
import { libraries, toilets } from './civic';
import { fuelStations } from './fuel';
import { clinics, hospitals, pharmacies } from './health';
import { accommodation, markets, telecom, tourism } from './leisure';
import { courts, emergency, government } from './public-services';
import { schools } from './schools';
import { workspaces } from './workspaces';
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
  accommodation,
  tourism,
  telecom,
  markets,
  workspaces,
  fuelStations,
  libraries,
  toilets,
];

export const collectionsRoutes = collections.reduce((router, collection) => router.route('/', collection), createRouter());
