(function (root, factory) {
  const vhc = factory();
  if (typeof module === 'object' && module.exports) module.exports = vhc;
  else root.LotKeysVHC = vhc;
})(globalThis, function () {
  'use strict';

  const textFields = {
    business_name: 'Licensed automotive business name',
    make: 'Make', model: 'Model', year: 'Year', colour: 'Colour', vin: 'VIN',
    odometer: 'Odometer reading', repair_cost: 'Total repairs completed by the business ($)',
    province_country: 'Province or country', inspection_details_1: 'Inspection result',
    inspection_details_2: 'Inspection details (continued)',
    inspection_details_3: 'Inspection details (continued)',
    date: 'Date', customer: 'Customer', sales_person: 'Salesperson'
  };
  const questions = [
    'Was the vehicle ever bought back by the manufacturer?',
    'Was the vehicle ever damaged by fire?',
    'Was the vehicle ever damaged by flooding?',
    'Was the vehicle ever used as a police or emergency vehicle?',
    'Was the vehicle ever used as a taxi or limo?',
    'Was the vehicle ever owned by a vehicle rental business or used as a rental vehicle?',
    'Was the vehicle ever declared salvage in Alberta or the equivalent elsewhere?',
    'Was the vehicle ever declared non-repairable in Alberta or the equivalent elsewhere?',
    'Was the vehicle ever declared unsafe in Alberta or the equivalent elsewhere?',
    'Did an incident or collision ever require repairs costing more than $3,000 including parts and labour?',
    'Was the vehicle previously registered in a different jurisdiction?',
    'Was an inspection required before registering the vehicle in Alberta?',
    'Was this history provided to the consumer in writing before purchase?'
  ];
  const questionKey = number => 'question_' + String(number).padStart(2, '0');
  const clean = value => String(value ?? '').trim();
  const oneLine = value => clean(value).replace(/\s+/g, ' ');
  const historyLabels = [
    /manufacturer buyback/, /fire damage/, /flood damage/,
    /police or emergency (?:use|vehicle)/, /taxi or limo(?:usine)? (?:use|vehicle)/,
    /rental (?:fleet|use|vehicle)/, /salvage (?:branding|declaration)/,
    /non[- ]repairable (?:branding|declaration)/, /unsafe (?:branding|declaration)/,
    /incident or collision repairs over \$3,?000/,
    /previous registration outside alberta/, /alberta pre-registration inspection required/
  ];

  function odometerText(value, unit) {
    const raw = clean(value);
    if (!/^\d[\d ,]*$/.test(raw)) return '';
    const number = Number(raw.replace(/[, ]/g, ''));
    if (!Number.isSafeInteger(number) || number > 9999999) return '';
    const normalized = /^(?:mi|miles?)$/i.test(clean(unit)) ? 'mi' :
      /^(?:km|kilomet(?:re|er)s?)$/i.test(clean(unit)) ? 'km' : '';
    return `${number.toLocaleString('en-CA')}${normalized ? ' ' + normalized : ''}`;
  }

  function profileFields(profile) {
    return {
      make: clean(profile.make), model: clean(profile.model), year: clean(profile.year),
      colour: clean(profile.exteriorColor), vin: clean(profile.vin).toUpperCase(),
      odometer: odometerText(profile.odometer, profile.odometerUnit || 'km')
    };
  }

  function vinCandidates(text) {
    return [...new Set((text.toUpperCase().match(/\b[A-HJ-NPR-Z0-9]{17}\b/g) || [])
      .filter(vin => /[A-Z]/.test(vin) && /\d/.test(vin)))];
  }

  function inspectionFields(text) {
    const fields = {};
    const history = historyFields(text);
    for (const key of ['question_12', 'inspection_details_1']) {
      if (history[key]) fields[key] = history[key];
    }
    if (!/mechanical\s+fitness\s+assessment/i.test(text)) return fields;
    const year = text.match(/\bYear\s*[:.,;]?\s*(19\d{2}|20\d{2})\b/i);
    const makeModel = text.match(/\bMake\s*[:.,;]?\s*([\p{L}][\p{L} .'-]*?)\s+Model\s*[:.,;]?\s*([^\n|]{1,45}?)(?=\s+Previous\s+Province|\s+VIN\b|$)/imu);
    const dealer = text.match(/\bDealer[ \t]*[:.,;][ \t]*([^\n|]+?)(?=\s+AMVIC\s+Licence|$)/im);
    const odometer = text.match(/\bOdometer\s+Reading\s*[:.,;]?\s*([\d,]+(?: \d{3})?)(?:\s+(km|mi|miles?)\b)?/i);
    if (year) fields.year = year[1];
    if (makeModel) {
      fields.make = clean(makeModel[1]).replace(/\.$/, '');
      fields.model = clean(makeModel[2]);
    }
    if (dealer) fields.business_name = clean(dealer[1]);
    if (odometer) fields.odometer = odometerText(odometer[1], odometer[2]);
    return fields;
  }

  const damageQuestions = ['question_02', 'question_03', 'question_10'];

  function historyFields(text, suggestedNo = []) {
    const fields = {};
    const summary = oneLine(text);
    const odometer = summary.match(/\blast reported odometer(?: reading)?\s*[:.]?\s*([\d,]+(?: \d{3})?)\s*(km|mi|miles?)\b/i);
    if (odometer) fields.odometer = odometerText(odometer[1], odometer[2]);

    // Keep an explicit answer or a conflict ahead of any summary-based suggestion.
    historyLabels.forEach((label, index) => {
      const rows = new RegExp(`^\\s*(?:${label.source})[ \\t]*:[ \\t]*(yes|no)[.!]?[ \\t]*$`, 'gim');
      const answers = new Set(Array.from(text.matchAll(rows), match => match[1].toLowerCase()));
      if (answers.size) fields[questionKey(index + 1)] = answers.size > 1 ? '' : answers.has('yes') ? 'Yes' : 'No';
    });

    const noDamageRecords = /\bno (?:accidents?\s*(?:\/|and|or)\s*damage|damage\s*(?:\/|and|or)\s*accidents?) records (?:were )?(?:found|reported)\b/i;
    const conflictingDamage = /^\s*(?:damage event|(?:police[- ]reported )?accident|collision|fire damage|flood damage|estimated repairs?|insurance claim)(?:\s+(?:reported|recorded|found)\b|[ \t]*:[ \t]*(?!(?:no|none|not (?:reported|found)|n\/a)\b)\S)/im;
    const noReportedAccidentsBadge = /^[ \t]*no[ \t]+reported[ \t]+accidents[™®]?[ \t]*$/im;
    if ((noDamageRecords.test(summary) || noReportedAccidentsBadge.test(text)) && !conflictingDamage.test(text)) {
      for (const key of damageQuestions) {
        if (Object.hasOwn(fields, key)) continue;
        fields[key] = 'No';
        suggestedNo.push(key);
      }
    }

    const registered = summary.match(/\b(?:this vehicle has been|the vehicle was) registered in the following locations\b.*?(?=\bwe checked for\b|\bservice records\b|$)/i)?.[0] || '';
    const jurisdictions = new Set();
    const brands = { salvage: 7, 'non-repairable': 8, unsafe: 9 };
    for (const entry of registered.matchAll(/\b(?:in the )?(?:province|territory|state|country) of ([\p{L}][\p{L} .'-]{1,45}?)\s+with\s+([\p{L}-]+)\s+branding\b/giu)) {
      const location = clean(entry[1]);
      if (location.toLowerCase() !== 'alberta') jurisdictions.add(location);
      const brand = entry[2].toLowerCase();
      if (Object.hasOwn(brands, brand)) {
        const key = questionKey(brands[brand]);
        if (fields[key] === 'No') fields[key] = '';
        else if (fields[key] !== '') fields[key] = 'Yes';
      }
    }
    if (jurisdictions.size) {
      if (fields.question_11 === 'No') fields.question_11 = '';
      else {
        fields.question_11 = 'Yes';
        fields.province_country = [...jurisdictions].join(', ');
      }
    }
    if (fields.question_12 === 'Yes') {
      const results = new Set(Array.from(text.matchAll(/^Alberta pre-registration inspection (?:result|outcome):[ \t]*(pass(?:ed)?|fail(?:ed)?)[.!]?[ \t]*$/gim),
        match => /^pass/i.test(match[1]) ? 'Passed' : 'Failed'));
      if (results.size === 1) fields.inspection_details_1 = [...results][0];
    }
    return fields;
  }

  function reportEvidence(kind, rawText, profile) {
    const text = clean(rawText).normalize('NFC').replace(/\r\n?/g, '\n');
    const vins = vinCandidates(text);
    const profileVin = clean(profile.vin).toUpperCase();
    if (vins.length !== 1 || (profileVin && vins[0] !== profileVin)) {
      return { fields: {}, vinMismatch: !!profileVin && vins.length > 0 && !vins.includes(profileVin), issue: vins.length ? 'The report VIN could not be matched to this vehicle.' :
        'The report VIN could not be read. Check the file or enter the values by hand.' };
    }
    const suggestedNo = [];
    const fields = kind === 'inspection' ? inspectionFields(text) : historyFields(text, suggestedNo);
    if (!profileVin) {
      if (!fields.year || !fields.make || clean(profile.year) !== fields.year ||
          clean(profile.make).toLowerCase() !== fields.make.toLowerCase() ||
          !fields.model || oneLine(profile.model).toLowerCase() !== oneLine(fields.model).toLowerCase()) {
        return { fields: {}, issue: 'Add a VIN to the Vehicle Profile to match this report automatically.' };
      }
      fields.vin = vins[0];
    }
    return { fields, suggestedNo, issue: '' };
  }

  function mergeFields(profile, reports, edits) {
    const values = { ...profileFields(profile) };
    const sources = {};
    for (const [key, value] of Object.entries(values)) if (value) sources[key] = 'Vehicle Profile';
    const conflicts = new Set();
    for (const report of reports) {
      for (const [key, value] of Object.entries(report.fields)) {
        if (!value || conflicts.has(key)) continue;
        if (values[key]) {
          if (key.startsWith('question_') && values[key] !== value) {
            conflicts.add(key);
            delete values[key];
            delete sources[key];
          }
          continue;
        }
        values[key] = value;
        sources[key] = report.suggestedNo?.includes(key) ?
          'CARFAX found no accident or damage records · Review suggested No' : report.label;
      }
    }
    if (conflicts.has('question_12')) {
      delete values.inspection_details_1;
      delete sources.inspection_details_1;
    }
    for (const [key, value] of Object.entries(edits)) {
      values[key] = value;
      delete sources[key];
    }
    return { values, sources };
  }

  function safeReportUrl(value) {
    try {
      const url = new URL(clean(value));
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch {
      return '';
    }
  }

  function reportFormat(file) {
    const name = clean(file.name).toLowerCase();
    const mime = clean(file.type).toLowerCase();
    if (mime === 'application/pdf' || name.endsWith('.pdf')) return 'pdf';
    if (mime === 'text/plain' || name.endsWith('.txt')) return 'text';
    if (/^image\/(?:jpeg|png|webp)$/.test(mime) || /\.(?:jpe?g|png|webp)$/.test(name)) return 'image';
    return '';
  }

  async function fillPdf(pdfLib, bytes, values) {
    const doc = await pdfLib.PDFDocument.load(bytes);
    const form = doc.getForm();
    for (const key of Object.keys(textFields)) form.getTextField(key).setText(clean(values[key]) || undefined);
    questions.forEach((_, index) => {
      const key = questionKey(index + 1);
      const field = form.getRadioGroup(key);
      if (values[key] === 'Yes' || values[key] === 'No') field.select(values[key]);
      else field.clear();
    });
    return doc.save();
  }

  return { textFields, questions, questionKey, reportEvidence, mergeFields, safeReportUrl, reportFormat, fillPdf };
});
