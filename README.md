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
- `src/theme/` colours, type and spacing taken from the UI kit
- `assets/images/` app icon, Android adaptive icon layers, launch screen image
- `assets/brand/` Reyva logo files
