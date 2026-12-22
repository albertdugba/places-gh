import { defineSource } from '../define-source';
import { classifyHealth, hospitalEmergency, inferOwnership } from './classify-health';
import { type OsmPlace, type Tags, toOsmRecords } from './osm-records';
import { overpassGhana, pickTags } from './overpass';

const KEPT_TAGS = [
  'operator',
  'operator:type',
  'brand',
  'emergency',
  'beds',
  'opening_hours',
  'healthcare:speciality',
  'phone',
  'website',
] as const;

const QUERY = `
      nwr["amenity"~"^(hospital|clinic|doctors|pharmacy|dentist)$"](area.gh);
      nwr["healthcare"](area.gh);
      nwr["shop"="chemist"](area.gh);
    `;

// Ownership says little about a pharmacy or chemical shop.
const WITHOUT_OWNERSHIP = new Set(['health.pharmacy', 'health.chemical_seller']);

function renameSpeciality(attributes: Record<string, unknown>, tags: Tags) {
  if (!tags['healthcare:speciality']) return;

  attributes.speciality = tags['healthcare:speciality'];
  delete attributes['healthcare:speciality'];
}

function addEmergency(attributes: Record<string, unknown>, tags: Tags, name: string, category: string) {
  delete attributes.emergency;
  if (category !== 'health.hospital') return;

  const emergency = hospitalEmergency(tags, name);
  if (!emergency) return;

  attributes.emergency = emergency.emergency;
  attributes.emergency_from = emergency.from;
}

function addOwnership(attributes: Record<string, unknown>, tags: Tags, name: string, category: string) {
  if (WITHOUT_OWNERSHIP.has(category)) return;

  const owner = inferOwnership(tags, name);
  if (!owner) return;

  attributes.ownership = owner.ownership;
  attributes.ownership_from = owner.from;
}

function describeFacility(tags: Tags): OsmPlace | null {
  const name = tags.name?.trim();
  if (!name) return null;

  const category = classifyHealth(tags, name);
  if (!category) return null;

  const attributes = pickTags(tags, KEPT_TAGS);
  renameSpeciality(attributes, tags);
  addEmergency(attributes, tags, name, category);
  addOwnership(attributes, tags, name, category);

  return { name, category, attributes };
}

export default defineSource({
  id: 'osm',
  name: 'osm-health',
  description: 'Hospitals, clinics, CHPS compounds, pharmacies and labs in Ghana from OpenStreetMap',
  license: 'ODbL-1.0',
  baseConfidence: 0.55,
  fetch: async () => toOsmRecords(await overpassGhana(QUERY), describeFacility),
});
