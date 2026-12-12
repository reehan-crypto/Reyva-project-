export type AuthUser = {
  uid: string;
  provider: 'google' | 'facebook' | 'phone';
  displayName?: string | null;
  phoneNumber?: string | null;
};

/** Pending phone verification: confirm with the SMS code. */
export type PhoneConfirmation = { confirm: (code: string) => Promise<AuthUser> };

export interface AuthService {
  /** 'demo' signs in without any accounts (previews and builds before Firebase is set up). */
  mode: 'demo' | 'firebase';
  onUserChanged: (cb: (user: AuthUser | null) => void) => () => void;
  signInWithGoogle: () => Promise<AuthUser | null>;
  signInWithFacebook: () => Promise<AuthUser | null>;
  /** E.164 number, e.g. +447700900123. */
  sendPhoneCode: (phoneNumber: string) => Promise<PhoneConfirmation>;
  signOut: () => Promise<void>;
}

/** Thrown when the user backs out of a provider's sign-in sheet. */
export class SignInCancelled extends Error {
  constructor() {
    super('Sign-in cancelled');
  }
}
