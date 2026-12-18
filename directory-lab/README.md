# LotKeys Directory and listing photos • draft for review

Base TEST 0.9.5.57 at 96801cf9f2620e318040099a759d7ad8e6bf628b. This draft keeps the .57 metadata. Android remains .46. No merge, deployment, Google configuration change, live access change or migration. To discard the draft keep TEST main as it is.

## What can be tried

In the draft web app the existing Directory open icon on a processed vehicle opens an HTML preview with the salesperson name and Store information. It offers locally available vehicle video or a file picker. Open PDF and Copy PDF Link keep working during validation. The PDF and processor contracts remain intact. Selection in the preview never uploads the file. Check existing public folder links with a signed-out browser before any real sharing. A local sharing flag cannot prove current external access.

My Facebook Listing Photos is conditional on access to Listings and a matching saved listing, current personal storage, Store, vehicle and confirmed photo. It opens the user's existing vehicle group Photos folder. Multiple listings for one vehicle share that folder. Missing, empty, ambiguous or mixed folders stay hidden. The lookup only reads metadata. Existing More Media is independent. Reopen after syncing if the workspace is still being populated.

A full resumable receipt avoids a second metadata request for regular-user contributions. Incomplete receipts still fetch details. Listing photo transfers use at most two workers with distinct IDs. Data Saver and known slower networks use one. Existing resume keys, accepted-file lookup, .57 native recovery and Android are preserved. This does not establish transfer speed or lock-screen completion.

## Isolated link lab

Run `node directory-lab/server.js` with Node 22 or later from the project root. Open the private studio URL printed in the terminal. Keep that tab open. Use sample information only. Choose an optional short MP4 or WebM, adjust the sample owner template, create a link and open the customer page in another tab on that computer. Activity appears in the studio. Revoke the link or stop the process to remove access. A reload of the studio requires the original private studio URL. Revocation prevents future requests but cannot withdraw downloaded bytes.

The loopback-only lab uses generated capability tokens, a 30-minute lifetime, 10 pages and 64 MiB total video in memory. It accepts no Google credentials. Files stream to the local browser with range support. Events are first visible open after 1.2 seconds or intentional playback, then first actual playback after user interaction. Suppression of raw GETs and duplicates reduces false positives. A forwarded link or a scripted browser can still generate signals. No viewer identity is proven. No phone number, IP log or fingerprint is collected. Use only locally. Never expose this server on a network.

## Evidence and remaining gates

- `node --test tests/*.test.js` passed 549 tests. New fixtures cover personal folder selection, mixed assets, projection, concurrent errors and progress, complete and incomplete receipts, link privacy and revocation.
- `CHROMIUM=/path/to/chromium node tests/directory-browser.cjs` with Playwright passed at 390 px using generated VP8, missing and corrupt videos, view and start signals, revocation and PDF fallback. No external HTTP or live Drive in that check.
- Before a public link cutover, choose an approved HTTPS service with authenticated Store membership, admin-only template writes, seller ownership, revocable per-send links, explicit media publication, retention and deletion, secure event delivery and rate limits. Keep private listing assets out. The lab simulates one publisher and editable defaults. The app does not yet persist an HTML template, publish customer links or deliver push alerts. Do not route private Drive credentials through the viewer.
- Benchmark identical files and networks on real phones as regular users, including offline retry, switching apps and lock. Check accepted Drive counts, access across two accounts and separate Stores, and customer readiness before removing PDF fallback. No comparable timings can be inferred from recordings.
- Keep Google sign-in and Store approval separate. Current full Drive access is restricted. Review Google production verification or prototype per-file access with Picker against existing shared Store workflows first. Do not remove scopes until existing uploads, processor handoff and recovery pass. Public customer pages should not require a Google test-user entry.

[Google publishing status](https://support.google.com/cloud/answer/15549945?hl=en) · [Drive scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) · [Restricted scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification)
