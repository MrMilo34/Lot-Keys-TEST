# LotKeys Directory • DIR.5 HTTP pilot and promotion record

Private synthetic test built from draft #33 DIR.4 `da573f6462d8e767778d77dc9b2b4fb91553473a`. No public service, new APK, Google access, notifications or release. TEST main is still .57. The old DIR.3 standalone remains offline.

## Reproduce

Use the PR revision containing this record in a disposable checkout. Run at the repository root with Node 24 and FFmpeg with libvpx, drawtext, fontconfig, a sans font and librsvg. The browser test also needs Playwright and a compatible Chromium executable. Keep terminal output private. Do not use a real account.

```sh
node --test tests/*.test.js
CHROMIUM=/path/to/chromium node tests/directory-pilot.cjs
node directory-lab/pilot.cjs
```

The last command is optional and requires an interactive terminal. Open the printed staff address on that machine. Use one of the three temporary synthetic staff codes from the terminal. Each code works once for ten minutes. Sign in as Alex at Pine, tap DEMO-12 in Inventory and use Copy Vehicle Directory Link. Paste into an incognito browser on the same computer. Return to the staff dialog to revoke. Manage temporary links on Inventory also works after reload. Sam and Lake fixtures need separate staff browser contexts. End the process to discard all sessions and links. No file or URL from this local run should be sent to anyone.

## What was verified

- Node 24.24.0, Chromium 149 using Playwright with a 390 × 844 touch viewport. The real extracted Inventory, card, Vehicle Profile, optional FB control, preview and Copy code drove an actual Clipboard API write with browser clipboard permission. A new browser context read the resulting loopback URL over HTTP. Customer contexts had no signed-in state, no cookies, no download and no external HTTP request. No mocked fetch responses.
- Alex's default page displayed the sample 2024 Honda CR-V Sport, two playable WebM videos and three photos. Switching to photos paused playback. The gallery opened, selected the last thumbnail and closed. An opt-in link had four photos. The first link retained its original selection after forwarding and subsequent Sam access. Sam had his own name and different More photo bytes. An identical stock number in Lake stayed separate.
- The tests denied an injected sender, foreign vehicle, another user's FB selection, mismatched staff binding, missing staff authentication and foreign revocation. A partial video request returned 206 and an out-of-bounds range returned 416. Invalid, revoked and expired tokens returned 404 for page, details, status, video and photo. Expiry used an injected clock. An independent earlier link survived revocation of the second. No claim about recalling media already downloaded or buffered.
- 568 Node tests passed. Eight inline scripts parsed. The separate pilot browser command runs outside the ordinary CI suite. No physical phone, Safari, off-device network, live Google data, actual dealer listing or report, TLS, staging proxy or hosted link tested. Clipboard permission and playback codecs still need physical phone checks. No customer open tracking or messaging.

## Implementation limits

The isolated staff bundle injects the issuer. The normal app has none. Its PDF fallback, tag and private storage pass are unchanged. The initial local lab remains separate. This service does not accept uploads or caller-supplied users or URLs. It independently runs the current sender, membership, listing and media resolver code against synthetic in-memory accounts and files. Only a Store-bound vehicle ID and FB flag are publish inputs. It loads approved media before returning a receipt. A 128-bit random bearer token identifies an immutable copy for 30 minutes. Anyone holding it can view or forward it until expiry or revocation. It cannot establish who watched. There is no Drive URL or credential in the customer page. Previews use a bundled synthetic destination map. The synthetic listing and report destinations are omitted from the guest.

Only one Node process is supported. There are at most 30 active shares and three one-time staff invitations. Sessions expire after an hour. Restart invalidates everything. This is a disposable pilot and cannot serve real inventory. A real release requires authenticated LotKeys membership and approved media retrieval on the trusted side, persistent revocation and retention decisions, operational rate and storage limits, and a separate privacy and delivery review.

## Minimum external test decision

Approve **one disposable synthetic-only HTTPS pilot at the proposed hostname** `directory-test.lot-keys.ca` on a LotKeys-controlled host with an existing TLS reverse proxy, or identify an approved host if none exists. No such runtime or cost allowance was verified. GitHub Pages serves the static applications. The Store processor and Enigma Firebase are not available as Directory hosts under these instructions. No provider selected, account created, DNS edited or cost assumed.

- The host operator needs an isolated checkout, private interactive shell, Node and FFmpeg as above. Bind only loopback with `LK_PILOT_ORIGIN=https://directory-test.lot-keys.ca LK_PORT=8787 node directory-lab/pilot.cjs`. Never use production or TEST app paths. A separate approval is needed for any new DNS, certificate, hosting expense or public exposure.
- Terminate TLS on the isolated host. Preserve the exact Host, request Origin, media Range and no-store headers. Proxy to 127.0.0.1 port 8787. Restrict /staff/ to the tester network and private one-time codes. Allow signed-out GET and HEAD only for /d/ and its media, /viewer.js and /page.css. Disable caching, access logs containing token paths, analytics, request-body capture and indexing. Rate-limit requests. Keep the app and operator console inaccessible otherwise.
- On an authorized phone off the staff network, open the copied sample URL over cellular without a Google account or app. Check inline playback, photos, sender, Store and FB selection, no download or sign-in, forwarding, removal and expiry on fresh loads and media requests. Check Chrome and Safari separately. Stop the process and remove the temporary route afterwards. A local browser pass alone cannot meet this condition.

## Read-only regular release comparison

Regular main `b0aa6ee5d0c5a05b2c35c8e60a7a4a4b8a7ddac0` (0.9.5.50 / 095050) matches lot-keys.ca. GitHub's latest public github-pages deployment reported main at this exact SHA. The settings endpoint was unavailable, so treat any merge to main as publishing. Its validation workflow runs on main pushes and PRs. The three independently fetched Git blob IDs were:

| Regular path | Git blob |
| --- | --- |
| index.html | fedb40b0a158e8a345cb50e931f0b38a6665842b |
| version.json | d9e467bdb2a1ea3841cb7a69b44394ad75e10cf9 |
| sw.js | 184d90fc92c715dfa9cd6faa060a3e7330ca4e5a |

The regular source archive restored into an empty index with identical tree `f032b4e67fbd3ccd15e686bcadd71fbf5b2d4222`. The durable recovery reference is the exact regular commit above. Temporary archive SHA-256 `b48706ea06824fd76d1778392b99aea893cc88e908026050cb7917995ab81a48`. Restore through a reviewed revert PR and check served files and cache. Never force push, reset accounts, clear IndexedDB or uninstall.

TEST main `96801cf9f2620e318040099a759d7ad8e6bf628b` (0.9.5.57 / 095057) matched the served TEST index blob `9c26070e15758f71278eb3917902514ca32b896f`. Draft #33 is additional unpublished work. Comparing regular main to TEST main yielded 47 files changed, 2,837 insertions and 732 deletions. Both use autolister-v1 version 2 and matching Google scope and client declaration lines. This does not prove saved-data compatibility. Check old profiles, Store isolation, upload recovery and cached authorization in synthetic upgrade tests. Changes include .51–.56 vehicle history checklist, report ingestion, licensed-name settings and .57 vehicle upload recovery. No processor source delta. TEST includes APK downloads and an Android workflow that regular does not ship. Extension URLs, styles, publishing checks and release metadata also differ.

**Promotion remains conditional.** After off-device acceptance, first qualify a real TEST release with the approved issuer and actual media policy. Start a regular PR from the then-current regular baseline. Port the verified user-facing changes required for parity, reviewing the intervening history and upload changes separately. Retain regular CNAME, domain, authentication defaults, stylesheet split, manifest, extension URLs and artifacts, release checks, signing and privacy settings. Exclude synthetic fixtures, local server, credentials, TEST downloads and configuration. Regenerate coherent regular metadata, service worker and checksums. Run production preservation, Node, DOM, responsive browser, saved-data upgrade and rollback checks. Verify the hosted flow against the exact candidate before any merge and verify served hashes afterwards.
