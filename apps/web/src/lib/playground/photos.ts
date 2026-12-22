// Every place gets the real satellite view of its spot; places with a photo on
// Wikimedia Commons (linked from OSM) get that photo instead. Google's photos
// can't be shown outside Google Maps, so the popup links there instead.
import { MAPBOX_TOKEN } from '../map';
import type { Place } from './types';

export type Photo = { src: string; page: string };

type WikidataPoint = { latitude: number; longitude: number };

const METRES_PER_DEGREE = 111_000;
const MAX_PHOTO_DISTANCE_M = 1000;

export const satelliteImage = ({ lat, lng }: Place['location']) =>
  MAPBOX_TOKEN
    ? `https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/static/pin-s+f5c542(${lng},${lat})/${lng},${lat},17.6,0/300x150@2x?access_token=${MAPBOX_TOKEN}`
    : null;

function commonsFile(file: string): Photo {
  const name = encodeURIComponent(file.replace(/^File:/, '').replaceAll(' ', '_'));

  return {
    src: `https://commons.wikimedia.org/wiki/Special:FilePath/${name}?width=640`,
    page: `https://commons.wikimedia.org/wiki/File:${name}`,
  };
}

async function wikidataClaims(id: string) {
  const response = await fetch(
    `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${id}&props=claims&format=json&origin=*`,
  );

  return (await response.json()).entities?.[id]?.claims;
}

function metresBetween(point: WikidataPoint, location: Place['location']) {
  const north = (point.latitude - location.lat) * METRES_PER_DEGREE;
  const east =
    (point.longitude - location.lng) * METRES_PER_DEGREE * Math.cos((location.lat * Math.PI) / 180);

  return Math.hypot(north, east);
}

// Mappers sometimes tag a branch with its brand's Wikidata id, so only a photo
// of something that is actually here is used.
async function photoFromWikidata(id: string, location: Place['location']) {
  const claims = await wikidataClaims(id);
  const image: unknown = claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  const point = claims?.P625?.[0]?.mainsnak?.datavalue?.value as WikidataPoint | undefined;

  if (typeof image !== 'string' || !point) return null;

  return metresBetween(point, location) <= MAX_PHOTO_DISTANCE_M ? commonsFile(image) : null;
}

async function findPhoto(place: Place) {
  const { wikimedia_commons: commons, wikidata } = place.attributes;

  if (typeof commons === 'string' && commons.startsWith('File:')) return commonsFile(commons);
  if (typeof wikidata !== 'string' || !/^Q\d+$/.test(wikidata)) return null;

  return photoFromWikidata(wikidata, place.location);
}

const photos = new Map<string, Promise<Photo | null>>();

export function wikiPhoto(place: Place) {
  if (!photos.has(place.id))
    photos.set(
      place.id,
      findPhoto(place).catch(() => null),
    );

  return photos.get(place.id)!;
}
