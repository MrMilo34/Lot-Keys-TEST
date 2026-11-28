# LotKeys TEST 0.9.5.56 — CARFAX PDF intake

Web build 095056. Base TEST .55 is
`8bbef010c7741c95fb292ce78b34dfa53aa5b904`, retained on
`rollback/test-v095055-before-v095056`. Two-digit release counts roll
from 0.1.99 to 0.2.00. Scope is the TEST website.

- VHC Filler removes Paste report text. CARFAX viewer links open the report,
  and the form points to Print and Save as PDF. Choose the PDF and click
  Apply From Sources. A working report link or an existing report file is
  required. The app does not generate a PDF from an inaccessible CARFAX page.
- Browser-side report reading creates no saved report copy. Closing the
  checklist releases the local file selection. Keeping or deleting the PDF
  originally saved by the browser is up to the user.
- With no file source selected, the filler looks for a matching CARFAX
  among up to six text-readable reports in the selected Vehicle Profile
  documents. It checks the VIN and asks which report to use if several match.
  Google Drive links and manual document selection remain available.

Run `node --test tests/*.test.js` and web validation. Confirm the browser
PDF fallback, closure cleanup, Drive link import and deployed TEST assets.
