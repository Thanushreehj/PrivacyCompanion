# Privacy Companion (SW-3)

A privacy-first, on-device AI mobile companion built with **React Native + Expo**.
The companion suggests small wellbeing actions (hydrate, stretch, focus session, etc.),
*learns which ones you actually respond to*, and detects compulsive app-checking —
entirely on your phone, with the user in full control of what it has learned.

## The problem

Most AI assistants depend on cloud processing: your behavior data leaves the
device, and you have little visibility into what's stored or how it's used.
This project is the alternative — an assistant that is intelligent *because*
it learns from you, but never has to phone home to do it.

## Constraints and how each one is met

| Constraint | Where it's implemented |
|---|---|
| **No cloud or network usage** | The app makes zero network calls, period. No AI API, no analytics, no sync. `app.json` declares no network-related permissions. |
| **All data stored locally** | `AsyncStorage` (bandit weights, settings, open-frequency log) + `expo-sqlite` (interaction history) — both on-device only. |
| **Lightweight, resource-efficient** | The "AI" is a linear contextual bandit (`adaptiveEngine.ts`) — a handful of dot products and one SGD step per interaction. No model download, no GPU, runs instantly on any phone. |
| **View / reset / disable learned data** | **View**: Insights screen (aggregates + raw 20-event log). **Reset**: Settings → "Delete all data" wipes weights, history, and open log. **Disable**: Settings → "Adaptive learning" toggle freezes the model — suggestions keep using what's already learned, but feedback stops changing it. |
| **Promote healthy digital habits** | `usageTracker.ts` keeps a rolling local log of app-open timestamps and flags compulsive checking (6+ opens/hour) — the Home screen surfaces a break nudge when it detects this pattern, and the bandit itself learns when you actually respond to break/stretch suggestions. |

## Why this counts as "on-device AI with adaptive behavior learning"

The core is `src/ai/adaptiveEngine.ts`: a **contextual multi-armed bandit**.

- Each suggestion ("arm") has its own linear model over context features
  (time of day, weekday/weekend, your recent acceptance rate, time since last
  open).
- Every time you tap **Do it / Later / Not now**, the engine runs one step of
  online stochastic gradient descent to update that arm's weights — no batch
  training, no server round-trip, learning happens the instant you interact.
- Suggestion selection uses **epsilon-greedy exploration**: early on the app
  explores suggestions fairly randomly, then increasingly exploits whichever
  ones your history says you actually accept. Epsilon decays automatically as
  interactions accumulate.
- All weights persist locally via `AsyncStorage`; every interaction is logged
  to a local `expo-sqlite` database for the Insights screen.

**Nothing here calls a server or an external AI API.** The app makes zero
network requests — you can check `app.json` and confirm no network
permissions are declared beyond what Expo itself needs.

## Project structure

```
App.tsx                        entry point
src/
  ai/
    adaptiveEngine.ts           the bandit: choose(), update(), persistence
    suggestions.ts              suggestion catalog + context vector builder
  db/
    database.ts                 local SQLite: event log, accept-rate queries
  services/
    privacyManager.ts           local data export (via Share sheet) + full wipe
    usageTracker.ts             compulsive app-checking detector (local rolling log)
    settingsStore.ts            adaptive-learning on/off flag
  screens/
    HomeScreen.tsx               the companion card, feedback buttons, break nudges
    InsightsScreen.tsx           aggregates + raw interaction log, all local
    SettingsScreen.tsx           privacy statement, learning toggle, export, delete-all
  navigation/index.tsx           stack navigator
  components/BarRow.tsx          dependency-free bar chart
  types/index.ts                 shared TS types
```

## Running it

```bash
npm install
npx expo install --fix   # aligns dependency versions with the Expo SDK
npx expo start
```

Then scan the QR code with **Expo Go** on your phone (Android or iOS), or
press `a` / `i` for an emulator.

## Suggested demo flow for your presentation

1. Open the app — it picks a suggestion (mention it's exploring since it has
   no history yet).
2. Tap **Do it** a few times on the same suggestion type across a couple of
   reloads, **Not now** on others.
3. Reload the app rapidly 5-6 times in under an hour — show the compulsive-
   checking banner appear on Home. This is the healthy-digital-habits
   constraint made concrete, not just a generic wellness tip.
4. Open **Insights** — show the acceptance-rate bars shifting, the
   exploration percentage decaying, and the raw event log.
5. Open **Settings** — toggle **Adaptive learning off**, show that
   suggestions still work but a banner confirms feedback is no longer
   changing the model. Then demonstrate **Export my data** (share sheet,
   all local JSON) and **Delete all data** (full reset).

## Possible extensions

- Swap the linear bandit for a small on-device neural net using
  `@tensorflow/tfjs-react-native` if you want to say "neural network"
  explicitly in your report — the interface (`choose`/`update`) stays the same.
- Add local notifications (`expo-notifications`) so the companion can nudge
  you proactively instead of only reacting to app opens.
- Encrypt the SQLite file at rest with `expo-sqlite`'s SQLCipher support for
  an extra privacy claim.
