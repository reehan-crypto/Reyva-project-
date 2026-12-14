# Test builds (TestFlight and Google Play internal testing)

Everything in the app is ready for test builds. What's left needs Reehan's own accounts, in
this order. Each step names what to send back, if anything. Never commit keys or the Firebase
files: they are listed in `.gitignore`.

## 1. Accounts

| Account | Cost | Used for |
| --- | --- | --- |
| Expo (expo.dev) | Free plan is enough to start | Building the iOS and Android apps in the cloud (EAS Build), push notifications |
| Apple Developer Program | USD 99 a year | TestFlight and the App Store |
| Google Play Console | USD 25 once | Internal testing and Google Play |
| Firebase (Blaze plan) | Pay as you go; small tests usually cost nothing | Sign-in, data, photos, matching and chat functions |
| Meta for Developers | Free | Login with Facebook |

## 2. Firebase project

1. Create the project, then turn on Authentication with Google, Facebook and Phone.
2. Turn on Firestore and Storage, and switch the project to the Blaze plan. Set a budget alert,
   for example USD 5.
3. Add an iOS app (bundle id `com.reyva.app`) and an Android app (package `com.reyva.app`).
   Download `GoogleService-Info.plist` and `google-services.json` and put them in `firebase/`.
4. Deploy the rules, indexes and functions:
   `npx firebase deploy --only firestore,storage,functions --project <project-id>`.
5. Team pages (Firebase Hosting): `npx firebase deploy --only hosting --project <project-id>`.
   ID review is at `/`, the Discover admin at `/admin/`. Add Google accounts from `functions/`
   with a service account key: `GOOGLE_APPLICATION_CREDENTIALS=key.json npm run admin -- add
   someone@example.com` (Discover admins) or `npm run reviewer -- add …` (ID reviewers). They
   sign out and in again on the page for it to apply.

## 3. Expo project

1. `npx eas-cli login`, then `npx eas-cli init`. This prints the project id.
2. Set `EAS_PROJECT_ID` to that id when building, along with the sign-in values listed at the
   top of `app.config.ts`: `GOOGLE_IOS_URL_SCHEME`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`,
   `FACEBOOK_APP_ID` and `FACEBOOK_CLIENT_TOKEN`. On expo.dev, add them under the
   project's Environment variables, so cloud builds see them.
3. Upload `firebase/GoogleService-Info.plist` and `firebase/google-services.json` as EAS
   file environment variables (they are not in git).

## 4. Push notifications

- **iOS:** `npx eas-cli credentials` → iOS → Push Notifications: let EAS create the Apple
  push key.
- **Android:** in Firebase → Project settings → Service accounts, generate a private key, then
  upload it on expo.dev → Credentials → Android → FCM V1 service account key.

## 4b. Billing (plans and payments)

Everything is off until it's switched on in the admin page → **Billing** (`/admin/`), where the
team also sets the MVR and USD prices and the daily limits. Keys never go in the admin page or
in git: put them in `functions/.env` (deployed with the functions).

- **App Store (iPhone app):** in App Store Connect, sign the Paid Apps agreement, create one
  subscription group with three monthly auto-renewable subscriptions whose ids match the
  admin page (`reyva.standard.monthly`, `reyva.advanced.monthly`, `reyva.professional.monthly`),
  and set their prices. Create an In-App Purchase key (Users and Access → Integrations) and set
  `APPLE_ISSUER_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (the .p8 text), `APPLE_BUNDLE_ID`
  (`com.reyva.app`), and `APPLE_SANDBOX=1` while testing. Set App Store Server Notifications
  (Version 2) to `https://<region>-<project-id>.cloudfunctions.net/appStoreNotifications`.
- **Google Play (Android app):** create the same three subscriptions with a monthly base plan.
  In Play Console → Users and permissions, invite the functions' service account
  (`<project-id>@appspot.gserviceaccount.com`) with "View financial data" and "Manage orders
  and subscriptions". Set `ANDROID_PACKAGE=com.reyva.app`. Turn on real-time developer
  notifications to the Pub/Sub topic `play-billing` in the Firebase project.
- **BML (website checkout):** from the BML merchant portal, put the sandbox `BML_API_KEY` and
  `BML_APP_ID` in `functions/.env`, switch on "Bank of Maldives" with "test mode" ticked, pay a
  few test payments at `/checkout/`, then swap in the live keys and untick test mode. Give BML
  the callback address `https://<region>-<project-id>.cloudfunctions.net/paymentCallback`.
  The BML module follows BML Connect v2; check it against BML's current merchant docs first.
- **MIB (website checkout):** waiting for MIB's merchant API documents; the module is a stub.
- **Bank transfer with payment slip (website):** in the admin page → Billing, fill in the bank,
  account name, the MVR and/or USD account number and the emails that get each slip, then tick
  "Offer bank transfer". Members see the account and a reference (`RV-…`), upload the slip and
  tap Submit; the slip waits in the admin page → **Payments** for Approve (plan starts at once)
  or Reject (with a reason the member sees). The emails are sent by the Firebase **Trigger
  Email** extension (`firestore-send-email`): install it with collection `mail` and your SMTP
  details (for example a Google Workspace or Zoho mailbox). The email links the slip for 7
  days; give the functions' service account the "Service Account Token Creator" role so it can
  sign that link. Slips stay in Storage under `slips/` for the payment record.
- **Website:** members pay at `/checkout/` on Firebase Hosting (or your own domain: set it as
  "Website address" in the admin page). The app never links to it (App Store and Google Play
  rules outside the US).

## 5. Build and send to testers

| Goal | Command |
| --- | --- |
| iPhone: TestFlight | `npx eas-cli build -p ios --profile production`, then `npx eas-cli submit -p ios` |
| Android: Play internal testing | `npx eas-cli build -p android --profile production`, then `npx eas-cli submit -p android` (the first upload must be done by hand in Play Console) |
| Android APK to share directly | `npx eas-cli build -p android --profile preview` |
| Development build (for testing changes quickly) | `npx eas-cli build --profile development` |

Version numbers go up by themselves on every production build.

## Before the stores review it

- Final Terms & Conditions and Privacy Policy text, plus a public Privacy Policy web page.
- A way for the Reyva team to review reports within 24 hours (Firestore `reports`).
- Screenshots and the store descriptions.
