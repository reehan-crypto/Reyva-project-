/** What the person wants to hear about (My profile → Notifications). */
export type NotificationPrefs = {
  matches: boolean;
  messages: boolean;
  /** Show the message text in the notification; off shows only who wrote. */
  previews: boolean;
};

export const DEFAULT_PREFS: NotificationPrefs = { matches: true, messages: true, previews: false };

/** granted, denied (turned off in the phone's settings), or not asked yet. */
export type PushStatus = 'granted' | 'denied' | 'undetermined';
