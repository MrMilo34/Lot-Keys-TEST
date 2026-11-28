const test = require('node:test');
const assert = require('node:assert/strict');
const vhc = require('../lotkeys-vhc.js');

const profile = { vin: '5LMPJ8KA5RJ825421', make: 'Lincoln', model: 'Nautilus', year: 2024, exteriorColor: 'Black' };
const identity = 'VIN: ' + profile.vin;

test('registration evidence fills only supported history fields', () => {
  const text = [
    identity, 'Last reported odometer: 25,000 km', 'No accidents reported.',
    'This vehicle has been registered in the following locations (oldest to newest):',
    'In the province of Québec with Normal branding.',
    'In the province of Alberta with Normal branding.',
    'We checked for: Inspection Required, Salvage, Non-repairable.',
    'Safety inspection performed in Saskatchewan.'
  ].join('\n');
  assert.deepEqual(vhc.reportEvidence('history', text, profile).fields, {
    odometer: '25,000 km', question_07: 'No', question_08: 'No', question_11: 'Yes', province_country: 'Québec'
  });
});

test('a fitness assessment supplies identification without deciding registration or safety history', () => {
  const text = [
    'Mechanical Fitness Assessment', 'Dealer. Example Motors AMVIC Licence Number: Example',
    'Year; 2024 Make: Lincoln. Model; Nautilus Previous Province of Registration:',
    identity + ' Odometer Reading; 26000 km', 'Windshield non-compliant'
  ].join('\n');
  assert.deepEqual(vhc.reportEvidence('inspection', text, profile).fields, {
    year: '2024', make: 'Lincoln', model: 'Nautilus', odometer: '26,000 km'
  });
});

test('explicit Yes/No statements are accepted and unsupported or conflicting answers stay blank', () => {
  const text = [
    identity, 'Fire damage: No', 'Flood damage: No', 'Flood damage: Yes',
    'Alberta pre-registration inspection required: Yes', 'Alberta pre-registration inspection result: Pass',
    'Was vehicle history provided to the consumer? Yes'
  ].join('\n');
  assert.deepEqual(vhc.reportEvidence('history', text, profile).fields,
    { question_02: 'No', question_03: '', question_12: 'Yes', inspection_details_1: 'Passed' });
});

test('a different or unreadable VIN does not autofill, and manual corrections survive imports', () => {
  const mismatch = vhc.reportEvidence('history', identity, { ...profile, vin: 'KM8K12AA0LU489940' });
  assert.equal(mismatch.vinMismatch, true);
  assert.deepEqual(mismatch.fields, {});
  assert.deepEqual(vhc.reportEvidence('history', 'Fire damage: No', profile).fields, {});
  const result = vhc.mergeFields(profile, [
    { label: 'Inspection', fields: { odometer: '26,000 km' } },
    { label: 'CARFAX', fields: { odometer: '25,000 km', question_11: 'Yes' } }
  ], { make: 'Corrected', question_11: '' });
  assert.equal(result.values.odometer, '26,000 km');
  assert.equal(result.values.colour, 'Black');
  assert.equal(result.values.make, 'Corrected');
  assert.equal(result.values.question_11, '');
  assert.equal(result.sources.odometer, 'Inspection');
  assert.equal(result.sources.question_11, undefined);
});

test('CARFAX clean report suggests No for fire, flood and collision repairs over $3,000', () => {
  const keys = ['question_02', 'question_03', 'question_10'];
  for (const summary of ['No Accident/Damage Records\nFound', 'No Reported Accidents™']) {
    const evidence = vhc.reportEvidence('history', identity + '\n' + summary, profile);
    assert.deepEqual(evidence.fields, Object.fromEntries(keys.map(key => [key, 'No'])));
    assert.deepEqual(Object.keys(evidence.suggestions), keys);
    const result = vhc.mergeFields(profile, [{ ...evidence, label: 'Imported CARFAX' }], { question_02: 'Yes' });
    assert.equal(result.values.question_02, 'Yes');
    assert.equal(result.values.question_03, 'No');
    assert.match(result.sources.question_03, /Review suggested No/);
    assert.equal(result.values.question_04, undefined);
  }
});

test('damage records, conflicting answers and help text do not become summary-based No answers', () => {
  const extract = text => vhc.reportEvidence('history', identity + '\n' + text, profile);
  const cleanSummary = 'No Accident/Damage Records Found';
  assert.deepEqual(extract('How do I get a No Reported Accidents badge?').fields, {});
  assert.deepEqual(extract(cleanSummary + '\nCollision: Front impact').fields, {});
  assert.deepEqual(extract(cleanSummary + '\nFire damage: Yes').fields, { question_02: 'Yes' });
  const contradictory = extract(cleanSummary + '\nIncident or collision repairs over $3,000: No\nIncident or collision repairs over $3,000: Yes');
  assert.equal(contradictory.fields.question_10, '');
  assert.ok(!Object.hasOwn(contradictory.suggestions, 'question_10'));
  assert.equal(vhc.reportEvidence('inspection', identity + '\n' + cleanSummary, profile).fields.question_02, undefined);
});

test('complete CARFAX covers branding and a used Québec to Alberta transition', () => {
  const vehicle = { ...profile, year: 2017 };
  const text = [
    '2017 LINCOLN NAUTILUS', identity, 'Last Reported Odometer: 25,000 KM',
    'No Accident/Damage Records Found', 'Last Registered In: Alberta (Normal)',
    'This vehicle has been registered in the following locations in Canada (listed oldest to newest):',
    'In the province of Québec with Normal branding.',
    'In the province of Alberta with Normal branding.',
    'We checked for: Inspection Required, Normal, Non-repairable, Rebuilt, Salvage and Stolen.',
    'Detailed History',
    '2017 May 5', 'Motor Vehicle Dept.', 'Québec, Canada', 'Canadian Renewal', 'Previous Use: Lease',
    '2021 May 31', 'Service Record', 'Alberta, Canada', 'Safety inspection performed',
    '2022 Feb 10', 'Motor Vehicle Dept.', 'Alberta, Canada', 'Registration Issued or Renewed', 'Vehicle colour noted as dark gray'
  ].join('\n');
  const evidence = vhc.reportEvidence('history', text, vehicle);
  assert.deepEqual(evidence.fields, {
    odometer: '25,000 km', year: '2017', make: 'LINCOLN', model: 'NAUTILUS', colour: 'Dark Gray',
    question_02: 'No', question_03: 'No', question_04: 'No', question_05: 'No', question_06: 'No',
    question_07: 'No', question_08: 'No',
    question_10: 'No', question_11: 'Yes', province_country: 'Québec', question_12: 'Yes'
  });
  assert.match(evidence.suggestions.question_08, /checked for Non-repairable/);
  assert.match(evidence.suggestions.question_06, /Lease.*No rental use/);
  assert.equal(evidence.fields.inspection_details_1, undefined);
  assert.equal(evidence.fields.question_13, undefined);
  assert.equal(vhc.reportEvidence('history', text.replace('Quebec','Québec') + '\nOut-of-province inspection waived', vehicle).fields.question_12, undefined);
});

test('known branding and specific prior use beat a clean report summary', () => {
  const text = [
    identity, 'No Accident/Damage Records Found', 'Last Registered In: Alberta (Normal)',
    'This vehicle has been registered in the following locations:',
    'In the province of Alberta with Rebuilt branding.',
    'In the province of Ontario with Non-repairable branding.',
    'We checked for: Normal, Salvage, Non-repairable.',
    'Previous Use: Police', 'Previous Use: Taxi', 'Previous Use: Daily rental',
    'Vehicle was repurchased by the manufacturer.',
    'Collision repair cost including parts and labour: $4,100.00'
  ].join('\n');
  const evidence = vhc.reportEvidence('history', text, profile);
  for (const key of [1, 4, 5, 6, 7, 8, 10, 11]) assert.equal(evidence.fields[vhc.questionKey(key)], 'Yes');
  assert.equal(evidence.fields.question_03, undefined);
  assert.equal(evidence.fields.repair_cost, undefined);
  const estimate = vhc.reportEvidence('history', identity + '\nCollision: Insurance estimate $5,000', profile);
  assert.equal(estimate.fields.question_10, undefined);
});

test('summary-only non-repairable draft and explicit inspection result remain editable', () => {
  const summary = vhc.reportEvidence('history', identity + '\nNo Accident/Damage Records Found\nLast Registered In: Alberta (Normal)', profile);
  assert.equal(summary.fields.question_08, 'No');
  assert.match(summary.suggestions.question_08, /summary/);
  const inspection = vhc.reportEvidence('inspection', identity + '\nAlberta out-of-province inspection result: Passed', profile);
  assert.deepEqual(inspection.fields, { question_12: 'Yes', inspection_details_1: 'Passed' });
  const reports = [{ ...summary, label: 'CARFAX' }, { ...inspection, label: 'Inspection' }];
  const initial = vhc.mergeFields(profile, reports, {}, '1234567 Alberta Ltd.');
  assert.equal(initial.values.business_name, '1234567 Alberta Ltd.');
  assert.equal(initial.sources.business_name, 'Store Administration');
  assert.equal(initial.values.inspection_details_1, 'Passed');
  const edited = vhc.mergeFields(profile, reports, { business_name: '', question_12: 'No', question_08: 'Yes' }, '1234567 Alberta Ltd.');
  assert.equal(edited.values.business_name, '');
  assert.equal(edited.values.question_08, 'Yes');
  assert.equal(edited.values.inspection_details_1, undefined);
});

test('a recorded damage type outranks a missing-damage summary and a complete Alberta-only history suggests No', () => {
  const text = [
    identity, 'No Accident/Damage Records Found', 'Damage type: Flood',
    'This vehicle has been registered in the following locations:',
    'In the province of Alberta with Normal branding.',
    'We checked for: Normal, Salvage, Non-repairable, Unsafe.',
    'No U.S. History Found', 'No Import/Export Records Found'
  ].join('\n');
  const evidence = vhc.reportEvidence('history', text, profile);
  assert.equal(evidence.fields.question_03, 'Yes');
  assert.equal(evidence.fields.question_02, undefined);
  assert.equal(evidence.fields.question_09, 'No');
  assert.equal(evidence.fields.question_11, 'No');
  assert.equal(evidence.fields.question_12, undefined);
});

test('only a currently verified Admin Level 2 can save the Store business name', async () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const start = html.indexOf("  const vhcSettingsName='VHC Settings.json';");
  const end = html.indexOf("  let comparisonIdentityToken=", start);
  assert.ok(start >= 0 && end > start);
  const scope = { store: 'store-123', account: 'admin@example.test', sub: 'admin-sub', epoch: 1 };
  const settings = new Map([['currentUserAdminLevel', 1]]);
  const actor = { email: scope.account, googleSub: scope.sub, adminLevel: 1, status: 'active' };
  let saved, online = true;
  const ctx = vm.createContext({
    comparisonContext: async () => ({ ...scope }),
    setting: async (key, fallback) => settings.get(key) ?? fallback,
    setSetting: async (key, value) => settings.set(key, value),
    connected: () => online,
    getGoogleIdentity: async () => ({ sub: scope.sub, email: scope.account }),
    findChildByAppProperty: async () => ({ id: 'registry' }),
    qEscape: value => value,
    listFiles: async () => saved ? [{ id: 'vhc-doc', modifiedTime: '2026-11-28' }] : [],
    fetchFileBlob: async id => ({ text: async () => JSON.stringify(id === 'registry' ?
      { storeFolderId: scope.store, accessUsers: [actor] } : saved.data) }),
    upsertJson: async operation => { saved = operation; }
  });
  vm.runInContext(html.slice(start, end), ctx);
  await assert.rejects(ctx.saveVhcBusinessName('1234567 Alberta Ltd.'), /Admin Level 2/);
  settings.set('currentUserAdminLevel', 2);
  await assert.rejects(ctx.saveVhcBusinessName('1234567 Alberta Ltd.'), /active Admin Level 2/);
  assert.equal(saved, undefined);
  actor.adminLevel = 2;
  assert.equal(await ctx.saveVhcBusinessName(' 1234567 Alberta Ltd. '), '1234567 Alberta Ltd.');
  assert.equal(saved.parentId, 'store-123');
  assert.equal(saved.data.licensedBusinessName, '1234567 Alberta Ltd.');
  settings.set('currentUserAdminLevel', 0);
  assert.equal(await ctx.getVhcBusinessName(), '1234567 Alberta Ltd.');
  online = false;
  scope.store = 'another-store';
  assert.equal(await ctx.getVhcBusinessName(), '');
});

test('profile VIN annotations are kept for display and the underlying VIN matches reports', () => {
  const annotated = { ...profile, vin: `${profile.vin} (SS)` };
  const evidence = vhc.reportEvidence('history', identity + '\nNo Accident/Damage Records Found', annotated);
  assert.equal(evidence.issue, '');
  assert.equal(evidence.fields.question_02, 'No');
  assert.equal(vhc.mergeFields(annotated, [evidence], {}).values.vin, annotated.vin);
  const wrong = vhc.reportEvidence('history', 'VIN: KM8K12AA0LU489940', annotated);
  assert.equal(wrong.vinMismatch, true);
  assert.deepEqual(wrong.fields, {});
});

test('prior-use negatives need report coverage and an alternative documented use', () => {
  const registration = [
    identity,
    'Report Status: Complete',
    'This vehicle has been registered in the following locations:',
    'In the province of Alberta with Normal branding.',
    'We checked for: Normal, Non-repairable, Rebuilt, Salvage.',
    'Detailed History', 'Canadian Renewal', 'Previous Use: Personal'
  ].join('\n');
  const keys = ['question_04', 'question_05', 'question_06'];
  const evidence = vhc.reportEvidence('history', registration, profile);
  for (const key of keys) assert.equal(evidence.fields[key], 'No');
  for (const variant of [
    identity + '\nPrevious Use: Personal',
    registration.replace('Complete', 'Pending'),
    registration.replace('Personal', 'Commercial'),
    registration.replace('Personal', 'Fleet'),
    registration.replace('Previous Use: Personal', 'Police Reported Accident')
  ]) {
    const result = vhc.reportEvidence('history', variant, profile);
    for (const key of keys) assert.equal(result.fields[key], undefined);
  }
});

test('specific prior-use evidence takes precedence, including multiple reported uses', () => {
  const text = [
    identity, 'Previous Use: Lease and/or Rental',
    'Previously used as a police cruiser.',
    'Previous Use: Limousine', 'Police Reported Accident'
  ].join('\n');
  const evidence = vhc.reportEvidence('history', text, profile);
  for (const key of ['question_04', 'question_05', 'question_06']) assert.equal(evidence.fields[key], 'Yes');
});

test('a Google report link resolves only to a supported Drive file or Docs document', () => {
  assert.deepEqual(vhc.driveReportLink('https://drive.google.com/file/d/drive_File-1/view?resourcekey=0-reportKey&usp=sharing'),
    { id: 'drive_File-1', resourceKey: '0-reportKey' });
  assert.deepEqual(vhc.driveReportLink('https://drive.google.com/open?id=drive_File-1'),
    { id: 'drive_File-1', resourceKey: '' });
  assert.deepEqual(vhc.driveReportLink('https://docs.google.com/document/u/0/d/docs_File1/edit'),
    { id: 'docs_File1', resourceKey: '' });
  for (const url of [
    'https://vhr.carfax.ca/?id=report',
    'https://drive.google.com/drive/folders/folder1',
    'https://drive.google.com.evil.test/file/d/file1/view',
    'https://drive.google.com:9000/file/d/file1/view',
    'https://drive.google.com/open?id=file%2F1',
    'https://drive.google.com/open?id=file1&resourcekey=a%2Cb'
  ]) assert.equal(vhc.driveReportLink(url), null);
});

test('Drive reports use fresh authorized media or Docs export and recheck the Store scope', async () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const start = html.indexOf('  async function readVhcDriveReport(');
  const end = html.indexOf('  async function createMetadata(', start);
  assert.ok(start >= 0 && end > start);
  const calls = [];
  let mime = 'application/pdf', size = 800, canDownload = true, consistent = true;
  const checkScope = async () => {
    if (!consistent) throw new Error('Store changed');
  };
  const ctx = vm.createContext({
    File, Blob, LotKeysVHC: vhc,
    apiFetch: async (url, options) => {
      calls.push({ url, options });
      if (url.includes('/export?')) return 'A Google Doc report';
      return { name: 'Report', mimeType: mime, size, capabilities: { canDownload } };
    },
    fetchFileBlob: async (id, retry, options) => {
      calls.push({ id, retry, options });
      return new Blob(['Report PDF']);
    }
  });
  vm.runInContext(html.slice(start, end), ctx);
  const link = { id: 'report0', resourceKey: '0-shared' };
  const pdf = await ctx.readVhcDriveReport(link, 1000, checkScope);
  assert.equal(pdf.type, 'application/pdf');
  assert.equal(await pdf.text(), 'Report PDF');
  assert.match(calls[0].url, /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/report0\?/);
  assert.equal(calls[1].id, 'report0');
  assert.equal(calls[1].options.cache, 'no-store');
  assert.equal(calls[1].options.headers['X-Goog-Drive-Resource-Keys'], 'report0/0-shared');
  mime = 'application/vnd.google-apps.document';
  const doc = await ctx.readVhcDriveReport(link, 1000, checkScope);
  assert.equal(doc.type, 'text/plain');
  assert.equal(await doc.text(), 'A Google Doc report');
  assert.match(calls.at(-1).url, /\/export\?mimeType=text%2Fplain$/);
  size = 2000;
  await assert.rejects(ctx.readVhcDriveReport(link, 1000, checkScope), /up to 24 MB/);
  assert.doesNotMatch(calls.at(-1).url, /\/export/);
  size = 800;
  canDownload = false;
  await assert.rejects(ctx.readVhcDriveReport(link, 1000, checkScope), /cannot download/);
  assert.doesNotMatch(calls.at(-1).url, /\/export/);
  consistent = false;
  const before = calls.length;
  await assert.rejects(ctx.readVhcDriveReport(link, 1000, checkScope), /Store changed/);
  assert.equal(calls.length, before);
});

test('automatic saved report detection requires CARFAX headings and history content', () => {
  assert.equal(vhc.isCarfaxReport('CARFAX Canada\nVehicle History Report\nReport Status: Complete'), true);
  assert.equal(vhc.isCarfaxReport('CARFAX\nVehicle History Report\nLast Reported Odometer: 15,000 km'), true);
  assert.equal(vhc.isCarfaxReport('Our inspection referred to the CARFAX vehicle history report.'), false);
  assert.equal(vhc.isCarfaxReport('Vehicle History Report\nDetailed History\nNo accident records'), false);
});
