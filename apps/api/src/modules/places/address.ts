export type AddressParts = {
  street?: string;
  houseNumber?: string;
  neighbourhood: string | null;
  locality: { name: string; type: string } | null;
  district: string | null;
  region: string | null;
};

const shortDistrict = (name: string | null) => name?.replace(/( (metropolitan|municipal))? district$/i, '') ?? null;

function townFor({ neighbourhood, locality, district }: AddressParts): string | null {
  const isCertain = locality && (!neighbourhood || locality.type === 'city');

  return isCertain ? locality.name : shortDistrict(district);
}

export function addressLine(parts: AddressParts): string | null {
  const street = parts.street && [parts.houseNumber, parts.street].filter(Boolean).join(' ');
  const lines = [street, parts.neighbourhood, townFor(parts), parts.region].filter((part): part is string => Boolean(part));

  return [...new Set(lines)].join(', ') || null;
}
