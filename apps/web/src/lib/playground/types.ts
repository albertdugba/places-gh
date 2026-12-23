import type { Place } from '@placesgh/sdk';
import type { Marker, Map as MlMap, Popup } from 'maplibre-gl';
import type { MapLibrary } from '../map';

export type { Place, PlaceArea as Area, PlaceList as Page } from '@placesgh/sdk';

export type Request = { verb: string; url: string };

export type State = {
  kind: string;
  basemap: 'satellite' | 'map';
  // A form has the sidebar: adding a place or reporting one.
  mode?: 'add' | 'report';
  places: Place[];
  // The request bar's GET, kept while the bar shows a form's POST.
  savedRequest?: Request;
  // What Copy puts on the clipboard while a form is open.
  postCurl?: string;
};

export type Playground = {
  gl: MapLibrary;
  map: MlMap;
  popup: Popup;
  pin: Marker;
  state: State;
  one: <T extends Element>(selector: string) => T;
  // The bottom sheet on phones; does nothing on wider screens.
  sheet?: { show: (detent: 'peek' | 'half' | 'full') => void; placeOffset: () => [number, number] };
  // Opens "Report a problem" for a place; set once the form is ready.
  report?: (place: Place) => void;
  all: <T extends Element>(selector: string) => T[];
};
