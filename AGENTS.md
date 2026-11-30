# AGENTS.md

Expo app, Expo Router, Supabase for login and data.
Public data only from: https://api.citybik.es/v2/networks/velo-antwerpen (stations) the Mapbox Directions API (walking/cycling routes) and the Mapbox Geocoding API (address search for a destination), both with the same public `pk.` token.
Keys only in .env.local, never the secret key.
Every Supabase table has RLS on.
Read PLAN.md before every task.
Explain how I can test each change on my phone.
Commit after every working step, with a clear message.

## Project

- Expo SDK 58, React Native, TypeScript. Test device: iPhone with Expo Go.
- Routes live in `src/app/` (every file is a screen, `_layout.tsx` defines navigators). Components, hooks and utils live outside `src/app/`.
- Answer in Dutch. App texts in Dutch: short, direct, no marketing words, no emoji, no exclamation marks (see PLAN.md, "Toon van de teksten").
- Colours: only neon `#D4FF1E`, black `#000000` and white `#FFFFFF` (greys = black with alpha). Neon only as a filled surface with black content. Typeface: the iOS system font (SF Pro) with the HIG text styles in `src/constants/theme.ts`; icons: SF Symbols via `expo-symbols`.
- Body text at least 16, touch targets at least 44 points.
- Core journeys stay in the app: no redirects to Apple Maps, Google Maps or a browser for navigation.

## Expo has changed: do not trust memory

- Check the `expo` version in `package.json` and read the matching docs: `https://docs.expo.dev/versions/v58.0.0/`, or https://docs.expo.dev/llms.txt.
- Install packages with `npx expo install <package>`, never `npm install <package>`.
- Only use native modules that ship in Expo Go, so the app keeps running in Expo Go.
- Never create or edit `ios/` or `android/` by hand.

## API rules

- citybik.es allows 300 requests per hour. Fetch the network once into shared state, refresh at most once a minute, and read station detail from that cache.
- The `timestamp` field ends in `+00:00Z`: strip the trailing `Z` before parsing.
- Station names have inconsistent prefixes (`"316 - "`, `"077- "`): show a cleaned name and the number separately.

## Before a task is done

```bash
npx expo lint
npx tsc --noEmit
```

## Commits

- One working step per commit, in English, imperative: "Add station detail screen", not "update" or "fix".
- End commit messages with: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
