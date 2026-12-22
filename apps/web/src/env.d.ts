interface ImportMetaEnv {
  readonly PUBLIC_API_URL?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_API_HOST?: string;
  /** Public Mapbox token (pk.…). Without it the map uses MapLibre + OpenFreeMap. */
  readonly PUBLIC_MAPBOX_TOKEN?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
