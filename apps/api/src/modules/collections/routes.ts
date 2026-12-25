import { createRouter } from '../../lib/router';
import { atms, banks, forexBureaus, mobileMoney } from './banking';
import { fuelStations } from './fuel';
import { clinics, hospitals, pharmacies } from './health';
import { markets, telecom, tourism } from './leisure';
import { courts, emergency, government } from './public-services';
import { schools } from './schools';
import { coworking, eventSpaces, hubs } from './workspaces';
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
  coworking,
  hubs,
  eventSpaces,
  fuelStations,
];

export const collectionsRoutes = collections.reduce((router, collection) => router.route('/', collection), createRouter());
