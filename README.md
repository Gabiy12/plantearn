# PlantEarn

Willow Creek is an interactive isometric farm built with React, TypeScript, React Three Fiber and Firebase. The guest farm starts with crops at different stages so you can harvest immediately. Guest progress stays in the browser. A verified account starts with six empty plots, one Starter Seedling and zero coins.

## Run locally

Use Node.js 22.12 or newer. Run `npm ci` and `npm run dev` from the project directory. Open the local address printed by Vite. The guest game works without Firebase credentials.

Drag to pan, scroll to zoom and right-drag to rotate. On touchscreens, use two fingers for rotation and zoom. Select tools with keys 1 through 4. Tap the greenhouse to shop, the barn to open inventory and the well to select the watering can. Settings includes graphics quality, a 2D mode and account access.

## Firebase deployment

Enable Email/Password authentication, Firestore and Storage in your Firebase project. Copy `.env.example` to `.env.local` and fill in the web app configuration. Install the backend dependencies with `npm ci --prefix functions`. Run `npm run build`, then deploy with `firebase deploy --project YOUR_PROJECT_ID` from an authorized Firebase CLI session. Cloud Functions uses Node.js 22. The hosting configuration serves the production build and PWA.

Verified users can access their own farm. A trusted administrator must assign the Firebase Auth custom claim `admin: true` to a verified operator account before Game management appears in Settings. Sign in again after changing claims.

Callable functions own farm mutations. Each harvest checks elapsed server time and water requirements. The function commits the new cycle, integer coin balance and action receipt together. Request IDs make retries idempotent. Changing a plant definition affects future plantings. Farm documents retain the cycle settings used when each crop was planted.

The **Game management → Peso prices** panel sets real PHP prices per plot and by plant rarity. The initial prices are ₱150 for one plot and ₱20 for a common plant. Leave higher tiers blank until they are ready for sale. Each price is stored in centavos. Harvests credit virtual coins. Cash redemption is disabled.

The optional PayMongo integration uses hosted GCash checkout. Set the backend Firebase secrets `PAYMONGO_SECRET_KEY` and `PAYMONGO_WEBHOOK_SECRET`, and the Functions parameter `FARM_PUBLIC_URL` to the public HTTPS game origin. Register the deployed `paymongoWebhook` for `checkout_session.payment.paid`. Use matching test-mode credentials and webhook signing secret in staging. Verified players can buy ₱20, ₱50, ₱100 and ₱200 packs through **Wallet → Buy PLANTCOINS**. The server records the admin rate at checkout and credits confirmed purchases once. Purchased coins are excluded from leaderboard earnings and funded withdrawals. [PayMongo hosted checkout](https://docs.paymongo.com/docs/payment-channels-hosted-checkout)

Spring Meadow, Blossom Orchard and Autumn Meadow are free in the store’s Designs tab. The leaderboard ranks verified farms by lifetime virtual coins from harvests and claimed missions. Spending coins preserves that total. Equal scores share a rank. Harvest and XP rankings are also available.

## Verification

### Manual promotional payouts

In **Game management → Farm settings**, enter the independently funded promotional budget in PHP centavos. Under **Withdrawals**, publish the promotion terms, enable requests and credit eligible farmer UIDs. Each credit consumes part of the budget. Gameplay coins and store purchases never credit a reward wallet.

Verified farmers use **Wallet → Withdraw rewards** to submit an amount and a GCash or Maya mobile number or PayPal email address. The requested amount is reserved. An administrator claims the request, sends the transfer through the selected provider, and records its transaction reference. Rejecting an unpaid request restores the reserved amount. Requests are closed by default.

Run `npm test` for the game rules and `npm run build` for type checking and bundling.

With Chrome installed, serve the production build using `npx vite preview --configLoader native`. Set `PLANTEARN_TEST_URL` to the printed address and run `node tests/browser.mjs` to exercise the desktop, mobile and offline flows.

For integration checks, start the Firebase Auth and Firestore emulators with `firebase emulators:start --only auth,firestore --project demo-plantearn`. Set `GCLOUD_PROJECT=demo-plantearn`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8087` and `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9097` in a separate terminal. Run `node tests/firebase-emulator.mjs`. The test uses fresh user IDs and refuses to run against a production project.

Original compressed GLB plant models, ambient audio and artwork are included under `public`. To regenerate them, run `node scripts/assets.mjs` and `node --experimental-strip-types scripts/meadow.mjs`.

