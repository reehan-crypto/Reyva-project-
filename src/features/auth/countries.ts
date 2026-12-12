// Dial codes for the country picker on the phone number screen.
export type Country = { iso: string; name: string; dial: string };

export const COUNTRIES: Country[] = [
  { iso: 'AE', name: 'United Arab Emirates', dial: '+971' },
  { iso: 'AR', name: 'Argentina', dial: '+54' },
  { iso: 'AU', name: 'Australia', dial: '+61' },
  { iso: 'BD', name: 'Bangladesh', dial: '+880' },
  { iso: 'BR', name: 'Brazil', dial: '+55' },
  { iso: 'CA', name: 'Canada', dial: '+1' },
  { iso: 'CN', name: 'China', dial: '+86' },
  { iso: 'DE', name: 'Germany', dial: '+49' },
  { iso: 'EG', name: 'Egypt', dial: '+20' },
  { iso: 'ES', name: 'Spain', dial: '+34' },
  { iso: 'FR', name: 'France', dial: '+33' },
  { iso: 'GB', name: 'United Kingdom', dial: '+44' },
  { iso: 'ID', name: 'Indonesia', dial: '+62' },
  { iso: 'IE', name: 'Ireland', dial: '+353' },
  { iso: 'IN', name: 'India', dial: '+91' },
  { iso: 'IT', name: 'Italy', dial: '+39' },
  { iso: 'JP', name: 'Japan', dial: '+81' },
  { iso: 'KE', name: 'Kenya', dial: '+254' },
  { iso: 'KR', name: 'South Korea', dial: '+82' },
  { iso: 'KW', name: 'Kuwait', dial: '+965' },
  { iso: 'LK', name: 'Sri Lanka', dial: '+94' },
  { iso: 'MX', name: 'Mexico', dial: '+52' },
  { iso: 'MY', name: 'Malaysia', dial: '+60' },
  { iso: 'NG', name: 'Nigeria', dial: '+234' },
  { iso: 'NL', name: 'Netherlands', dial: '+31' },
  { iso: 'NZ', name: 'New Zealand', dial: '+64' },
  { iso: 'OM', name: 'Oman', dial: '+968' },
  { iso: 'PH', name: 'Philippines', dial: '+63' },
  { iso: 'PK', name: 'Pakistan', dial: '+92' },
  { iso: 'PL', name: 'Poland', dial: '+48' },
  { iso: 'PT', name: 'Portugal', dial: '+351' },
  { iso: 'QA', name: 'Qatar', dial: '+974' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '+966' },
  { iso: 'SE', name: 'Sweden', dial: '+46' },
  { iso: 'SG', name: 'Singapore', dial: '+65' },
  { iso: 'TR', name: 'Türkiye', dial: '+90' },
  { iso: 'US', name: 'United States', dial: '+1' },
  { iso: 'ZA', name: 'South Africa', dial: '+27' },
];

export function flagOf(iso: string) {
  return String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

/** Country from the device's region setting, falling back to the United States. */
export function defaultCountry(): Country {
  let region: string | undefined;
  try {
    region = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale).maximize().region;
  } catch {
    region = undefined;
  }
  return (
    COUNTRIES.find((c) => c.iso === region) ?? (COUNTRIES.find((c) => c.iso === 'US') as Country)
  );
}
