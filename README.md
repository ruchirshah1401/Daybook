# Daybook for Android and the browser

- `web/` is Daybook itself, the same files as the Claude version. `src/` adds the online copy (Firebase), phone alerts, backups and updates.
- `npm run build` makes `www/`; `npm run release` also makes `site/` (browser version, `update.json`, update bundle), which GitHub Pages serves.
- `app.config.json` holds the Firebase web config (`firebase`) and the address of `update.json` (`updates`). Neither is secret; `firestore.rules` protects the data.
- App file: `npx cap sync android`, then `./gradlew assembleRelease` in `android/` with DAYBOOK_KEYSTORE and DAYBOOK_KEYSTORE_PASSWORD set. Raise `nativeVersion` in package.json when `android/` or a plugin changes. The signing key must never be committed, and every app file must use the same one.
- Tests: `npm test`; `PW=<playwright> node test/phone.cjs node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js`; `firebase emulators:exec --project demo-daybook "node test/sync.cjs"`.
