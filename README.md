# Reyva

Reyva is a dating app for iOS and Android, built with Expo and React Native.

The screens follow the dating UI kit in the project's design files exactly. Only the Reyva logo and app icons come from the brand kit.

## Getting started

```bash
npm install
npx expo run:ios       # or: npx expo run:android
```

The app uses native modules (Google, Facebook and phone sign-in, Reanimated), so it runs in a development build rather than Expo Go. To build in the cloud instead:

```bash
npx eas-cli@latest build --profile development --platform android
```

## Scripts

| Command             | What it does                    |
| ------------------- | ------------------------------- |
| `npm run lint`      | ESLint (Expo config + Prettier) |
| `npm run typecheck` | TypeScript check                |
| `npm run format`    | Format with Prettier            |

## Structure

- `src/app/` routes (Expo Router); every file is a screen
- `src/features/` screen implementations (e.g. `intro/` for the logo animation and splash)
- `src/theme/` colours, gradients, type and scaling taken from the UI kit (Figma, read-only)
- `src/components/kit/` shared kit parts: screen background, Start Matching button, sign-in buttons, chips, profile action buttons, photo progress bars, Bio card, tab bar
- `src/app/dev/` development-only preview screens that place kit parts at the kit's own coordinates, for side-by-side checks (`/dev/splash-parts`, `/dev/signin-parts`, `/dev/profile-parts`)
- `assets/images/` app icon, Android adaptive icon layers, launch screen image
- `assets/brand/` Reyva logo files
- `assets/kit/` kit artwork with built-in shadows (blobs, tab bar, Google badge), exported at 1x/2x/3x
- `assets/fonts/` Poppins, named by PostScript name so one family name works on iOS and Android

Light and dark: `src/theme/colors.ts` has a dark and a light ("Lavender haze") palette with the same roles. In light, photo cards are frameless with a violet glow and the tab bar floats. Components read them with `useColors()` or `themed((colors) => StyleSheet.create(...))`, never a fixed import. `white` is the main text colour on the screen background (dark text in light mode); use `offWhite` for text on photos, the brand gradient or violet/pink fills, which stays light in both. People pick Light, Dark or Same as phone in My profile → Appearance; the choice is kept on the phone (`reyva.appearance`), and Dark is the default.

Layouts are written in kit units (the kit frames are 412 × 917) and scaled to the screen width with `useKitScale()`.

During development, `/?stage=0` … `/?stage=5` freezes the intro on one of the kit's frames (logo 1, logo 2, logo 3, app name, animation, splash) for side-by-side checks.

## Sign-in setup (Google, Facebook, phone)

Until these are in place the app runs in **demo sign-in mode**: every button signs in
instantly and the phone code is `123456`. Once all of them exist, `app.config.ts` switches
the build to Firebase automatically.

1. **Firebase**: create a project, enable Authentication → Sign-in method → Google,
   Facebook and Phone. Add an iOS app (`com.reyva.app`) and an Android app
   (`com.reyva.app`, with the SHA-1/SHA-256 of your signing keys), then put
   `GoogleService-Info.plist` and `google-services.json` in `firebase/` (not committed).
2. **Google**: set `GOOGLE_IOS_URL_SCHEME` (REVERSED_CLIENT_ID from the plist) and
   `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (Web client ID from Firebase → Google provider).
3. **Facebook**: create a Meta developer app with Facebook Login, add its App ID and secret
   to the Firebase Facebook provider, and set `FACEBOOK_APP_ID` and `FACEBOOK_CLIENT_TOKEN`.
4. Build a development build with EAS (`eas build --profile development`); the native
   sign-in SDKs don't run in Expo Go.

## Backend (Firebase)

Data lives in Firestore, photos in Cloud Storage, and matches are made by Cloud Functions
(`functions/`). Without the Firebase config the app and the web preview use a built-in demo
backend (`src/features/data/demoBackend.ts`) with sample people that follows the same rules.

- `src/features/data/matching.ts`: who appears on Home and in what order (gender and Show me,
  age range and distance both ways, nationality preference both ways, shared languages first,
  no more than 3 of one nationality in a row). Tests: `npm test`.
- `firebase/firestore.rules`, `firebase/storage.rules`, `firebase/firestore.indexes.json`.
- `functions/src/index.ts`: `onSwipe` (a like back becomes a match), `onBlock` (hides both
  people from each other and ends the match), `onUnblock`, `onMatchCreated` and `onMessage` (last message,
  unread counts and push notifications; see `functions/src/push.ts`) and `onMatchDeleted` (unmatch removes the chat).
- Emulator tests for the rules, the deck query and the functions: `cd functions && npm install && npm test`
  (needs Java). To run the app against the emulators, start them with
  `npx firebase emulators:start` and set `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST` to the computer's
  address.
- `functions/src/index.ts` also has `onUserDeleted`: deleting an account (My profile → Delete
  account) removes the profile, birthday, photos, swipes, matches with their messages and blocks.
- Match and chat (`src/features/chat`): "It's a Match!", the Matches and Chat tabs, live
  conversations, Hide and Report (hide, unmatch, block, report) and My profile → Blocked people.
  In the web preview, sample people who like you back also answer your first messages.
- Onboarding is explore first (`src/features/setup`): one "The basics" screen (name, birthday,
  I am, Show me), then Home. People without a photo can browse but stay hidden from others
  (`visible` on the profile, checked by the rules); their likes are kept on the phone and sent
  once they add a photo (`src/features/profile/pendingLikes.ts`). My profile shows "Complete your
  profile" until photos, nationality, languages, interests, bio and location are filled in.
- Verified profiles (`src/features/verify`): optional. People upload a photo of a government ID
  (private Storage folder `verification/{uid}/`, readable only by reviewers) and the request goes
  to `verifications/{uid}`. The Reyva team reviews it on the review page (`review/`, Firebase
  Hosting). `onVerificationDecided` sets the public `verified` tick, deletes the ID photos and
  notifies the person; `expireVerifications` deletes unreviewed ID photos after 30 days. Changing
  your first name removes the tick. In the web preview, a request is approved after 5 seconds.
- Review team: mark someone as a reviewer by the email they sign in with
  (`cd functions && GOOGLE_APPLICATION_CREDENTIALS=key.json npm run reviewer -- add <email>`),
  deploy the page with `npx firebase deploy --only hosting`, and open the project's Hosting URL.
- Going live: the project must be on the Blaze (pay as you go) plan, which Cloud Storage and
  Cloud Functions require; then `npx firebase deploy --only firestore,storage,functions`.

Terms & Conditions and Privacy Policy text in `src/features/auth/legalText.ts` is a
placeholder until the final wording is supplied.

## Test builds

Steps for TestFlight, Google Play internal testing and push notifications: [docs/TEST-BUILDS.md](docs/TEST-BUILDS.md).
