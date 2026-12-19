# LotKeys Directory • Private pilot and promotion record

## DIR.9 • Private sender and document preview

Build .57 DIR.9 continues the [DIR.8 audit](https://github.com/MrMilo34/Lot-Keys-TEST/commit/98a55a5c658f0ff1cdf93d2a1bfd511faf1dcd94) on TEST main `96801cf9f2620e318040099a759d7ad8e6bf628b`. The exact tested Git revision is the DIR.9 source link on [draft #33](https://github.com/MrMilo34/Lot-Keys-TEST/pull/33). The private Galaxy HTML has SHA-256 `34b449e129591c2e56a5cd0faa63052d8d37c0e3f0f6e0f9853b540976a3329e`. The private artwork and packaged HTML stay outside the repository.

### Phone check

Open Inventory → DEMO-12 → Copy Vehicle Directory Link → View customer page. In Alex · Pine and Sam · Pine, the same profile was created by Alex. Each person gets the same two base photos and walk-around, plus their own More photo, video and document. Open Documents and expand each sample to see the shared inspection summary and the selected sender’s notes. Alex has a Facebook listing. Select Include FB Photos, copy, close the preview and copy again. Expect four photos then three. Sam has no listing in this phone sample. Alex · Lake has the same stock number in another Store and no eligible documents. Copy in this standalone preview does not create a real share.

### What changed

- Profile resolution accepts the web markers or the processor’s exact role and vehicle properties under the expected Inventory, profile, Shared and child IDs. Conflicting Store or vehicle tags, wrong parents, duplicates and ambiguous folders fail closed. No name-only lookup. The original creator can share without having More.
- The single Documents control combines eligible inspection PDFs with only the current sender’s customer-facing More PDFs. Duplicate IDs and revisions are filtered. Personal documents need the authenticated More path, ownership and matching contribution identity. Internal, private, shortcut, other-sender and unknown-access files stay out. Each guest link rechecks the bound item, access and revision before redirecting to an individual Drive file. The pilot no longer offers a folder redirect. A removed item cannot silently resolve to another slot. No second approval UI. Existing staff buttons, legacy PDF generation and storage remain in place.
- The Copy handler consumes the checkbox synchronously for each share. The tag can preview the pending selection. Existing issued links keep their own selections and original attribution.

### Evidence and limits

All 577 Node tests and changed-script syntax checks passed. The new sender regression uses the real Copy handler on DEMO-12 with both listing owners, a creator without More, combined, base-only, sender-only and absent documents, approval changes, mixed folders and conflicting processor metadata. The mobile Chromium offline test used the actual profile entry point. The local HTTP check used a real browser clipboard and clean guest contexts, confirmed Facebook off/on/off across consecutive shares and checked the previous link. Loopback HTTPS checks in mobile Chromium 149 and WebKit 26.5 verified simulated playback and item-specific redirects, stable slots, revoked access and sender isolation. Google requests were intercepted or redirects inspected without following them. Run the DIR.8 commands below using the DIR.9 source and matching private artwork.

No deployment, hosting, real customer data, account or Drive permission changes. The live server metadata adapter, hosted off-device delivery, actual Google guest document viewing and signed-out inline playback on physical phones remain unverified. Prior Drive playback limitations still apply. Removing a LotKeys share cannot revoke a previously disclosed Drive link.

## DIR.8 verification • Sender and document rules for the next private preview

Checked [DIR.8 47ac93db48e69bf2b60dac3f4b6958febec3266a](https://github.com/MrMilo34/Lot-Keys-TEST/commit/47ac93db48e69bf2b60dac3f4b6958febec3266a) on TEST .57 `96801cf9f2620e318040099a759d7ad8e6bf628b`. Review only. This clarification supersedes the earlier PDF-first plan, the three folder buttons and any requirement to render document contents inline.

### Agreed behavior

- Use the authenticated sender’s saved name and the exact Store and vehicle IDs. All authorized senders start with the dealership’s customer-facing vehicle photos, videos and documents. The original creator can continue using the base profile without a separate More folder. Automatically include only the current sender’s customer-facing More photos, videos and documents for this vehicle. Never traverse a colleague’s More folder. Use the existing customer-facing classifications and check scope and visibility without another staff approval step.
- Keep the existing staff layout and Open Shared Folder. Only the sender’s own matching Facebook listing with eligible photos enables Open Vehicle Listing Photos and Include FB Photos. Start every new share with Facebook off. Never carry consent over from a previous share.
- Keep photos and video inline. Prefer a single Documents action on the customer HTML when either source contains an eligible document. A combined list can open individual files in Drive if a signed-out buyer can view them. Separate Documents and More Documents actions are acceptable for the first pass only if combining is impractical. Hide empty sources. Never expose a parent folder, a mixed folder, private files, unknown visibility or another sender’s files. Do not expand permissions to make a link work.

### Results and remaining cases

All 573 existing Node tests passed. The shipped synthetic Galaxy example covers Alex and Sam on Pine’s DEMO-12 with different personal media, only Alex’s listing and a shared sample inspection. Lake is a different Store. The examples instantiate separate account fixtures, give both Pine reps More folders and omit More Documents. The HTTPS Drive test uses Alex-bound records and expects Sam to have no videos or documents. That negative check covers isolation only. It does not establish that both senders receive a shared base.

Additional in-memory checks used the existing DEMO-12 profile, actual profile Copy handler, listing resolver, media selection and loader functions with synthetic data. These checks are independent of the 573 tests. No real Store, Drive or browser session was used.

1. With Alex as creator and no More folder, the base yielded two photos and one video. Sam on the same vehicle got those plus Sam’s one photo and one video. Adding distinct listing fixtures for both reps exposed only their own matching listing. Each had three photos and two videos by default, four photos and two videos on opt-in. Recorded folder queries did not enter the other rep’s More or listing library.
2. **Per-share consent gap.** After that opt-in, pressing Copy again on the same open profile without touching the checkbox still included the Facebook photo. The profile initializes the checkbox once. The next preview should consume that selection for one share and test a fresh Copy without reselecting.
3. **Document gap.** The app already defines moreDocuments under customer media. A synthetic eligible sender document placed there was never read. The standalone preview displays a base sample only. The HTTPS pilot validates a single profile PDF folder and redirects to that folder. It has no combined file list or sender document resolution. Test base-only, sender-only, both, neither, duplicate, revoked, private, other-rep and mixed contents. Check signed-out file viewing separately.
4. **Base media compatibility gap.** In a second synthetic check, replacing only the web folder markers with the processor’s lotkeysRole and lotkeysVehicleId properties (processor/Code.gs, official structure) caused the profile photo and video sources to be skipped. The creator with no More then received zero photos and zero videos. Sam saw only personal items, including a duplicate of the front image. The web resolver currently expects lotkeysVehicleShared, lotkeysVehiclePhotos and lotkeysVehicleVideos. Verify both property formats against the exact Store and vehicle hierarchy, without a folder-name fallback. This is a fixture finding, not evidence of a live Store failure.

No app changes, new prompts, permissions, live data, processor changes, deployment or physical-device checks in this audit.

## DIR.8 • Conditional Documents action

Private revision of DIR.7 `a56e600a7cae353a8b894a43285e508d9012339f` on TEST .57 `96801cf9f2620e318040099a759d7ad8e6bf628b`. This replaces the three folder buttons described below. The existing staff Open Shared Folder action and customer media viewer remain. There is no separate folder heading, Photos folder link or Videos folder link. The guest server also rejects both redundant folder routes. Documents appears after CARFAX only for verified, nonempty, customer-only contents. The private pilot checks at Copy, page load and folder open. If a folder empties after the page opens, the old link is blocked and the button disappears on reload. This pilot supports approved inspection PDFs. The Vehicle Information Sheet stays out of the share flow.

To check the offline Galaxy preview, choose Alex · Pine, open DEMO-12, tap Copy Vehicle Directory Link, then View customer page. Documents opens a sample inspection summary. Repeat with Alex · Lake to see an empty folder with no button. The gallery and video toggle remain in both. Preview SHA-256 `2dd4a51283f90837fc01d6586654c985ed1dc1b3904a49393c1170315a1cc7a6`.

All 573 Node tests, syntax checks, offline integrated Chromium run, local HTTP and simulated HTTPS checks passed. Chromium 149 and WebKit 26.5 verified the single Documents action, suppression on an empty folder, denied access after approval removal, and blocked photo and video folder URLs. Synthetic media only. The real Drive adapter, external hosting, signed-out Google playback and physical phone checks remain outstanding. No change to live sharing, TEST main, production, Android, the processor or existing data.

## DIR.7 • HTML Directory and customer files

Private candidate based on DIR.6 record `dafca7593c9cc7f76be0e96d21da36e09928adfb`. [Draft #33](https://github.com/MrMilo34/Lot-Keys-TEST/pull/33) on TEST .57 `96801cf9f2620e318040099a759d7ad8e6bf628b`. No release or change to main, production, Android, Drive access or processor deployments. This supersedes DIR.6's proposed PDF-first acceptance flow.

The customer starts with the HTML Vehicle Directory. Inventory → DEMO-12 → Copy Vehicle Directory Link → View customer page. The tag previews the same Directory. Neither action opens, copies or falls back to the Vehicle Information Sheet. Existing files are untouched. Legacy PDF generation still supports the upload, native receipt and archive formats. Retiring that background job needs a compatible change to those formats. Inspection PDF documents remain a distinct type of customer file.

The private Galaxy file (SHA-256 `e7855d83cd56333dcd37f92c2025c8c318c6282f23530e1a44b47f67065016da`) was built using the hash-checked private artwork input. Pine Ridge shows **Vehicle files · View only** with three synthetic folders. Only vehicle profile photos and video appear there. The document is illustrative. The individual sender’s extras and optional Facebook photos stay in the main gallery. Lakeview omits the folder row. External actions, clipboard and publishing are offline in the file. No real media or folder IDs were added to source.

### Access and limits

- In the private HTTPS pilot, an injected trusted server lookup supplies a complete current inventory with independently verified Store, vehicle, sender, parent, item revisions, customer approvals and signed-out access. No live adapter is installed. The individual photos, videos and documents routes recheck the corresponding folder and every child on each open. Empty, incomplete, mixed, changed, private, staff, personal, shortcut and conflicting-permission cases fail closed. Only approved image, video and inspection PDF types qualify. Generic links to the Shared parent are never offered.
- Existing sync code can grant anyone-reader on the entire Shared parent. The browser consults publicShareEnabled and a cached publicShareReady flag. The processor calls lkSetAnyoneReader_ on the parent. Neither is evidence that the three folders are safe. No sharing changes in this iteration. Before live use, verify customer-only destinations, inheritance and future uploads. A hidden button cannot protect something already public. Existing editors retain their own roles. Anyone with a Drive link can forward it. A LotKeys revocation blocks new resolutions but cannot retract a revealed Drive link.
- The real signed-out inline playback result from DIR.6 remains unverified. The owner reports the sharing adjustment appears to help. A Drive page loading is insufficient to demonstrate inline playback or seeking.

### Verification

573 Node tests passed and changed scripts passed syntax checks. The offline integrated Chromium check exercised Inventory, both profile actions, the three folder views, sender separation, identical stock across Stores, FB off/on, gallery and playback without external requests. The local HTTP pilot verified real browser clipboard, a fresh guest, range playback, forwarding, expiry and revocation. In loopback HTTPS, mobile-size Chromium 149 and WebKit 26.5 played the intercepted synthetic clips. The three folder links returned the expected redirects without following them to Google. Changed approval, mismatched sender and revocation blocked access. No real Drive metadata, customer device, cellular network or hosted link was exercised.

Reproduce with the DIR.6 commands below and the matching private artwork input for `node tools/package-directory-integrated.cjs INPUT OUTPUT`, then `CHROMIUM=/path/to/chromium node tests/directory-integrated.cjs OUTPUT`. For a headless-only WebKit runtime set LK_WEBKIT_PATH to its Playwright launcher. Next acceptance test requires an isolated HTTPS guest URL and a verified customer-only sample set. Open from a signed-out phone, play and seek inline, inspect each customer folder and file without login, confirm no edit or delete, and retest revocation. Keep dealership data out of the pilot.

## DIR.6 follow-up • Signed-out Drive check

**Result: playback unverified.** Tested [DIR.6 source deb750ed1080fe05a339028d27d6929e4d64ffcf](https://github.com/MrMilo34/Lot-Keys-TEST/commit/deb750ed1080fe05a339028d27d6929e4d64ffcf), tree `511ff789d9838da58e7ba1bbce6ed8537411483d`. No app or access changes. This follow-up supersedes the earlier need for a sample. The tester already supplied a specific file. No other Drive item was opened.

- The direct file page was checked first in fresh, signed-out mobile-width Chromium 149 and WebKit 26.5 contexts. The isolated Chromium runtime used the environment's network proxy and existing public CA roots. Both browsers reached the Drive viewer and its nested player. The final direct check showed HTTP 200, an optional sign-in control and no observed mandatory login or cookie prompt. Browser cookie counts started at zero and ended at one in Chromium and three in WebKit. Some background requests returned errors, including 401 and 429. Their relationship to playback is unknown.
- The local HTTPS pilot used synthetic staff and Inventory data. Inventory → Vehicle Profile → Copy Vehicle Directory Link wrote a temporary LotKeys URL to the browser clipboard. The test harness substituted the one authorized file reference in memory at the scoped guest response, after checking the fixture receipt. This tests rendering only. Real Store discovery, file eligibility and authenticated issuance were not tested. The browser requested the real file-specific preview. Google player and media responses were not simulated.
- In both fresh guest contexts the Drive preview returned HTTP 200. The LotKeys page stayed in place, with no popups or downloads. No mandatory login or cookie prompt was observed. Cookie counts remained zero. WebKit logged a presentation sandbox warning. No cookie settings were changed. Neither the warning nor the different cookie counts establish a cause.
- Direct and embedded playback checks reached the inner video element, including nested Google player frames. After tapping Play and attempting muted playback, the play request remained pending. No current source, decoded frame, advancing playhead or seekable range was observed. Seeking could not be verified. Returning to photos removed the frame. Revoking the pilot link prevented further file resolution through that link. It cannot revoke a Google URL already exposed.
- 27 focused local Node tests passed across Directory, Copy, file approval and common HTML storage. Earlier synthetic successes do not count as playback of the supplied file. No physical phone, external deployment, real Store or live customer links were used. No real file identifiers, screenshots or media retained in this record.

### Safe next check

Open the existing file link in a signed-out private window on a physical phone over cellular. Check that the counter advances and dragging forward resumes playback. Report browser, result and any prompt without forwarding the link again. If direct playback works, compare the same file inside the actual viewer on a separately authorized device-accessible HTTPS test. No permission widening is needed for this check.

Keep the full signed-out path pending until inline playback passes. The starting point is Vehicle Information Sheet.pdf. Both the web generator and the Store processor link to Photos, Videos, and Inspections & Documents. In a fresh signed-out session, open the PDF, follow each intended customer-facing folder link and open each customer-approved file inside it. Test photo display, inline video playback and seeking, and document viewing without a sign-in or forced download. Check denied, expired and revoked access at each step. Do not expose staff folders or mixed-content folders. Where the underlying folder is unsuitable, use a customer-only collection of individually approved items without changing Drive permissions. Preserve Store, vehicle and sender boundaries, including opt-in Facebook photos. Exclude private files, unknown permissions and other users' media. The existing PDF and sharing settings are unchanged. This path has been inspected in source only. Synthetic PDF and photo regressions and signed-out device validation are pending.

## DIR.6 • Private Drive-reference rehearsal

[Draft #33](https://github.com/MrMilo34/Lot-Keys-TEST/pull/33) continues DIR.5 `d088bfd2bda7ff4d35cf7d47d9ab788d40f87b4c`. That commit is the previous private pilot checkpoint. TEST main stays at `96801cf9f2620e318040099a759d7ad8e6bf628b` (0.9.5.57 / 095057). No change to production .50, Android .46, Drive, PDFs, DNS, customer links, hosting or notifications.

### Reproduce locally

Use the checkout at the DIR.6 commit recorded at the top of PR #33. Run from the repository root with the DIR.5 prerequisites below, OpenSSL and Playwright browsers. The HTTPS test generates a one-day loopback certificate in memory. The test contexts accept that local certificate. Never use this configuration on a public listener. Use an empty private output folder for optional screenshots.

```sh
node --test tests/*.test.js
CHROMIUM=/path/to/chromium node tests/directory-pilot.cjs
CHROMIUM=/path/to/chromium LK_WEBKIT=1 LK_SHOTS=/path/to/private-output node tests/directory-drive.cjs
```

The last command intercepts every external request. It substitutes a synthetic cross-origin player only at the two exact fixture file-preview endpoints. It never contacts Google. The ordinary local CLI below continues to use DIR.5 sample bytes. The new Drive adapter is injected only by the private test. No production issuer or live metadata adapter is installed.

### Scope and evidence

- The Chromium staff test signs in with a disposable synthetic session, opens Inventory → DEMO-12 → Copy Vehicle Directory Link and reads the real browser clipboard with permission. The signed-out mobile tests use 390 × 844 contexts in Chromium 149.0.7827.0 and WebKit 26.5. Both decoded the synthetic WebM frames, advanced playback time with a real video element inside the fixture, switched to the second clip, stopped the frame for photos and reopened it. No top-level navigation, popup, download or external traffic. Playback was programmatically started muted in the synthetic frame. This does not establish a human tap, audible playback, Google playback or notification events.
- A registered Store, vehicle, sender and file revision must pass existing selection checks and an explicit approval check. The server retains per-file references. Before each frame mount the server rechecks token lifetime, access, visibility, revision, file type and sender. A missing, stale or unverified clip yields no file ID. The guest gets only the allowed file identifier via the token-scoped endpoint. The viewer constructs the fixed HTTPS Drive file preview path with no referrer, no popup or top navigation permission and no folder link. The reference path never calls the video byte loader or serves the video through LotKeys. Test-only footage is generated locally.
- The current fixture omits real dealer and report destinations from the guest. Staff preview assertions cover the individual listing URL, CARFAX, directions and PDF controls. The existing DIR.5 browser test passed independently. FB opt-in, changed approval, revoked references, missing clips and a different sender were tested. All 571 Node tests passed. No physical Galaxy or iPhone, mobile network, hosted clone or actual signed-out Google playback was verified.
- Public sample candidates from the [focus-peaking test project](https://github.com/ashwithamary/focus-peaking-application) and [H5P public video example](https://h5p.org/node/1376784) returned HTTP 401 from this environment at the file-preview endpoint. Neither was used in the pilot. This does not establish whether the cause was the file permission or the test network.

### Remaining acceptance check

Use a single approved non-customer sample already on Drive that plays through its file-specific preview in a clean signed-out browser. Never widen sharing. Validate its existing reader permissions, actual file type, ID, revision and authorized synthetic vehicle binding. Supply that verified record from a trusted test resolver on loopback. Remove the synthetic frame interception only for that approved sample and necessary player resources. Confirm within the Directory that tapping Play produces moving video and advancing time, with no sign-in, download, top navigation or Drive handoff. Recheck gallery controls and revocation. Require a separate approved HTTPS staging rehearsal on signed-out Galaxy and iPhone over cellular before off-device acceptance.

An already public Drive file ID is visible to the guest. LotKeys revocation prevents future resolution through LotKeys but cannot revoke an exposed Google URL, stop an already loaded player or recall cached bytes. Drive can impose viewing limits, processing delays and [third-party cookie requirements](https://support.google.com/drive/answer/2423694?hl=en). A successful frame load cannot prove playback. A Google error inside a cross-origin frame may be unreadable to LotKeys. The viewer retains the vehicle information and photos without silently switching to another hosting service.

## Earlier DIR.5 HTTP pilot and promotion record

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
