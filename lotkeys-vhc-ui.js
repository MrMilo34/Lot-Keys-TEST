(function () {
  'use strict';

  const vhc = window.LotKeysVHC;
  const maxFileBytes = 24 * 1024 * 1024;
  const templateUrl = './assets/amvic-vehicle-history-checklist.pdf';
  const pdfJsBase = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
  let pdfLibrary;

  function loadPdfLibrary() {
    if (!pdfLibrary) {
      pdfLibrary = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js';
        script.integrity = 'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI';
        script.crossOrigin = 'anonymous';
        script.onload = () => window.PDFLib ? resolve(window.PDFLib) : reject(new Error('PDF editor unavailable.'));
        script.onerror = () => {
          script.remove();
          reject(new Error('PDF editor unavailable. Try again when connected.'));
        };
        document.head.append(script);
      }).catch(error => {
        pdfLibrary = null;
        throw error;
      });
    }
    return pdfLibrary;
  }

  async function canvasImage(canvas) {
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
      if (!blob) return reject(new Error('Could not read the report image.'));
      resolve(new File([blob], 'report-page.png', { type: 'image/png' }));
    }));
  }

  function pageText(items) {
    const lines = [];
    for (const item of items) {
      if (!item.str) continue;
      const y = item.transform[5];
      const current = lines.at(-1);
      if (current && Math.abs(current.y - y) < 3) current.items.push(item);
      else lines.push({ y, items: [item] });
    }
    return lines.map(line => line.items.sort((a, b) => a.transform[4] - b.transform[4])
      .map(item => item.str).join(' ')).join('\n');
  }

  async function readImage(file, scan, progress, isCurrent, inspectionProfile) {
    const original = (await scan([file], progress)).rawText;
    if (!isCurrent() || !inspectionProfile || vhc.reportEvidence('inspection', original, inspectionProfile).fields.odometer) return original;
    // Re-read the identity block when the full-page OCR misses small print in a photographed form.
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      try {
        const height = Math.ceil(image.height * 0.32);
        canvas.width = Math.min(2500, image.width * 3);
        canvas.height = Math.ceil(canvas.width * height / image.width);
        const context = canvas.getContext('2d');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.filter = 'grayscale(1) contrast(1.4)';
        context.drawImage(image, 0, 0, image.width, height, 0, 0, canvas.width, canvas.height);
      } finally {
        image.close();
      }
      if (!isCurrent()) return original;
      const crop = (await scan([await canvasImage(canvas)], progress)).rawText;
      return vhc.reportEvidence('inspection', crop, inspectionProfile).issue ? original : crop;
    } catch {
      return original;
    }
  }

  async function readFile(file, scan, progress, isCurrent, inspectionProfile, textOnly = false) {
    const format = vhc.reportFormat(file);
    if (!format || file.size > maxFileBytes) {
      throw new Error('Choose a PDF, JPG, PNG, WebP or TXT file up to 24 MB.');
    }
    if (format === 'text') return file.text();
    if (format === 'image') return readImage(file, scan, progress, isCurrent, inspectionProfile);
    const lib = await import(pdfJsBase + 'pdf.mjs');
    lib.GlobalWorkerOptions.workerSrc = pdfJsBase + 'pdf.worker.mjs';
    const task = lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
    // Password-protected documents can be opened by the user and supplied as text.
    task.onPassword = () => task.destroy();
    try {
      const pdf = await task.promise;
      if (pdf.numPages > 30) throw new Error('Choose a report with up to 30 pages.');
      const pages = [];
      for (let number = 1; number <= pdf.numPages && isCurrent(); number++) {
        progress({ stage: `Reading PDF page ${number} of ${pdf.numPages}` });
        const page = await pdf.getPage(number);
        const extracted = pageText((await page.getTextContent()).items);
        if (textOnly || extracted.replace(/\s/g, '').length >= 100) {
          pages.push(extracted);
          continue;
        }
        if (number > 6) throw new Error('For scanned reports, choose a file with up to six pages.');
        const scale = Math.min(3, 1700 / page.getViewport({ scale: 1 }).width);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
        pages.push(await readImage(await canvasImage(canvas), scan, progress, isCurrent, inspectionProfile));
      }
      return pages.join('\n');
    } finally {
      if (!task.destroyed) await task.destroy();
    }
  }

  function textField(key) {
    return `<div class="field"><label for="vhc-${key}">${vhc.textFields[key]}</label><input type="text" id="vhc-${key}" name="${key}" maxlength="160" aria-describedby="vhc-source-${key}"><small class="vhc-help" id="vhc-source-${key}" data-source="${key}"></small></div>`;
  }

  function reviewHtml() {
    const extras = {
      10: ['repair_cost'],
      11: ['province_country'],
      12: ['inspection_details_1', 'inspection_details_2', 'inspection_details_3']
    };
    return `
      <h3>Vehicle details</h3>
      <div class="vhc-fields">${Object.keys(vhc.textFields).slice(0, 7).map(textField).join('')}</div>
      <div class="vhc-review-heading"><h3>Vehicle history</h3><span class="vhc-help" data-answer-count></span></div>
      <p class="small" data-damage-review hidden>Review the suggested answers against the vehicle’s known history. CARFAX only includes records it received.</p>
      ${vhc.questions.map((question, index) => {
        const key = vhc.questionKey(index + 1);
        return `<div class="vhc-row"><div class="vhc-question field"><label for="vhc-${key}">${question}</label>
          <select id="vhc-${key}" name="${key}" aria-describedby="vhc-source-${key}"><option value="">Blank</option><option>Yes</option><option>No</option></select>
          <small class="vhc-help" id="vhc-source-${key}" data-source="${key}"></small></div>
          ${extras[index + 1] ? `<div class="vhc-fields">${extras[index + 1].map(textField).join('')}</div>` : ''}
        </div>`;
      }).join('')}
      <div class="vhc-fields">${['date', 'customer', 'sales_person'].map(textField).join('')}</div>`;
  }

  function show(options) {
    const { modal, modalBody, match, scan, listDocuments, getDocument, submitInspection, checkScope, getBusinessName, getDriveReport } = options;
    modalBody.innerHTML = `
      <div class="lotkeys-vhc">
        <div class="modal-head"><h2>Vehicle History Checklist</h2><button class="close" type="button" aria-label="Close">×</button></div>
        <div class="field">
          <label for="vhc-search">Find a Vehicle Profile</label>
          <input id="vhc-search" type="search" data-search placeholder="Year, make, model, stock # or VIN" autocomplete="off">
        </div>
        <div data-results></div>
        <div data-selected class="small" aria-live="polite"></div>
        <section data-checklist hidden>
          <fieldset data-source-inputs class="vhc-source-inputs">
            <legend>Sources</legend>
            <div class="vhc-reports">
              <section class="vhc-source-card" aria-labelledby="vhc-carfax-heading">
                <h3 id="vhc-carfax-heading">CARFAX</h3>
                <div class="field">
                  <label for="vhc-report-url">Report link</label>
                  <div class="vhc-link-row">
                    <input id="vhc-report-url" type="url" data-url placeholder="Paste a CARFAX or Google Drive file link" autocomplete="off">
                    <a class="btn ghost" data-open-report target="_blank" rel="noopener noreferrer" hidden>Open CARFAX</a>
                  </div>
                  <p class="vhc-help" data-link-help></p>
                </div>
                <div class="field">
                  <label for="vhc-history-file">Choose report PDF or file</label>
                  <input id="vhc-history-file" data-upload="history" type="file" accept=".pdf,.txt,.jpg,.jpeg,.png,.webp">
                </div>
                <div class="field" data-history-picker hidden>
                  <label for="vhc-history-document">Report in Vehicle Profile documents</label>
                  <select id="vhc-history-document" data-history-documents></select>
                </div>
              </section>
              <section class="vhc-source-card" aria-labelledby="vhc-inspection-heading">
                <h3 id="vhc-inspection-heading">AMVIC inspection</h3>
                <div class="field">
                  <label for="vhc-inspection-document">Vehicle Profile document</label>
                  <select id="vhc-inspection-document" data-documents><option value="">Choose a document</option></select>
                </div>
                <div class="field">
                  <label for="vhc-inspection-file">Or upload an inspection</label>
                  <input id="vhc-inspection-file" data-upload="inspection" type="file" accept=".pdf,.txt,.jpg,.jpeg,.png,.webp">
                </div>
                <button class="btn ghost" type="button" data-submit hidden>Submit inspection for Administration approval</button>
              </section>
            </div>
          </fieldset>
          <div class="vhc-apply">
            <button class="btn primary" type="button" data-apply-sources>Apply From Sources</button>
            <p class="vhc-help" role="status" data-status></p>
          </div>
          <form data-review>${reviewHtml()}
            <div class="vhc-save">
              <button class="btn primary" type="submit">Save checklist PDF</button>
              <p class="vhc-help" role="status" data-save-status></p>
            </div>
          </form>
        </section>
      </div>`;
    const root = modalBody.querySelector('.lotkeys-vhc');
    const get = selector => root.querySelector(selector);
    const search = get('[data-search]');
    const results = get('[data-results]');
    const review = get('[data-review]');
    const docs = get('[data-documents]');
    const historyDocs = get('[data-history-documents]');
    const historyUpload = get('[data-upload="history"]');
    const inspectionUpload = get('[data-upload="inspection"]');
    const applyButton = get('[data-apply-sources]');
    const sourceInputs = get('[data-source-inputs]');
    const pending = new Set();
    const queuedInspections = new WeakSet();
    const saveButton = review.querySelector('button[type=submit]');
    const submit = get('[data-submit]');
    const status = get('[data-status]');
    const reportLink = get('[data-open-report]');
    const reportUrl = get('[data-url]');
    let selected, revision = 0, searchRevision = 0, automaticHistoryDocument = false;
    let reports, edits, inspectionFile, documents = [], businessName = '', businessNameUnavailable = false;
    let documentsReady = Promise.resolve();
    const businessNameResult = getBusinessName().then(name => ({ name })).catch(() => ({ name: '', unavailable: true }));

    const isCurrent = version => modal.open && root.isConnected && revision === version;
    const errorText = error => error?.message || String(error);
    const profileName = profile => profile.name || [profile.year, profile.make, profile.model].filter(Boolean).join(' ') || profile.vin || profile.stock;

    function updateLink() {
      const url = vhc.safeReportUrl(reportUrl.value);
      const drive = vhc.driveReportLink(url);
      reportLink.hidden = !url;
      reportLink.textContent = drive ? 'Open in Drive' : 'Open CARFAX';
      if (url) reportLink.href = url;
      else reportLink.removeAttribute('href');
      get('[data-link-help]').textContent = drive ? 'Apply From Sources reads this file through your Google Drive connection.' :
        url ? 'Open CARFAX, use Print to save a PDF, then choose the file below.' :
        'Choose a report file or enter a Google Drive file link.';
    }

    function showEvidenceReviewNote() {
      get('[data-damage-review]').hidden = !Object.keys(reports.history?.suggestions || {}).some(key => !Object.hasOwn(edits, key));
    }

    function updateReview() {
      const { values, sources } = vhc.mergeFields(selected, [reports.inspection, reports.history].filter(Boolean), edits, businessName);
      showEvidenceReviewNote();
      for (const control of review.elements) {
        if (!control.name) continue;
        const next = values[control.name] ?? '';
        if (control.value !== next) control.value = next;
        const defaultBusinessHint = businessNameUnavailable ?
          'Store name could not be loaded. Enter the licensed name for this checklist.' :
          'Enter the licensed name, or set the Store default in Admin Level 2.';
        const showHint = control.name === 'business_name' && !control.value && !Object.hasOwn(edits, 'business_name');
        get(`[data-source="${control.name}"]`).textContent = sources[control.name] || (showHint ? defaultBusinessHint : '');
      }
      updateAnswerCount();
    }

    function updateAnswerCount() {
      const answered = vhc.questions.filter((_, index) => review.elements.namedItem(vhc.questionKey(index + 1)).value).length;
      get('[data-answer-count]').textContent = `${answered} of ${vhc.questions.length} answered`;
    }

    function selectProfile(profile) {
      const version = ++revision;
      searchRevision++;
      selected = profile;
      reports = {};
      edits = {};
      documents = [];
      inspectionFile = null;
      pending.clear();
      automaticHistoryDocument = false;
      sourceInputs.disabled = false;
      applyButton.disabled = false;
      applyButton.textContent = 'Apply From Sources';
      get('[data-history-picker]').hidden = true;
      historyDocs.replaceChildren();
      results.replaceChildren();
      get('[data-selected]').textContent = [profileName(profile), profile.stock && 'STK# ' + profile.stock, profile.vin].filter(Boolean).join(' · ');
      get('[data-checklist]').hidden = false;
      get('[data-save-status]').textContent = '';
      saveButton.disabled = false;
      submit.hidden = true;
      reportUrl.value = profile.carfaxUrl || '';
      updateLink();
      if (vhc.driveReportLink(reportUrl.value)) pending.add('history');
      root.querySelectorAll('[data-upload]').forEach(control => { control.value = ''; });
      updateReview();
      status.textContent = '';
      docs.replaceChildren(new Option('Loading documents…', ''));
      void businessNameResult.then(({ name, unavailable }) => {
        if (!isCurrent(version)) return;
        businessName = name;
        businessNameUnavailable = unavailable;
        updateReview();
      });
      documentsReady = listDocuments(profile).then(available => {
        if (!isCurrent(version)) return;
        documents = available.filter(file => (vhc.reportFormat(file) ||
          (file.driveFileId && file.type === 'application/vnd.google-apps.document')) && !(Number(file.size) > maxFileBytes));
        docs.replaceChildren(new Option(documents.length ? 'Choose a document' : 'No readable profile documents', ''));
        historyDocs.add(new Option('Choose a report', ''));
        const suggested = [];
        documents.forEach((file, index) => {
          historyDocs.add(new Option(file.name, String(index)));
          if (/\bcar[ -]?fax\b/i.test(file.name.replace(/_/g, ' '))) suggested.push(index);
          else if (vhc.reportFormat(file)) docs.add(new Option(file.name, String(index)));
        });
        if (documents.length) {
          get('[data-history-picker]').hidden = false;
          if (suggested.length === 1 && !sourceFor('history')) {
            historyDocs.value = String(suggested[0]);
            automaticHistoryDocument = true;
            pending.add('history');
          }
        }
        if (docs.options.length === 1) docs.options[0].textContent = 'No inspection documents found';
      }).catch(() => {
        if (isCurrent(version)) docs.replaceChildren(new Option('Documents unavailable · choose a file', ''));
      });
    }

    async function searchProfiles() {
      const version = ++searchRevision;
      const current = () => modal.open && root.isConnected && searchRevision === version;
      const query = search.value.trim();
      results.replaceChildren();
      if (!query) return;
      try {
        const matches = await match(query);
        if (!current()) return;
        if (!matches.length) results.textContent = 'No matching Vehicle Profiles.';
        for (const profile of matches) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'btn ghost';
          button.textContent = [profileName(profile), profile.stock && 'STK# ' + profile.stock, profile.vin].filter(Boolean).join(' · ');
          button.onclick = () => {
            search.value = profileName(profile) || '';
            void selectProfile(profile);
          };
          results.append(button);
        }
      } catch (error) {
        if (current()) results.textContent = errorText(error);
      }
    }

    function markSourceChanged(kind) {
      delete reports[kind];
      pending.add(kind);
      if (kind === 'inspection') {
        inspectionFile = null;
        submit.hidden = true;
      }
      updateReview();
      get('[data-save-status]').textContent = '';
      status.textContent = 'Select Apply From Sources to read your changes.';
    }

    function sourceFor(kind) {
      const history = kind === 'history';
      const file = (history ? historyUpload : inspectionUpload).files[0];
      const menu = history ? historyDocs : docs;
      const document = menu.value ? documents[Number(menu.value)] : null;
      const link = history ? vhc.driveReportLink(reportUrl.value) : null;
      if (file) return { label: file.name, file };
      if (document && (!link || !automaticHistoryDocument)) return { label: document.name, document };
      return link ? { label: 'Google Drive report', link } : null;
    }

    async function findSavedCarfax(profile, current) {
      const candidates = documents.filter(document => {
        const format = vhc.reportFormat(document);
        const namedInspection = /\b(inspection|amvic|assessment)\b/i.test(document.name.replace(/_/g, ' '));
        return !namedInspection && (format === 'pdf' || format === 'text' ||
          document.type === 'application/vnd.google-apps.document');
      }).slice(0, 6);
      let match;
      for (const document of candidates) {
        if (!current()) return null;
        let text;
        try {
          const file = await getDocument(document, 'history', maxFileBytes);
          if (!current()) return null;
          text = await readFile(file, scan, () => {}, current, undefined, true);
        } catch {
          continue;
        }
        if (!current() || !vhc.isCarfaxReport(text)) continue;
        const evidence = vhc.reportEvidence('history', text, profile);
        if (evidence.issue) continue;
        if (match) throw new Error('More than one CARFAX report matches. Choose the current report in Vehicle Profile documents.');
        match = { kind: 'history', label: document.name, evidence };
      }
      return match;
    }

    async function applySources() {
      if (!selected || applyButton.disabled) return;
      const profile = selected;
      const version = revision;
      const current = () => isCurrent(version);
      const sources = ['history', 'inspection'].flatMap(kind => {
        const source = sourceFor(kind);
        return source ? [{ kind, ...source }] : [];
      });
      applyButton.disabled = true;
      sourceInputs.disabled = true;
      applyButton.textContent = 'Reading sources…';
      get('[data-save-status]').textContent = '';
      const messages = [];
      let applied = 0;
      try {
        await checkScope();
        if (!sources.some(source => source.kind === 'history')) {
          status.textContent = 'Checking Vehicle Profile documents…';
          await documentsReady;
          if (!current()) return;
          delete reports.history;
          const chosen = sourceFor('history');
          if (chosen) sources.unshift({ kind: 'history', ...chosen });
          else {
            try {
              const saved = await findSavedCarfax(profile, current);
              if (saved) sources.unshift(saved);
            } catch (error) {
              messages.push(errorText(error));
            }
          }
        }
        for (const source of sources) {
          if (!current()) return;
          const { kind, label, document, link } = source;
          status.textContent = `Reading ${label}…`;
          delete reports[kind];
          if (kind === 'inspection') {
            inspectionFile = null;
            submit.hidden = true;
          }
          try {
            let evidence = source.evidence;
            if (!evidence) {
              let file = source.file;
              if (link) {
                file = await getDriveReport(link, maxFileBytes);
                if (!current()) return;
              } else if (document) {
                file = await getDocument(document, kind, maxFileBytes);
                if (!current()) return;
              }
              const read = await readFile(file, scan, progress => {
                if (current()) status.textContent = `${label} · ${progress.stage || 'Reading'}`;
              }, current, kind === 'inspection' ? profile : undefined);
              if (!current()) return;
              await checkScope();
              if (!current()) return;
              evidence = vhc.reportEvidence(kind, read, profile);
            }
            if (kind === 'inspection' && source.file && !evidence.vinMismatch && !queuedInspections.has(source.file)) {
              inspectionFile = source.file;
              submit.hidden = false;
              submit.disabled = false;
            }
            if (evidence.issue) messages.push(`${label}: ${evidence.issue}`);
            else {
              reports[kind] = { ...evidence, label, fromDriveLink: !!link };
              applied++;
            }
          } catch (error) {
            const cannotOpenDrive = (link || (kind === 'history' && document?.driveFileId)) &&
              [403, 404].includes(error.status);
            messages.push(`${label}: ${cannotOpenDrive ?
              'Check that your connected Google account can open the file, or attach a copy.' : errorText(error)}`);
          } finally {
            if (current()) pending.delete(kind);
          }
        }
        if (!current()) return;
        await checkScope();
        if (!current()) return;
        updateReview();
        const saved = sources.find(source => source.kind === 'history' && source.evidence);
        const savedText = saved && reports.history ? `Used ${saved.label} from Vehicle Profile documents.` : '';
        const appliedText = applied ? `Applied ${applied} ${applied === 1 ? 'source' : 'sources'}. Review the checklist below.` : '';
        const missingHistory = !sources.some(source => source.kind === 'history');
        const guidance = missingHistory && vhc.safeReportUrl(reportUrl.value) ?
          'Open CARFAX and save the report as a PDF, then choose it or select an existing report document.' :
          !sources.length ? 'Choose a report or inspection file, or add a Google Drive report link.' : '';
        status.textContent = [savedText, appliedText, ...messages, guidance].filter(Boolean).join(' ');
      } catch (error) {
        if (current()) status.textContent = errorText(error);
      } finally {
        if (current()) {
          applyButton.disabled = false;
          sourceInputs.disabled = false;
          applyButton.textContent = 'Apply From Sources';
        }
      }
    }

    search.oninput = searchProfiles;
    root.querySelector('.close').onclick = () => modal.close();
    reportUrl.oninput = () => {
      updateLink();
      if (sourceFor('history')?.link || reports.history?.fromDriveLink) markSourceChanged('history');
    };
    applyButton.onclick = applySources;
    historyUpload.onchange = () => {
      if (historyUpload.files.length) historyDocs.value = '';
      markSourceChanged('history');
    };
    historyDocs.onchange = () => {
      automaticHistoryDocument = false;
      if (historyDocs.value) historyUpload.value = '';
      markSourceChanged('history');
    };
    inspectionUpload.onchange = () => {
      if (inspectionUpload.files.length) docs.value = '';
      markSourceChanged('inspection');
    };
    docs.onchange = () => {
      if (docs.value) inspectionUpload.value = '';
      markSourceChanged('inspection');
    };
    review.oninput = event => {
      const { name, value } = event.target;
      if (!name) return;
      edits[name] = value;
      if (name === 'question_12') updateReview();
      else {
        get(`[data-source="${name}"]`).textContent = '';
        showEvidenceReviewNote();
        updateAnswerCount();
      }
    };
    submit.onclick = async () => {
      if (!inspectionFile || submit.disabled) return;
      const version = revision;
      const pendingFile = inspectionFile;
      submit.disabled = true;
      queuedInspections.add(pendingFile);
      try {
        await submitInspection(selected, pendingFile);
        if (isCurrent(version) && inspectionFile === pendingFile) {
          submit.hidden = true;
          status.textContent = 'Inspection queued for Administration approval.';
        }
      } catch (error) {
        queuedInspections.delete(pendingFile);
        if (isCurrent(version) && inspectionFile === pendingFile) {
          submit.disabled = false;
          status.textContent = errorText(error);
        }
      }
    };
    review.onsubmit = async event => {
      event.preventDefault();
      const saveStatus = get('[data-save-status]');
      if (saveButton.disabled) return;
      if (applyButton.disabled) {
        saveStatus.textContent = 'Wait for the report to finish reading before saving.';
        return;
      }
      if ([...pending].some(kind => sourceFor(kind))) {
        saveStatus.textContent = 'Select Apply From Sources before saving the checklist.';
        return;
      }
      const version = revision;
      const values = Object.fromEntries(new FormData(review));
      saveButton.disabled = true;
      saveStatus.textContent = 'Preparing PDF…';
      try {
        await checkScope();
        if (!isCurrent(version)) return;
        const [library, response] = await Promise.all([loadPdfLibrary(), fetch(templateUrl)]);
        if (!response.ok) throw new Error('Could not load the checklist form.');
        const bytes = await vhc.fillPdf(library, await response.arrayBuffer(), values);
        await checkScope();
        if (!isCurrent(version)) return;
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        const link = document.createElement('a');
        const suffix = (values.vin || selected.stock || 'draft').replace(/[^a-z0-9-]+/gi, '').slice(0, 24) || 'draft';
        link.href = url;
        link.download = `Vehicle-History-Checklist-${suffix}.pdf`;
        root.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        saveStatus.textContent = 'Checklist PDF ready to save.';
      } catch (error) {
        if (isCurrent(version)) saveStatus.textContent = errorText(error);
      } finally {
        if (isCurrent(version)) saveButton.disabled = false;
      }
    };
    function clearClosedChecklist() {
      if (modal.open && root.isConnected) return;
      modal.removeEventListener('close', clearClosedChecklist);
      if (!root.isConnected) return;
      revision++;
      historyUpload.value = '';
      inspectionUpload.value = '';
      reports = {};
      edits = {};
      documents = [];
      inspectionFile = null;
      selected = null;
    }
    modal.addEventListener('close', clearClosedChecklist);
    if (!modal.open) modal.showModal();
    search.focus();
  }

  window.LotKeysVHCUI = { show };
})();
