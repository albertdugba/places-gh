const DIGITAL_ADDRESS = /^([A-Z][A-Z0-9])-?(\d{3,5})-?(\d{4})$/;

// "ga1838164" and "GA-183-8164" are the same GhanaPostGPS address.
export function normalizeDigitalAddress(value: string | undefined): string | undefined {
  const match = value?.toUpperCase().match(DIGITAL_ADDRESS);

  return match ? `${match[1]}-${match[2]}-${match[3]}` : undefined;
}
