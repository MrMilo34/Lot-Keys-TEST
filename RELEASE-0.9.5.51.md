# LotKeys 0.9.5.51 TEST — Vehicle History Checklist Filler

2026-11-28. Web build 095051. Release counters use two digits, so 0.1.99
advances to 0.2.00. Base TEST .50 is
`39e89f0306e9fd10da4f06771dc62ac78566af85`, retained on
`rollback/test-v095050-before-v095051`. The existing Android .46 installer,
production deployment, Store data, and approval processor are outside this release.

- **Home → VHC Filler** searches Vehicle Profiles by year, make, model, stock
  number or VIN. The Profile's CARFAX URL is prefilled. Import a report file
  or paste report text. Read an inspection from a file or the Vehicle Profile.
- When the matched CARFAX report lists no accident or damage records, review
  suggested No answers for fire, flooding and repairs over $3,000 from an
  incident or collision. Explicit answers and evidence of damage take precedence.
  Unknown fields remain blank. Corrections are retained when adding reports.
- Save an editable copy of the checklist. A new upload can enter the existing
  Administration approval queue as a Vehicle Profile document.

Run `node --test tests/*.test.js` and the web workflow checks before promotion.
Verify the live TEST version, asset bytes and Home button after Pages deployment.
A connected pilot Store still needs to verify approval and cross-user access.
Check Android PDF saving and inspection-photo imports on a real device.
