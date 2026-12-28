// Milestone 16: when Chat says a Quick Meet plan ended (no React Native here, for the tests).
import { isLive } from '../data/quickMeet';
import type { QuickMeetPlan, UserProfile } from '../data/types';

const DAY = 24 * 60 * 60 * 1000;

/** "11:59 pm" in Maldives time (UTC+5), where plans end. */
export function endTime(at: number) {
  const d = new Date(at + 5 * 60 * 60 * 1000);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}

/**
 * Whether Chat shows "Your … plan ended" (milestone 16): the person's Quick Meet plan ran out
 * (not left by hand: that clears it), less than a day ago, and they haven't closed the card for
 * this plan. A new plan replaces it.
 */
export const planEndedToShow = (me: UserProfile, now: number, dismissed: number | null) => {
  const q = me.quickMeet;
  return !!q && q.until <= now && now - q.until < DAY && dismissed !== q.until;
};

/** A Quick Meet chat whose plan isn't live for this person any more ("Plan ended · chat stays"). */
export const planEndedFor = (me: UserProfile, plan: QuickMeetPlan | undefined, now: number) =>
  !!plan && !(isLive(me.quickMeet, now) && me.quickMeet.plan === plan);
