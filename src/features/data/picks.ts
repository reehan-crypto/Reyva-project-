// Daily Picks (Reehan, 2026-12-14): 5 people a day (+2 on Professional) chosen from the normal
// deck by what two people share. No AI: a simple score, the same for everyone.
import type { DeckProfile, UserProfile } from './types';
import { nationalityName } from './nationalities';
import { languageName } from './languages';

export const PICKS_PER_DAY = 5;

export type DailyPick = { profile: DeckProfile; reasons: string[] };

const lower = (l: string[]) => l.map((x) => x.toLowerCase());

/** Why two people might get on, best reason first (at most two). */
export function reasonsFor(me: UserProfile, p: DeckProfile): string[] {
  const out: string[] = [];
  const sharedLang = p.languages.filter((l) => me.languages.includes(l));
  if (sharedLang.length) out.push(`Both speak ${languageName(sharedLang[0])}`);
  const mine = new Set(lower(me.interests));
  const shared = p.interests.filter((i) => mine.has(i.toLowerCase()));
  if (shared.length > 1) out.push(`${shared.length} shared interests`);
  else if (shared.length === 1) out.push(shared[0]);
  if (
    me.nationalityPref.mode === 'only' &&
    p.nationalities.some(
      (n) => me.nationalityPref.mode === 'only' && me.nationalityPref.nationalities.includes(n),
    )
  )
    out.push(nationalityName(p.nationalities[0]));
  if (p.distanceKm !== null && p.distanceKm <= 5)
    out.push(`${Math.max(1, Math.round(p.distanceKm))} km away`);
  const mid = (me.ageMin + me.ageMax) / 2;
  if (out.length < 2 && Math.abs(p.age - mid) <= 3) out.push('Right in your age range');
  return out.slice(0, 2);
}

export function score(me: UserProfile, p: DeckProfile) {
  const mine = new Set(lower(me.interests));
  const sharedInterests = p.interests.filter((i) => mine.has(i.toLowerCase())).length;
  const sharedLangs = p.languages.filter((l) => me.languages.includes(l)).length;
  const natMatch =
    me.nationalityPref.mode === 'only' &&
    p.nationalities.some(
      (n) => me.nationalityPref.mode === 'only' && me.nationalityPref.nationalities.includes(n),
    );
  const mid = (me.ageMin + me.ageMax) / 2;
  const span = Math.max(1, (me.ageMax - me.ageMin) / 2);
  const ageFit = 1 - Math.min(1, Math.abs(p.age - mid) / span);
  const near =
    p.distanceKm === null ? 0.5 : 1 - Math.min(1, p.distanceKm / Math.max(1, me.maxDistanceKm));
  return sharedInterests * 3 + sharedLangs * 2 + (natMatch ? 2 : 0) + ageFit * 1.5 + near * 1.5;
}

/** Small stable hash so ties break differently each day but the same all day. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Today's picks from the deck: best score first; `day` (like 20261214) keeps them stable. */
export function dailyPicks(
  me: UserProfile,
  deck: DeckProfile[],
  count: number,
  day: number,
): DailyPick[] {
  return [...deck]
    .map((p) => ({ p, sc: score(me, p), tie: hash(`${day}:${me.uid}:${p.uid}`) }))
    .sort((a, b) => b.sc - a.sc || a.tie - b.tie)
    .slice(0, count)
    .map(({ p }) => ({ profile: p, reasons: reasonsFor(me, p) }));
}
