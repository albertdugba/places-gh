import type { Place } from '@placesgh/sdk';
import type { Marker, Map as MlMap, Popup } from 'maplibre-gl';
import type { MapLibrary } from '../map';

export type { Place, PlaceArea as Area, PlaceList as Page } from '@placesgh/sdk';

export type Request = { verb: string; url: string };

export type State = {
  kind: string;
  adding: boolean;
  places: Place[];
  // The request bar's GET, kept while the bar shows the POST for adding a place.
  savedRequest?: Request;
};

export type Playground = {
  gl: MapLibrary;
  map: MlMap;
  popup: Popup;
  pin: Marker;
  state: State;
  one: <T extends Element>(selector: string) => T;
  all: <T extends Element>(selector: string) => T[];
};
