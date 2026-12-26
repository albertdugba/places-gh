import { defineCollection } from './define';
import { EXAMPLES } from './examples';
import { categoriesOf, describe, listOf, splitList } from './params';

const ACCOMMODATION_TYPES = {
  hotel: 'tourism.hotel',
  guest_house: 'tourism.guest_house',
  resort: 'tourism.resort',
} as const;

const ACCOMMODATION_KEYS = Object.keys(ACCOMMODATION_TYPES);

const TOURISM_TYPES = {
  heritage: 'tourism.heritage',
  museum: 'tourism.museum',
  park: 'tourism.park',
  attraction: 'tourism.attraction',
  beach: 'tourism.beach',
} as const;

const TOURISM_KEYS = Object.keys(TOURISM_TYPES);

const NETWORKS = ['mtn', 'telecel', 'at', 'glo'] as const;

const MARKET_TYPES = {
  market: 'shopping.market',
  mall: 'shopping.mall',
  supermarket: 'shopping.supermarket',
} as const;

export const accommodation = defineCollection({
  path: '/accommodation',
  tag: 'Accommodation',
  summary: 'Hotels, guest houses and resorts',
  description: describe(
    'Places to stay: hotels, guest houses, lodges and motels, and beach and holiday resorts.',
    'Student hostels are left out.',
    '',
    'Places to stay near Cape Coast: `type=hotel,guest_house,resort&near=5.1053,-1.2466`.',
  ),
  base: { categories: Object.values(ACCOMMODATION_TYPES) },
  query: {
    type: listOf(ACCOMMODATION_KEYS, 'type')
      .optional()
      .openapi({ description: `One or more of: ${ACCOMMODATION_KEYS.join(', ')}.`, example: 'hotel' }),
  },
  filters: (query) => categoriesOf(ACCOMMODATION_TYPES, query.type),
});

export const tourism = defineCollection({
  path: '/tourism',
  tag: 'Tourism',
  summary: 'Heritage sites, museums, parks and beaches',
  description: describe(
    'Places to see: the castles and coastal forts, chiefs’ palaces, museums, national parks and',
    'forest reserves, waterfalls and beaches. Hotels and other places to stay are under',
    '`/v1/accommodation`.',
  ),
  base: { categories: Object.values(TOURISM_TYPES) },
  example: EXAMPLES.tourism,
  query: {
    type: listOf(TOURISM_KEYS, 'type')
      .optional()
      .openapi({ description: `One or more of: ${TOURISM_KEYS.join(', ')}.`, example: 'heritage' }),
  },
  filters: (query) => categoriesOf(TOURISM_TYPES, query.type),
});

export const telecom = defineCollection({
  path: '/telecom',
  tag: 'Telecom',
  summary: 'Network service centres',
  description: describe(
    'MTN, Telecel (formerly Vodafone), AT (formerly AirtelTigo) and Glo shops and customer',
    'service centres, for SIM registration, swaps and account help. Mobile money agents and',
    'independent phone shops are left out. `attributes.network` says which network.',
    '',
    'Nearest MTN office: `network=mtn&near=lat,lng`.',
  ),
  base: { category: 'telecom.service_centre' },
  example: EXAMPLES.telecom,
  query: {
    network: listOf(NETWORKS, 'network')
      .optional()
      .openapi({ description: `One or more of: ${NETWORKS.join(', ')}.`, example: 'mtn' }),
  },
  filters: (query) => (query.network ? { attributeIn: { network: splitList(query.network) } } : {}),
});

export const markets = defineCollection({
  path: '/markets',
  tag: 'Markets and shopping',
  summary: 'Markets, malls and supermarkets',
  description: describe(
    'Open-air and covered markets, from Makola and Kejetia to village markets, plus shopping',
    'malls and supermarkets.',
  ),
  base: { categories: Object.values(MARKET_TYPES) },
  example: EXAMPLES.markets,
  query: {
    type: listOf(Object.keys(MARKET_TYPES), 'type')
      .optional()
      .openapi({ description: 'One or more of: market, mall, supermarket.', example: 'market' }),
  },
  filters: (query) => categoriesOf(MARKET_TYPES, query.type),
});
