# LotKeys TEST 0.9.5.55 — Google Drive report links

Web build 095055. Base TEST .54 is
`4abd5c5dd820370fee5d3ad02bbc41eb739e5e9f`. Rollback uses
`rollback/test-v095054-before-v095055`. Two-digit release counts roll
from 0.1.99 to 0.2.00. Scope is the TEST website.

- Apply From Sources reads supported direct Drive file links and Google Docs
  links using the existing connected Google account. Link-shared files may
  provide their resource keys in the URL. A Drive folder is not a report file.
- The prefilled link is read when it points to a supported Google file.
  Explicit manual choices take precedence. A CARFAX PDF, image, TXT file or
  Google Doc from Vehicle Profile documents can be selected even with a
  generic filename. A CARFAX-hosted webpage remains available through Open
  CARFAX and needs authorized content access for automatic retrieval.
- A Drive-link read fetches the current file without saving a copy in LotKeys.
  Existing checklist edits are preserved. The profile link, approved
  documents and original Drive files stay under existing Store controls.

Run `node --test tests/*.test.js`, the web validation workflow and the Drive
link browser check with synthetic data. Check access and download permission
on the connected Store, including shared links, before broader use.

- [Drive download and export API](https://developers.google.com/workspace/drive/api/guides/manage-downloads)
- [Google Drive resource keys](https://developers.google.com/workspace/drive/api/guides/resource-keys)
