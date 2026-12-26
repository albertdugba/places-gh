const ALPHABET = '23456789CFGHJMPQRVWX';
const DIGITS_PER_AXIS = 5;
const STEPS_PER_DEGREE = 8000;
const SEPARATOR_AT = 8;

const stepsFrom = (degrees: number, origin: number) => Math.floor(Number(((degrees + origin) * STEPS_PER_DEGREE).toFixed(6)));

function digitsOf(steps: number): string[] {
  return Array.from({ length: DIGITS_PER_AXIS }, (_, index) => {
    const power = DIGITS_PER_AXIS - 1 - index;

    return ALPHABET[Math.floor(steps / 20 ** power) % 20]!;
  });
}

export function plusCode(lat: number, lng: number): string {
  const latDigits = digitsOf(stepsFrom(lat, 90));
  const lngDigits = digitsOf(stepsFrom(lng, 180));
  const code = latDigits.map((digit, index) => digit + lngDigits[index]).join('');

  return `${code.slice(0, SEPARATOR_AT)}+${code.slice(SEPARATOR_AT)}`;
}
