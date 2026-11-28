# LotKeys TEST 0.9.5.52 — CARFAX evidence and licensed name

Web-only build 095052, based on TEST .51
`25b3c5ba621069b0c63f8bccfbae2dd3b9ebac43`.
Rollback uses `rollback/test-v095051-before-v095052`. Release counters use
two digits. 0.1.99 advances to 0.2.00. The installed Android .46, the Store
approval processor and production are outside the rollout.

| VHC item | Evidence used |
| --- | --- |
| Manufacturer buyback | Explicit reported buyback or repurchase |
| Fire and flood | Reported damage type or brand, or an editable No suggestion from a clean damage summary |
| Police or emergency, taxi or limo, rental | Specific prior-use entry. Lease or commercial use alone leaves the affected questions blank |
| Salvage, non-repairable, unsafe | Specific registration status, or an editable No suggestion when the report checked the brand and recorded Normal registrations. The cover's Normal status and clean damage summary can also suggest No for non-repairable. Historical brands take precedence |
| Incident or collision repairs over $3,000 | Reported repair cost or an editable No suggestion from a clean damage summary. An estimate or claim does not establish repair cost |
| Prior jurisdiction | Registration locations. Earlier jurisdictions populate the province/country field |
| Alberta pre-registration inspection | Explicit inspection requirement and documented outcome. The known used Québec-to-Alberta transition can suggest Yes for requirement. Leave the outcome blank without the inspection record |
| Written disclosure | Dealership confirmation after providing the history. Never imported as an answer |

Garage → Admin Level 2 → Store Configuration sets the exact licensed name.
Store members can read the setting. Editing a single checklist has no effect
on the Store default. The dealer line of the inspection, Store display name,
and vehicle listing are excluded from the legal-name default.

Run `node --test tests/*.test.js`, the web workflow, and the focused PDF export
smoke check. Pilot with an active Admin Level 2 and a regular user to verify
cross-account Drive access to the name, existing document approval, and native
Android PDF saving. Confirm deployed version and asset hashes on TEST.

Sources

- [AMVIC checklist](https://www.amvic.org/wp-content/uploads/2018/10/Used-vehicle-consumer-checklist-30-Oct-2018.pdf)
- [CARFAX vehicle brands](https://support.carfax.ca/en/support/solutions/articles/17000107614-what-is-branding-and-what-are-the-various-types-of-branding-in-canada-and-the-u-s-)
- [CARFAX prior fleet, rental and lease use](https://support.carfax.ca/en/support/solutions/articles/17000108361-fleet-rental-and-or-lease-use)
- [Alberta registration and inspection requirements](https://www.alberta.ca/register-vehicle)
- [Alberta inspection exemptions](https://www.alberta.ca/system/files/tec-registering-an-out-of-province-vehicle-in-alberta.pdf)
