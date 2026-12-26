import { PUBLIC_API_URL } from '../env';

export const API_DESCRIPTION = `
Open data on **places in Ghana**: schools from crèche to university, churches and
mosques, banks, savings & loans and microfinance companies, ATMs and forex bureaus,
hospitals, clinics and pharmacies, police and
fire stations, government offices and courts, hotels and tourist sites, network service
centres, markets and malls, coworking spaces, innovation hubs and event venues, fuel
stations, across all **16 regions**, **261 districts**
and **9,000+ towns and neighbourhoods**.

PlacesGH maps **places and institutions**, not infrastructure. Roads, bridges, dams and
utility works are out of scope, so landmarks like the Akosombo Dam or Adomi Bridge won't
appear here — though the hotels, schools and offices around them do.

## Authentication

The playground here is pre-filled with a **shared demo key** so you can try every endpoint
right now. It is rate-limited and works only from these docs — [create your own key](https://placesgh.dev/keys)
for higher limits and to call the API from your own app. Send it as \`Authorization: Bearer <key>\`.

## Try it

\`\`\`bash
# ATMs near Accra Mall
curl "${PUBLIC_API_URL}/v1/atms?near=5.6216,-0.1735"

# Senior high schools in Ho
curl "${PUBLIC_API_URL}/v1/schools?level=shs&district=ho-municipal"

# Methodist churches in Kumasi
curl "${PUBLIC_API_URL}/v1/churches?denomination=methodist&district=kumasi-metropolitan"

# Coworking spaces in Accra
curl "${PUBLIC_API_URL}/v1/workspaces?type=coworking&region=greater-accra"

# Where is this point?
curl "${PUBLIC_API_URL}/v1/where?lat=5.6505&lng=-0.1862"
\`\`\`

## TypeScript SDK

Prefer types to raw HTTP? The official **\`@placesgh/sdk\`** wraps every endpoint, and its
types are generated from this same spec, so the client can't drift from the API.

\`\`\`bash
npm i @placesgh/sdk
\`\`\`

\`\`\`ts
import { createClient } from '@placesgh/sdk';

const placesgh = createClient(); // or createClient({ apiKey })

// Coworking spaces and startup hubs in Accra
const { data } = await placesgh.workspaces({ type: 'coworking,hub', region: 'greater-accra' });

// Goil fuel stations near a point
const { data: fuel } = await placesgh.fuelStations({ brand: 'goil', near: '5.6037,-0.1870' });

// Korle Bu Teaching Hospital, with all its sources
const place = await placesgh.places.get('gh_pl_2103yh019d6t');
\`\`\`

## How every list works

All list endpoints (\`/schools\`, \`/churches\`, \`/atms\`, \`/places\`…) accept the same
core parameters, so you only learn them once:

| Parameter | Example | What it does |
|---|---|---|
| \`near\` | \`5.6037,-0.1870\` | Places near a point, closest first, with \`distance_m\` |
| \`radius\` | \`5000\` | Search radius in metres for \`near\` (default 2,000, max 50,000) |
| \`q\` | \`achimota\` | Search by name, tolerant of typos |
| \`region\` | \`ashanti\` | Region slug or id (\`GH-AH\`) |
| \`district\` | \`kumasi-metropolitan\` | District slug or id |
| \`locality\` / \`neighbourhood\` | \`gh_lc_…\` | A town or neighbourhood, from \`/v1/localities?q=\` |
| \`digital_address\` | \`GA-183-8164\` | The place at a GhanaPostGPS address, with or without dashes |
| \`limit\`, \`cursor\` | \`50\` | Paging: pass \`next_cursor\` back as \`cursor\` |

## Every place tells you where it is and how sure we are

- \`area\`: region, district (MMDA), nearest town and neighbourhood
- \`digital_address\`: its GhanaPostGPS address, where one has been recorded
- \`confidence\` (0–1) and \`verification\`: how much to trust the record. When two independent
  sources describe the same place (matched by name and distance), they're merged into one record:
  \`verification\` becomes \`corroborated\`, confidence goes up, and the other name is kept in
  \`alt_names\`. \`GET /v1/places/{id}\` lists every source.
- \`GET /v1/places/{id}\` adds \`sources\`: where the data came from, and its license

## Banks and financial institutions

Branches of banks, savings & loans and microfinance companies carry an \`institution\`
object inside \`attributes\` with the institution's name, type, a logo path (served from the
PlacesGH site) and — for banks
where it is confirmed — the USSD banking code and SWIFT/BIC. Codes that could not be
verified are left out rather than guessed. Every institution is cross-checked against the
Bank of Ghana register of licensed institutions.

## Errors

Errors use HTTP status codes and one shape:
\`{ "error": { "code": "bad_request", "message": "Unknown region \\"atlantis\\"…" } }\`

## Data and license

Code is MIT. Place data comes mostly from **OpenStreetMap** (© OpenStreetMap
contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)). If you use it,
credit OpenStreetMap. Found a mistake? Fix it on [openstreetmap.org](https://www.openstreetmap.org)
and PlacesGH picks it up on the next import.

Institution logos are the trademarks of their respective owners, shown only to identify a
branch, and are not part of the open dataset or its licence.
`.trim();

export const API_TAGS = [
  {
    name: 'Schools',
    description: 'Crèche, kindergarten, primary, JHS, SHS, TVET, colleges and universities.',
  },
  { name: 'Places of worship', description: 'Churches (by denomination) and mosques.' },
  { name: 'Banking', description: 'Banks, savings & loans, microfinance, ATMs and forex bureaus.' },
  {
    name: 'Health',
    description:
      'Hospitals, polyclinics, clinics and health centres, CHPS compounds, maternity homes, pharmacies and chemical sellers, labs.',
  },
  {
    name: 'Emergency services',
    description: 'Police, fire and ambulance stations. In an emergency, call 112.',
  },
  {
    name: 'Government',
    description: 'District assemblies, ministries, state agencies (GRA, DVLA, NIA, Passport Office…), post offices, prisons.',
  },
  { name: 'Justice', description: 'Supreme Court, Court of Appeal, High, Circuit and District courts.' },
  { name: 'Accommodation', description: 'Hotels, guest houses, lodges and resorts.' },
  {
    name: 'Tourism',
    description: 'Castles and forts, museums, national parks, waterfalls, beaches and other attractions.',
  },
  { name: 'Telecom', description: 'MTN, Telecel, AT and Glo service centres.' },
  { name: 'Markets and shopping', description: 'Markets, shopping malls and supermarkets.' },
  {
    name: 'Workspaces and venues',
    description: 'Coworking spaces, innovation and startup hubs, and meeting and event spaces.',
  },
  { name: 'Fuel', description: 'Petrol and diesel filling stations, by brand.' },
  { name: 'Libraries', description: 'Public, academic and community libraries.' },
  { name: 'Public toilets', description: 'Public and paid toilets (the Ghanaian “W.C.”).' },
  {
    name: 'Search every place',
    description:
      'One endpoint across every type: search by name, filter by category or area, or find what is nearby. Plus a single place with all its sources.',
  },
  {
    name: 'Regions and districts',
    description: 'Ghana’s 16 regions and 261 metropolitan, municipal and district assemblies (MMDAs).',
  },
  { name: 'Towns and neighbourhoods', description: 'Cities, towns, villages and neighbourhoods.' },
  {
    name: 'Coordinates',
    description: 'Turn a latitude and longitude into its region, district and nearest town.',
  },
  { name: 'Categories and coverage', description: 'Every category id, and how many places we have.' },
  {
    name: 'Contribute',
    description:
      'Suggest a place that is missing, or report one that is wrong. A maintainer reviews everything before it goes on the map.',
  },
];

export const API_TAG_GROUPS = [
  {
    name: 'Places by type',
    tags: [
      'Schools',
      'Places of worship',
      'Banking',
      'Health',
      'Emergency services',
      'Government',
      'Justice',
      'Accommodation',
      'Tourism',
      'Telecom',
      'Markets and shopping',
      'Workspaces and venues',
      'Fuel',
      'Libraries',
      'Public toilets',
    ],
  },
  { name: 'Search', tags: ['Search every place'] },
  { name: 'Locations', tags: ['Regions and districts', 'Towns and neighbourhoods', 'Coordinates'] },
  { name: 'Reference', tags: ['Categories and coverage'] },
  { name: 'Contribute', tags: ['Contribute'] },
];
