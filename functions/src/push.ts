import { FieldValue, getFirestore } from 'firebase-admin/firestore';

/** Mirrors src/features/notifications/types.ts in the app. */
type Prefs = { matches: boolean; messages: boolean; previews: boolean };
const DEFAULT_PREFS: Prefs = { matches: true, messages: true, previews: false };

export type PushNote = { title: string; body: string; url: string };
type ExpoMessage = PushNote & { to: string };

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const PREVIEW_LENGTH = 120;

async function pushInfo(uid: string) {
  const snap = await getFirestore().doc(`users/${uid}/private/push`).get();
  const data = snap.data() ?? {};
  return {
    prefs: { ...DEFAULT_PREFS, ...(data.prefs ?? {}) } as Prefs,
    tokens: (data.tokens ?? []) as string[],
  };
}

/** What a new match says to one of the two people. */
export const matchNote = (matchId: string, otherName: string): PushNote => ({
  title: "It's a Match!",
  body: `You and ${otherName} liked each other.`,
  url: `/match/${matchId}`,
});

const PLAN_NAMES: Record<string, string> = {
  quick: 'Quick Meet',
  casual: 'Casual',
  coffee: 'Coffee date',
  dinner: 'Dinner date',
};

/**
 * A like from Quick Meet. Plans that see who likes you get the name; others hear that someone
 * in the plan likes them (Reehan approved, 2026-12-14).
 */
export const quickMeetLikeNote = (plan: string, name: string | null): PushNote => ({
  title: PLAN_NAMES[plan] ?? 'Quick Meet',
  body: `${name ?? 'Someone'} in ${PLAN_NAMES[plan] ?? 'Quick Meet'} likes you`,
  url: `/quick-meet/${plan}`,
});

/** What a new message says: the text only if the reader turned message text on. */
export function messageNote(matchId: string, from: string, text: string, previews: boolean) {
  const preview = text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH - 1)}…` : text;
  return {
    title: from,
    body: previews ? preview : 'Sent you a message',
    url: `/chat/${matchId}`,
  } satisfies PushNote;
}

/**
 * Sends one notification to every phone of `uid`, if they want this kind. Uses Expo's push
 * service (it forwards to Apple and Google). Phones that were uninstalled are forgotten.
 * In the emulator nothing leaves the computer: notes are written to `debugPushes` for tests.
 */
export async function notify(
  uid: string,
  /** `account` notes (ID verification results) are always sent. */
  kind: 'matches' | 'messages' | 'account',
  note: (prefs: Prefs) => PushNote,
) {
  const { prefs, tokens } = await pushInfo(uid);
  if (kind !== 'account' && !prefs[kind]) return;
  const content = note(prefs);
  if (process.env.FUNCTIONS_EMULATOR === 'true') {
    await getFirestore()
      .collection('debugPushes')
      .add({ uid, kind, ...content });
    return;
  }
  if (!tokens.length) return;
  const messages: ExpoMessage[] = tokens.map((to) => ({ to, ...content }));
  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(
      messages.map((m) => ({
        to: m.to,
        title: m.title,
        body: m.body,
        data: { url: m.url },
        sound: 'default',
        channelId: 'default',
      })),
    ),
  });
  if (!res.ok) return;
  const { data } = (await res.json()) as {
    data?: { status: string; details?: { error?: string } }[];
  };
  const gone = (data ?? [])
    .map((ticket, i) => (ticket.details?.error === 'DeviceNotRegistered' ? tokens[i] : null))
    .filter((t): t is string => !!t);
  if (gone.length) {
    await getFirestore()
      .doc(`users/${uid}/private/push`)
      .update({ tokens: FieldValue.arrayRemove(...gone) });
  }
}
