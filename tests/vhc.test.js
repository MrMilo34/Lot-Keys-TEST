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
    odometer: '25,000 km', question_11: 'Yes', province_country: 'Québec'
  });
});

test('a fitness assessment supplies identification without deciding registration or safety history', () => {
  const text = [
    'Mechanical Fitness Assessment', 'Dealer. Example Motors AMVIC Licence Number: Example',
    'Year; 2024 Make: Lincoln. Model; Nautilus Previous Province of Registration:',
    identity + ' Odometer Reading; 26000 km', 'Windshield non-compliant'
  ].join('\n');
  assert.deepEqual(vhc.reportEvidence('inspection', text, profile).fields, {
    year: '2024', make: 'Lincoln', model: 'Nautilus', business_name: 'Example Motors', odometer: '26,000 km'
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
    assert.deepEqual(evidence.suggestedNo, keys);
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
  assert.ok(!contradictory.suggestedNo.includes('question_10'));
  assert.equal(vhc.reportEvidence('inspection', identity + '\n' + cleanSummary, profile).fields.question_02, undefined);
});
