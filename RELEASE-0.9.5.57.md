# LotKeys TEST 0.9.5.57 — Vehicle upload recovery

Web build 095057 follows TEST .56 at f93c9acff449a671240001d0923a9eb2ffad09b1.
The existing signed Android connector is 0.9.5.46. Two-digit release counters
advance from 0.1.99 to 0.2.00.

A manual Profile Sync can resume a saved foundation plan before the Android
job ID has been recorded. Android receives the same plan and reserved Drive
destinations. A completed matching job can supply its receipt without
restaging media. A blank receipt from another edit or context is retained
for review.

Regression check: `node --test tests/deferred-save.test.js tests/native-vehicle-handoff.test.js`.
Release checks: `node --test tests/*.test.js` and JavaScript syntax checks.
Device check pending: open the existing SC1749A profile on the original phone
and tap Sync. Confirm the profile completes and all expected media and the
Vehicle Info Directory appear once in the correct Drive folders.
