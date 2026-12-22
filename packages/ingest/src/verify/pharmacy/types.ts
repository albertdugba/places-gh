export type Licence = {
  name: string;
  license_number: string;
  location: string;
  business_type?: string;
  in_good_standing?: string;
};

export type OurPharmacy = {
  id: string;
  name: string;
  region: string | null;
  district: string | null;
  locality: string | null;
  neighbourhood: string | null;
};
