# LotKeys TEST 0.9.5.54 — CARFAX prior use

Web build 095054. Base TEST .53 is
`88ff1a9d24c7528cd14c1a4b56288ea56c704806`. Rollback branch
`rollback/test-v095053-before-v095054` preserves .53. Version counters use
two digits. 0.1.99 advances to 0.2.00.

- Apply From Sources recognizes reported police/emergency, taxi/limo and rental
  use, including multiple uses on one record. A police accident report does not
  establish police use.
- Where a complete report shows personal, private or lease use and no entry for
  a listed use type, suggest an editable No. Show the reported prior use next to
  each suggestion. Commercial, fleet and incomplete history leave ambiguous
  use items open. CARFAX reports the use labels it receives from its sources.
- The BMW draft now answers 10 of 13. The remaining questions require evidence
  about manufacturer buyback, official unsafe status and written disclosure.

Run `node --test tests/*.test.js`, the WEB validation workflow and the VHC
browser check. Verify the live version and asset bytes. Pilot Store approval,
legal name sync and Android PDF saving remain device or account checks.

[CARFAX prior-use definitions](https://support.carfax.ca/en/support/solutions/articles/17000108361-fleet-rental-and-or-lease-use)
