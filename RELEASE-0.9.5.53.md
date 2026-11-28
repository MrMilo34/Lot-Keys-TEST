# LotKeys TEST 0.9.5.53 — Apply From Sources

Web build 095053. Base TEST .52 is
`e66e0dcfcd98cee8eccd4ffba671fba0c9438454`, retained on
`rollback/test-v095052-before-v095053`. Version counters use two digits,
so 0.1.99 advances to 0.2.00. This rollout concerns the TEST website. Production,
the signed Android .46 installer, and the Store processor are outside its scope.

- Home → VHC Filler displays responsive controls using LotKeys styles.
- Provide the report PDF or text and the inspection, then select **Apply From
  Sources**. Saved attachments named as CARFAX reports are selectable in the
  CARFAX section. A missing Profile URL can be entered for the current checklist.
  The link opens the report for the user. URL-only retrieval requires a CARFAX
  integration and authorized access.
- Application evaluates all checklist questions using the .52 evidence
  rules, retains edited fields, and shows the number of answered questions.
  Import checks the underlying VIN. The Profile VIN annotation stays visible.
- Inspection submission still uses the existing Administration queue.

Run `node --test tests/*.test.js` and the web validation workflow. Check one
apply with a staged report and inspection, an editable PDF export, and narrow
and desktop layouts. The connected Store approval flow, live sharing of the
legal name, and the Android PDF download still need pilot verification.
