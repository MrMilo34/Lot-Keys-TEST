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
    const required = text.match(/^Alberta pre-registration inspection required:[ \t]*(yes|no)[.!]?[ \t]*$/im);
    if (required) fields.question_12 = /^yes$/i.test(required[1]) ? 'Yes' : 'No';
    recordedInspection(text, fields);
    if (!/mechanical\s+fitness\s+assessment/i.test(text)) return fields;
    const year = text.match(/\bYear\s*[:.,;]?\s*(19\d{2}|20\d{2})\b/i);
    const makeModel = text.match(/\bMake\s*[:.,;]?\s*([\p{L}][\p{L} .'-]*?)\s+Model\s*[:.,;]?\s*([^\n|]{1,45}?)(?=\s+Previous\s+Province|\s+VIN\b|$)/imu);
    const odometer = text.match(/\bOdometer\s+Reading\s*[:.,;]?\s*([\d,]+(?: \d{3})?)(?:\s+(km|mi|miles?)\b)?/i);
    if (year) fields.year = year[1];
    if (makeModel) {
      fields.make = clean(makeModel[1]).replace(/\.$/, '');
      fields.model = clean(makeModel[2]);
    }
    if (odometer) fields.odometer = odometerText(odometer[1], odometer[2]);
    return fields;
  }

  const damageQuestions = ['question_02', 'question_03', 'question_10'];

  function recordedInspection(text, fields) {
    const result = /\b(?:Alberta pre-registration inspection|Alberta out[- ]of[- ]province(?: vehicle)? inspection|out[- ]of[- ]province(?: vehicle)? inspection)\s*(?:(?:result|outcome)\s*[:.-]?\s*)?(pass(?:ed)?|fail(?:ed)?)\b/gi;
    const outcomes = new Set(Array.from(text.matchAll(result), match => /^pass/i.test(match[1]) ? 'Passed' : 'Failed'));
    if (!outcomes.size) return;
    if (fields.question_12 === 'No') {
      fields.question_12 = '';
      return;
    }
    if (fields.question_12 === '') return;
    fields.question_12 = 'Yes';
    if (outcomes.size === 1) fields.inspection_details_1 = [...outcomes][0];
  }

  function registrationEvidence(summary) {
    const history = summary.match(/\b(?:this vehicle has been|the vehicle was) registered in the following locations\b.*?(?=\bwe checked for\b|\bservice records\b|\bdetailed history\b|$)/i)?.[0] || '';
    const checks = summary.match(/\bwe checked for\s*:\s*([\w,; -]+?)(?=[.!?]|\bservice records\b|$)/i)?.[1] || '';
    const matches = history.matchAll(/\b(?:province|territory|state|country) of ([\p{L}][\p{L} .'-]{1,45}?)\s+with\s+(.{1,38}?)\s+(?:branding|brand|status)\b/giu);
    const entries = Array.from(matches, match => ({ location: clean(match[1]), brand: clean(match[2]).toLowerCase() }));
    const last = summary.match(/\blast registered in\s*:\s*([\p{L}][\p{L} .'-]{1,45}?)\s*\((normal|salvage|non[- ]repairable|irreparable|unsafe|rebuilt|inspection required)\)/iu);
    if (last && !entries.some(row => row.location.toLowerCase() === clean(last[1]).toLowerCase() && row.brand === last[2].toLowerCase())) {
      entries.push({ location: clean(last[1]), brand: last[2].toLowerCase() });
    }
    return { entries, complete: entries.length > 0 && history.length > 0 && !!checks, checks };
  }

  function registrationTransition(text) {
    // Detailed History dates identify a previously registered used vehicle and its transfer.
    const history = text.split(/\bdetailed history\b/i).at(-1);
    const dates = /\b((?:19|20)\d{2})\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+[0-3]?\d\b/gi;
    const rows = [...history.matchAll(dates)];
    let quebecSince = 0;
    for (let index = 0; index < rows.length; index++) {
      const date = rows[index];
      const row = oneLine(history.slice(date.index, rows[index + 1]?.index));
      if (!/\b(?:registration issued or renewed|canadian renewal)\b/i.test(row)) continue;
      const year = Number(date[1]);
      if (/\balberta\s*,\s*canada\b/i.test(row)) return quebecSince > 0 && year - quebecSince >= 2;
      if (/\bqu[ée]bec\s*,\s*canada\b/i.test(row)) quebecSince ||= year;
      else quebecSince = 0;
    }
    return false;
  }

  function historyFields(text, profile = {}, notes = {}, suggestions = {}) {
    const fields = {};
    const summary = oneLine(text);
    const odometer = summary.match(/\blast reported odometer(?: reading)?\s*[:.]?\s*([\d,]+(?: \d{3})?)\s*(km|mi|miles?)\b/i);
    if (odometer) fields.odometer = odometerText(odometer[1], odometer[2]);
    const cover = text.split(/\b(?:last reported odometer|detailed history|service records)\b/i)[0];
    const heading = cover.match(/^[ \t]*((?:19|20)\d{2})[ \t]+([\p{L}\d][\p{L}\d .-]{2,65})[ \t]*$/mu);
    if (heading && !/^(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}$/i.test(heading[2])) {
      const description = oneLine(heading[2]);
      const make = clean(profile.make);
      const model = clean(profile.model);
      fields.year = heading[1];
      if (make && description.toLowerCase().startsWith(make.toLowerCase() + ' ')) {
        fields.make = description.slice(0, make.length);
        fields.model = clean(description.slice(make.length));
      } else if (model && description.toLowerCase().endsWith(' ' + model.toLowerCase())) {
        fields.make = clean(description.slice(0, -model.length));
        fields.model = clean(description.slice(-model.length));
      }
    }
    const colours = [...new Set(Array.from(text.matchAll(/\bvehicle colou?r noted as\s+([\p{L}]+(?:[ -][\p{L}]+)?)(?=\s*(?:[\n.;|]|$))/giu), match => oneLine(match[1]).toLowerCase()))];
    if (colours.length === 1) fields.colour = colours[0].replace(/\b\p{L}/gu, letter => letter.toUpperCase());

    historyLabels.forEach((label, index) => {
      const rows = new RegExp(`^\\s*(?:${label.source})[ \\t]*:[ \\t]*(yes|no)[.!]?[ \\t]*$`, 'gim');
      const answers = new Set(Array.from(text.matchAll(rows), match => match[1].toLowerCase()));
      if (answers.size) fields[questionKey(index + 1)] = answers.size > 1 ? '' : answers.has('yes') ? 'Yes' : 'No';
    });
    const suggest = (key, value, note) => {
      if (Object.hasOwn(fields, key)) return;
      fields[key] = value;
      suggestions[key] = note;
    };
    const recordYes = (key, note) => {
      if (fields[key] === 'No') {
        fields[key] = '';
        notes[key] = 'Conflicting report entries. Verify before answering.';
        return;
      }
      if (fields[key] === '') return;
      fields[key] = 'Yes';
      notes[key] = note;
    };

    const { entries, complete, checks } = registrationEvidence(summary);
    const history = text.split(/\bdetailed history\b/i)[1] || '';
    const labels = /\b(?:previous|prior|former) use[ \t]*:[ \t]*([^\n;|]+)/gi;
    const statements = /^(?:the vehicle\s+)?(?:was\s+)?(?:previously|formerly) used as (?:an? )?([^\n;|]+)/gim;
    const usage = [...new Set([...text.matchAll(labels), ...text.matchAll(statements)]
      .flatMap(match => match[1].split(/\s*(?:,|\/|\band\/or\b|\band\b|\bor\b)\s*/i))
      .map(value => clean(value).replace(/[.]$/, ''))
      .filter(Boolean))];
    const useTypes = [
      ['question_04', 'police or emergency use', /^(?:police (?:car|cruiser|vehicle|service|use)|police|emergency(?: vehicle| service| use)?|ambulance)(?:\s*$|[.,])/i],
      ['question_05', 'taxi or limo use', /^(?:taxi(?:cab)?|taxi cab|limo(?:usine)?)(?:\s+(?:vehicle|use|service))?(?:\s*$|[.,])/i],
      ['question_06', 'rental use', /^(?:(?:daily|short[- ]term|commercial|fleet)\s+)?rental(?:\s+(?:vehicle|use|fleet|business|company))?(?:\s*$|[.,])/i]
    ];
    const privateOrLease = /^(?:personal|private)(?: (?:use|lease))?$|^(?:lease|leased)$/i;
    const hasRegistrationRecords = /\b(?:canadian renewal|registration issued or renewed)\b/i.test(history);
    const usageCanSuggestNo = complete && hasRegistrationRecords && usage.length > 0 && usage.every(value => privateOrLease.test(value)) &&
      !/\breport status\s*:\s*(?:partial|pending|incomplete)\b/i.test(summary);
    for (const [key, name, pattern] of useTypes) {
      const use = usage.find(value => pattern.test(value));
      if (use) recordYes(key, 'CARFAX previous use · ' + use);
      else if (usageCanSuggestNo) {
        suggest(key, 'No', `CARFAX lists ${usage.join(', ')}. No ${name} entry found`);
      } else if (usage.length && !Object.hasOwn(fields, key)) {
        notes[key] = 'CARFAX recorded previous use: ' + usage.join(', ') + '. Verify this use separately.';
      }
    }

    const allNormal = entries.length && entries.every(row => row.brand === 'normal');
    const elsewhere = [...new Set(entries.filter(row => row.location.toLowerCase() !== 'alberta').map(row => row.location))];
    const brandFields = [
      ['question_07', /^salvage(?:\b|$)/i, /\bsalvage\b/i, 'Salvage'],
      ['question_08', /^(?:non[- ]repairable|irreparable|junk)(?:\b|$)/i, /\b(?:non[- ]repairable|irreparable|junk)\b/i, 'Non-repairable'],
      ['question_09', /^unsafe(?:\b|$)/i, /\bunsafe\b/i, 'Unsafe']
    ];
    const hasDamageRecord = /^\s*(?:damage event|(?:police[- ]reported )?accident|collision|fire damage|flood damage|estimated repairs?|insurance claim)(?:\s+(?:reported|recorded|found)\b|[ \t]*:[ \t]*(?!(?:no|none|not (?:reported|found)|n\/a)\b)\S)/im;
    const noDamage = /\bno (?:accidents?\s*(?:\/|and|or)\s*damage|damage\s*(?:\/|and|or)\s*accidents?) records (?:were )?(?:found|reported)\b|\bthere are no accidents?\s*\/\s*damage reported on this vehicle\b/i.test(summary) ||
      /^[ \t]*no[ \t]+reported[ \t]+accidents[™®]?[ \t]*$/im.test(text);
    const adverseBrand = entries.some(row => /salvage|rebuilt|non[- ]repairable|irreparable|unsafe|junk|flood|fire/i.test(row.brand));
    const documentedRepairs = /^\s*(?:incident|collision) repairs? (?:cost|total)(?: including parts and labour)?[ \t]*:[ \t]*\$([\d,]+(?:\.\d{2})?)[ \t]*$/gim;
    const repairAmounts = Array.from(text.matchAll(documentedRepairs), row => Number(row[1].replace(/,/g, '')));
    if (repairAmounts.some(value => value > 3000)) recordYes('question_10','CARFAX records an incident or collision repair total over $3,000');
    const perils = [['question_02', 'fire'], ['question_03', 'flood']];
    for (const [key, peril] of perils) {
      const brand = new RegExp(`^${peril}(?: damaged| damage)?$`, 'i');
      const record = new RegExp(`^[ \\t]*(?:(?:damage|loss) type[ \\t]*:[ \\t]*${peril}(?: damage)?|${peril}(?: damage)? (?:reported|recorded))[.!]?[ \\t]*$`, 'im');
      if (entries.some(row => brand.test(row.brand)) || record.test(text)) {
        recordYes(key,'CARFAX reported this damage');
      }
    }
    if (noDamage && !hasDamageRecord.test(text) && !adverseBrand && !damageQuestions.some(key => fields[key] === 'Yes')) {
      for (const key of damageQuestions) suggest(key, 'No', 'CARFAX found no accident or damage records');
    }

    for (const [key, brand, tested, label] of brandFields) {
      const match = entries.find(row => brand.test(row.brand) ||
        (key === 'question_07' && row.location.toLowerCase() === 'alberta' && row.brand === 'rebuilt'));
      if (match) recordYes(key, `CARFAX registration · ${match.location} (${match.brand})`);
      else if (allNormal && complete && tested.test(checks)) {
        suggest(key, 'No', `CARFAX checked for ${label}. Listed registrations show Normal branding`);
      } else if (allNormal && !complete && noDamage && !hasDamageRecord.test(text) && key === 'question_08') {
        suggest(key, 'No', 'CARFAX summary shows Normal registration and no accident or damage records. Review full branding history');
      }
    }
    if (entries.some(row => /^(?:manufacturer buyback|manufacturer repurchase)$/.test(row.brand)) ||
        /^\s*(?:vehicle\s+)?(?:was\s+)?(?:bought back|repurchased) by (?:the )?manufacturer[.!]?\s*$/im.test(text)) {
      recordYes('question_01', 'CARFAX documents manufacturer repurchase');
    }
    if (elsewhere.length) {
      recordYes('question_11', 'CARFAX registration location');
      if (fields.question_11 === 'Yes') fields.province_country = elsewhere.join(', ');
    } else if (complete && /\bno u\.s\. history found\b/i.test(summary) && /\bno import\s*\/\s*export records found\b/i.test(summary)) {
      suggest('question_11', 'No', 'CARFAX registration history lists only Alberta and reports no U.S. or import/export history');
    }
    recordedInspection(text, fields);
    if (fields.question_11 === 'Yes' && registrationTransition(text) &&
        entries.some(row => row.location.toLowerCase() === 'alberta') && !/\b(?:inspection exempt(?:ion)? granted|out[- ]of[- ]province inspection waived)\b/i.test(text)) {
      suggest('question_12', 'Yes', 'CARFAX shows used Québec to Alberta registration. Confirm the inspection requirement with Alberta records');
    }
    if (fields.question_12 === 'Yes' && !fields.inspection_details_1) notes.inspection_details_1 = 'Enter the result from the Alberta out-of-province inspection record.';
    if (fields.question_11 === 'No' && !fields.question_12) notes.question_12 = 'CARFAX lists Alberta registrations only.';
    return fields;
  }

  function reportEvidence(kind, rawText, profile) {
    const text = clean(rawText).normalize('NFC').replace(/\r\n?/g, '\n');
    const vins = vinCandidates(text);
    // Match the VIN independently of the Store's annotation, such as "(SS)" in the Profile.
    const savedVin = clean(profile.vin);
    const profileVins = vinCandidates(savedVin);
    if (savedVin && profileVins.length !== 1) {
      return { fields: {}, issue: 'The Vehicle Profile needs one readable VIN to match reports.' };
    }
    const profileVin = profileVins[0];
    if (vins.length !== 1 || (profileVin && vins[0] !== profileVin)) {
      return { fields: {}, vinMismatch: !!profileVin && vins.length > 0 && !vins.includes(profileVin), issue: vins.length ? 'The report VIN could not be matched to this vehicle.' :
        'The report VIN could not be read. Check the file or enter the values by hand.' };
    }
    const notes = {};
    const suggestions = {};
    const fields = kind === 'inspection' ? inspectionFields(text) : historyFields(text, profile, notes, suggestions);
    if (!profileVin) {
      if (!fields.year || !fields.make || clean(profile.year) !== fields.year ||
          clean(profile.make).toLowerCase() !== fields.make.toLowerCase() ||
          !fields.model || oneLine(profile.model).toLowerCase() !== oneLine(fields.model).toLowerCase()) {
        return { fields: {}, issue: 'Add a VIN to the Vehicle Profile to match this report automatically.' };
      }
      fields.vin = vins[0];
    }
    return { fields, notes, suggestions, issue: '' };
  }

  function mergeFields(profile, reports, edits, licensedBusinessName = '') {
    const values = { ...profileFields(profile), business_name: clean(licensedBusinessName) };
    const sources = {};
    for (const [key, value] of Object.entries(values)) {
      if (value) sources[key] = key === 'business_name' ? 'Store Administration' : 'Vehicle Profile';
    }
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
        const suggestion = report.suggestions?.[key];
        sources[key] = suggestion ? `${suggestion} · Review suggested ${value}` : report.notes?.[key] || report.label;
      }
    }
    for (const report of reports) {
      for (const [key, note] of Object.entries(report.notes || {})) {
        if (!values[key] && !sources[key]) sources[key] = note;
      }
    }
    if ((edits.question_12 ?? values.question_12) !== 'Yes') {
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

  function driveReportLink(value) {
    const safe = safeReportUrl(value);
    if (!safe) return null;
    const url = new URL(safe);
    const isDrive = url.origin === 'https://drive.google.com';
    const isDocs = url.origin === 'https://docs.google.com';
    if (!isDrive && !isDocs) return null;
    const path = isDrive ? /^\/file\/(?:u\/\d+\/)?d\/([^/]+)(?:\/(?:view|preview|edit))?\/?$/ :
      /^\/document\/(?:u\/\d+\/)?d\/([^/]+)(?:\/(?:view|preview|edit))?\/?$/;
    const id = url.pathname.match(path)?.[1] ||
      (/^\/(?:open|uc)$/.test(url.pathname) ? url.searchParams.get('id') : '');
    const resourceKey = url.searchParams.get('resourcekey') || url.searchParams.get('resourceKey') || '';
    if (!/^[\w-]{1,256}$/.test(id || '') || (resourceKey && !/^[\w-]{1,256}$/.test(resourceKey))) return null;
    return { id, resourceKey };
  }

  function isCarfaxReport(text) {
    const content = oneLine(text);
    return /\bcarfax\b/i.test(content) && /\bvehicle history report\b/i.test(content) &&
      /\b(?:last reported odometer|accident\s*\/\s*damage|detailed history|report status)\b/i.test(content);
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
    for (const key of Object.keys(textFields)) {
      const field = form.getTextField(key);
      const value = clean(values[key]);
      // The standard template caps VINs at 17 characters. Allow the vehicle's annotation in the draft.
      if (key === 'vin' && value.length > 17 && vinCandidates(value).length === 1) {
        if (field.isCombed()) field.disableCombing();
        field.setMaxLength(value.length);
      }
      field.setText(value || undefined);
    }
    questions.forEach((_, index) => {
      const key = questionKey(index + 1);
      const field = form.getRadioGroup(key);
      if (values[key] === 'Yes' || values[key] === 'No') field.select(values[key]);
      else field.clear();
    });
    return doc.save();
  }

  return { textFields, questions, questionKey, reportEvidence, mergeFields, safeReportUrl, driveReportLink, isCarfaxReport, reportFormat, fillPdf };
});
