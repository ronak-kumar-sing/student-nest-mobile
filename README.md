# Student Nest mobile

The Expo (React Native) app for Student Nest, a marketplace where students in Indian cities find rooms and PGs near their college and deal with the owner directly, with no broker.

**Students** sign in with an email code or a demo account, search rooms by city, filter and save them, negotiate the rent, request a tour, chat with the owner, apply to book, and look for roommates.

**Owners** add a listing with photos, answer booking and tour requests, reply to messages, and see basic numbers for their listings.

## Screenshots

Taken from the Expo web build (390 px wide) against a local copy of the API with seeded demo data. Seeded rooms have no real photos, so they show illustrations.

| Sign in | Explore | Room detail |
| --- | --- | --- |
| ![Sign in with email or a demo account](docs/screenshots/sign-in.jpg) | ![Rooms in Bhopal](docs/screenshots/explore.jpg) | ![Room detail](docs/screenshots/room-detail.jpg) |

| Saved | Owner: add photos | Owner: listings |
| --- | --- | --- |
| ![Saved rooms](docs/screenshots/saved.jpg) | ![Three photos added to a new listing](docs/screenshots/owner-add-photos.jpg) | ![A new listing under review](docs/screenshots/owner-listings.jpg) |

## Try it

- Web: https://student-nest-mobile.expo.app
- Android APK: https://expo.dev/accounts/ronakkumarsinghs/projects/student-nest-mobile/builds/e61a2ee6-90b9-4ac6-af2b-b006d09f5737 (install on an Android phone and allow installs from your browser when asked)

Both are published by hand, so they can be older than the code here. The APK was built with `eas build --platform android --profile preview` and was not tested on a device before publishing. The API behind them runs on a free tier: the first request after about 15 idle minutes can take up to a minute.

## Run it locally

You need Node 22.13 or newer (or 24.3 or newer).

```bash
git clone https://github.com/ronak-kumar-sing/student-nest-mobile.git
cd student-nest-mobile
npm ci
npx expo start
```

Press `w` to open the web version. For a phone, press `s` to switch to Expo Go, or use a development build.

No setup is needed: the app starts on an in-memory **mock backend**. On the sign-in screen use a quick demo login, or enter any email and the code `000000`. Data resets when the app restarts.

### Run it against the real API

The API is a separate NestJS and Firebase service whose source is private, so this part is for people who have an instance of it.

1. Start the API with the Firebase emulators (Auth `9099`, Firestore `8080`, Storage `9199`) and seed it.
2. Copy the example env file (`.env` is gitignored; never commit it):

   ```bash
   cp .env.example .env
   ```

3. Restart Metro with `npx expo start --clear`.

| Variable | Example value | What it is |
| --- | --- | --- |
| `EXPO_PUBLIC_API_MODE` | `http` | `mock` (default) or `http` |
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` | API base URL |
| `EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` | `localhost:9099` | Leave unset to use a real Firebase project |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | `student-nest-dev` | Firebase project |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | `demo-api-key` | Any non-empty string works with the emulator |
| `EXPO_PUBLIC_WEB_URL` | `https://student-nest.live` | Website that hosts the test-only checkout |

`EXPO_PUBLIC_*` values are built into the app, so never put secrets in them. On the Android emulator use `10.0.2.2` instead of `localhost`.

## What talks to the real API

| Area | Screens | API |
| --- | --- | --- |
| Sign-in and profile | email, code, role, profile | `/v1/auth/*`, `/v1/users/me` |
| Search and saved rooms | Explore, room detail, Saved | `/v1/search/*`, `/v1/properties/:id`, `/v1/favorites` |
| Bookings | apply, Activity, booking detail, owner Requests | `/v1/bookings`, `/v1/owners/bookings` |
| Tours | request, tour detail, Activity, owner Requests | `/v1/tours` |
| Chat and alerts | chat, inbox | `/v1/inquiries`, `/v1/notifications` |
| Owner listings | Listings, add listing with photos | `/v1/properties`, `/v1/properties/:id/image-uploads`, `/v1/properties/:id/images` |
| Owner dashboard | Dashboard | `/v1/owners/analytics/summary` |
| Roommates | Roommates tab | `/v1/roommates/*` |

Not built yet: phone verification, the owner identity (KYC) upload, reviews, reports and push notifications. [`docs/mobile-plan.md`](docs/mobile-plan.md) tracks each feature.

## Stack

- Expo SDK 58, React Native 0.88, React 19.3, TypeScript (strict)
- Expo Router (file-based, typed routes)
- NativeWind 4 (Tailwind classes) with design tokens in `src/theme`
- TanStack Query for server state, Zustand with MMKV for local state
- Firebase JS SDK (Auth only) for sign-in with the API's custom tokens
- API types generated from the API's OpenAPI file with `openapi-typescript`
- Jest (`jest-expo`) and Testing Library

## Checks

```bash
npm run lint
npm run typecheck
npm test
```

GitHub Actions runs the same three on every pull request. Tests run in the `Asia/Tokyo` timezone on purpose, to catch dates that move when the device is not in India. A Maestro flow for a development build is in `maestro/`.

| Script | What it does |
| --- | --- |
| `npm start` | Start Metro |
| `npm run gen:api` | Regenerate `src/api/generated/schema.ts` from `docs/api/openapi.mobile.json` |
| `npm run doctor` | `expo-doctor` |

## Known limitations

- Applying to book needs a verified phone, and phone verification is not built yet, so a new account gets "Phone number verification is required". The demo student is already verified.
- Photos can be added while creating a listing, but an existing draft cannot be edited in the app yet.
- On the web build, `/profile` and `/inbox` exist in both the student and owner route groups, so those two web URLs are ambiguous. Native tabs are not affected.
- Checked on the web build, and Android and iOS bundles build, but it has not been run on a simulator or a physical device.

An architecture and interview guide is in [`docs/INTERVIEW.md`](docs/INTERVIEW.md).
