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

Layouts are written in kit units (the kit frames are 412 × 917) and scaled to the screen width with `useKitScale()`.

During development, `/?stage=0` … `/?stage=5` freezes the intro on one of the kit's frames (logo 1, logo 2, logo 3, app name, animation, splash) for side-by-side checks.
