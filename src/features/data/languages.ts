// Languages people can chat in (ISO 639-1 codes), for setup, match preferences and the
// profile's Languages section. The region Reyva starts in comes first.
export type Language = { code: string; name: string };

export const LANGUAGES: Language[] = [
  { code: 'en', name: 'English' },
  { code: 'dv', name: 'Dhivehi' },
  { code: 'hi', name: 'Hindi' },
  { code: 'bn', name: 'Bengali' },
  { code: 'ne', name: 'Nepali' },
  { code: 'id', name: 'Indonesian' },
  { code: 'si', name: 'Sinhala' },
  { code: 'ta', name: 'Tamil' },
  { code: 'ur', name: 'Urdu' },
  { code: 'ar', name: 'Arabic' },
  { code: 'ms', name: 'Malay' },
  { code: 'tl', name: 'Tagalog' },
  ...(
    [
      ['zh', 'Chinese'],
      ['fr', 'French'],
      ['de', 'German'],
      ['es', 'Spanish'],
      ['pt', 'Portuguese'],
      ['ru', 'Russian'],
      ['ja', 'Japanese'],
      ['ko', 'Korean'],
      ['it', 'Italian'],
      ['tr', 'Turkish'],
      ['fa', 'Persian'],
      ['th', 'Thai'],
      ['vi', 'Vietnamese'],
      ['ml', 'Malayalam'],
      ['te', 'Telugu'],
      ['kn', 'Kannada'],
      ['mr', 'Marathi'],
      ['gu', 'Gujarati'],
      ['pa', 'Punjabi'],
      ['my', 'Burmese'],
      ['sw', 'Swahili'],
      ['nl', 'Dutch'],
      ['sv', 'Swedish'],
      ['pl', 'Polish'],
      ['uk', 'Ukrainian'],
      ['el', 'Greek'],
      ['he', 'Hebrew'],
      ['ps', 'Pashto'],
      ['km', 'Khmer'],
      ['lo', 'Lao'],
    ] as const
  )
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name)),
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

export function languageName(code: string) {
  return BY_CODE.get(code)?.name ?? code;
}
