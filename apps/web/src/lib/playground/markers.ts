// One badge image per icon and colour, made on first use and again after a
// theme switch reloads the style. A white ring, as on Apple Maps.
import type { GeoJSONSource, Map as MlMap } from 'maplibre-gl';
import { type Theme, theme } from '../map';
import { BADGE_RATIO, badge, colorFor, iconFor, labelColorFor } from '../map-icons';
import type { Place } from './types';

type Look = { icon: string; color: string };

type Features = Parameters<GeoJSONSource['setData']>[0];

const RING = { light: '#ffffff', dark: 'rgba(255,255,255,0.9)' };

const LABEL_HALO = { light: 'rgba(255,255,255,0.95)', dark: 'rgba(12,14,20,0.9)' };

const lookOf = (place: Place, currentTheme: Theme): Look => ({
  icon: iconFor(place.category),
  color: colorFor(place.category, currentTheme),
});

const imageId = ({ icon, color }: Look) => `og-${icon}-${color}`;

const placesSource = (map: MlMap) => map.getSource('places') as GeoJSONSource | undefined;

function toFeatures(places: Place[], currentTheme: Theme): Features {
  return {
    type: 'FeatureCollection',
    features: places.map((place, index) => {
      const look = lookOf(place, currentTheme);

      return {
        type: 'Feature',
        id: index,
        properties: {
          i: index,
          icon: imageId(look),
          color: look.color,
          name: place.display_name ?? place.name,
          labelColor: labelColorFor(place.category, currentTheme),
          labelHalo: LABEL_HALO[currentTheme],
        },
        geometry: { type: 'Point', coordinates: [place.location.lng, place.location.lat] },
      };
    }),
  };
}

function missingLooks(map: MlMap, places: Place[], currentTheme: Theme) {
  const looks = new Map(
    places.map((place) => [imageId(lookOf(place, currentTheme)), lookOf(place, currentTheme)]),
  );

  return [...looks.entries()].filter(([id]) => !map.hasImage(id));
}

// Once the new images exist, the data is set again so the icons appear.
function addMissingBadges(map: MlMap, places: Place[], currentTheme: Theme, features: Features) {
  const missing = missingLooks(map, places, currentTheme);
  if (!missing.length) return;

  Promise.all(
    missing.map(async ([id, look]) => {
      const image = await badge(look.icon, look.color, RING[currentTheme]);
      if (!map.hasImage(id)) map.addImage(id, image, { pixelRatio: BADGE_RATIO });
    }),
  ).then(() => placesSource(map)?.setData(features));
}

export function drawMarkers(map: MlMap, places: Place[]) {
  const currentTheme = theme();
  const features = toFeatures(places, currentTheme);

  addMissingBadges(map, places, currentTheme, features);
  placesSource(map)?.setData(features);
}
