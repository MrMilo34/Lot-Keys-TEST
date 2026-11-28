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

  async function readFile(file, scan, progress, isCurrent, inspectionProfile) {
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
        if (extracted.replace(/\s/g, '').length >= 100) {
          pages.push(extracted);
          continue;
        }
        if (number > 6) throw new Error('For scanned reports, select up to six pages or paste the report text.');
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
    return `<label>${vhc.textFields[key]}<input type="text" name="${key}" maxlength="160"><small data-source="${key}"></small></label>`;
  }

  function reviewHtml() {
    const extras = {
      10: ['repair_cost'],
      11: ['province_country'],
      12: ['inspection_details_1', 'inspection_details_2', 'inspection_details_3']
    };
    return `
      <div class="vhc-fields">${Object.keys(vhc.textFields).slice(0, 7).map(textField).join('')}</div>
      <h3>Vehicle history</h3>
      <p class="small" data-damage-review hidden>Review the suggested answers against the vehicle’s known history. CARFAX only includes records it received.</p>
      ${vhc.questions.map((question, index) => {
        const key = vhc.questionKey(index + 1);
        return `<div class="vhc-row"><label class="vhc-question">${question}
          <select name="${key}"><option value="">Blank</option><option>Yes</option><option>No</option></select>
          <small data-source="${key}"></small></label>
          ${extras[index + 1] ? `<div class="vhc-fields">${extras[index + 1].map(textField).join('')}</div>` : ''}
        </div>`;
      }).join('')}
      <div class="vhc-fields">${['date', 'customer', 'sales_person'].map(textField).join('')}</div>`;
  }

  function show(options) {
    const { modal, modalBody, match, scan, listDocuments, getDocument, submitInspection, checkScope, getBusinessName } = options;
    modalBody.innerHTML = `
      <div class="lotkeys-vhc">
        <div class="modal-head"><h2>Vehicle History Checklist</h2><button class="close" type="button" aria-label="Close">×</button></div>
        <label>Find a Vehicle Profile
          <input class="search" type="search" data-search placeholder="Year, make, model, stock # or VIN" autocomplete="off">
        </label>
        <div data-results></div>
        <div data-selected class="small" aria-live="polite"></div>
        <section data-checklist hidden>
          <div class="vhc-reports">
            <section>
              <h3>CARFAX</h3>
              <label>Report URL <input type="url" data-url></label>
              <a data-open-report target="_blank" rel="noopener noreferrer" hidden>Open CARFAX</a>
              <label>Choose a report file <input data-upload="history" type="file" accept=".pdf,.txt,.jpg,.jpeg,.png,.webp"></label>
              <details><summary>Paste report text</summary>
                <label>Report text <textarea data-report-text rows="4"></textarea></label>
                <button class="btn ghost" type="button" data-read-text>Read report text</button>
              </details>
            </section>
            <section>
              <h3>AMVIC inspection</h3>
              <label>Choose an inspection file <input data-upload="inspection" type="file" accept=".pdf,.txt,.jpg,.jpeg,.png,.webp"></label>
              <label>Use a Vehicle Profile document <select data-documents><option value="">Choose a document</option></select></label>
              <button class="btn ghost" type="button" data-read-document disabled>Read selected document</button>
              <button class="btn ghost" type="button" data-submit hidden>Submit inspection for Administration approval</button>
            </section>
          </div>
          <p class="small" role="status" data-status></p>
          <form data-review>${reviewHtml()}
            <button class="btn primary" type="submit">Save checklist PDF</button>
            <p class="small" role="status" data-save-status></p>
          </form>
        </section>
      </div>`;
    const root = modalBody.querySelector('.lotkeys-vhc');
    const get = selector => root.querySelector(selector);
    const search = get('[data-search]');
    const results = get('[data-results]');
    const review = get('[data-review]');
    const docs = get('[data-documents]');
    const saveButton = review.querySelector('button[type=submit]');
    const submit = get('[data-submit]');
    const status = get('[data-status]');
    const readDocument = get('[data-read-document]');
    const reportLink = get('[data-open-report]');
    const reportUrl = get('[data-url]');
    let selected, revision = 0, searchRevision = 0;
    const imports = { inspection: 0, history: 0 };
    let reports, edits, inspectionFile, documents = [], businessName = '', businessNameUnavailable = false;
    const businessNameResult = getBusinessName().then(name => ({ name })).catch(() => ({ name: '', unavailable: true }));

    const isCurrent = version => modal.open && root.isConnected && revision === version;
    const errorText = error => error?.message || String(error);
    const profileName = profile => profile.name || [profile.year, profile.make, profile.model].filter(Boolean).join(' ') || profile.vin || profile.stock;

    function updateLink() {
      const url = vhc.safeReportUrl(reportUrl.value);
      reportLink.hidden = !url;
      if (url) reportLink.href = url;
      else reportLink.removeAttribute('href');
    }

    function showEvidenceReviewNote() {
      get('[data-damage-review]').hidden = !Object.keys(reports.history?.suggestions || {}).some(key => !Object.hasOwn(edits, key));
    }

    function updateReview() {
      const { values, sources } = vhc.mergeFields(selected, [reports.inspection, reports.history].filter(Boolean), edits, businessName);
      showEvidenceReviewNote();
      for (const control of review.elements) {
        if (!control.name) continue;
        control.value = values[control.name] ?? '';
        const defaultBusinessHint = businessNameUnavailable ?
          'Store name could not be loaded. Enter the licensed name for this checklist.' :
          'Enter the licensed name, or set the Store default in Admin Level 2.';
        const showHint = control.name === 'business_name' && !control.value && !Object.hasOwn(edits, 'business_name');
        get(`[data-source="${control.name}"]`).textContent = sources[control.name] || (showHint ? defaultBusinessHint : '');
      }
    }

    async function selectProfile(profile) {
      const version = ++revision;
      searchRevision++;
      selected = profile;
      reports = {};
      edits = {};
      documents = [];
      inspectionFile = null;
      results.replaceChildren();
      get('[data-selected]').textContent = [profileName(profile), profile.stock && 'STK# ' + profile.stock, profile.vin].filter(Boolean).join(' · ');
      get('[data-checklist]').hidden = false;
      get('[data-save-status]').textContent = '';
      saveButton.disabled = false;
      submit.hidden = true;
      reportUrl.value = profile.carfaxUrl || '';
      updateLink();
      root.querySelectorAll('[data-upload], [data-report-text]').forEach(control => { control.value = ''; });
      updateReview();
      status.textContent = 'Review the suggested values and complete any missing answers.';
      docs.replaceChildren(new Option('Loading documents…', ''));
      readDocument.disabled = true;
      void businessNameResult.then(({ name, unavailable }) => {
        if (!isCurrent(version)) return;
        businessName = name;
        businessNameUnavailable = unavailable;
        updateReview();
      });
      try {
        const available = await listDocuments(profile);
        if (!isCurrent(version)) return;
        documents = available.filter(file => vhc.reportFormat(file) && !(Number(file.size) > maxFileBytes));
        docs.replaceChildren(new Option(documents.length ? 'Choose a document' : 'No readable profile documents', ''));
        documents.forEach((file, index) => docs.add(new Option(file.name, String(index))));
      } catch {
        if (isCurrent(version)) docs.replaceChildren(new Option('Documents unavailable · choose a file instead', ''));
      }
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

    async function importReport(kind, label, read, contributionFile) {
      if (!selected) return;
      const version = revision;
      const run = ++imports[kind];
      const current = () => isCurrent(version) && run === imports[kind];
      let canSubmit = false;
      if (kind === 'inspection') {
        inspectionFile = null;
        submit.hidden = true;
      }
      status.textContent = `Reading ${label}…`;
      try {
        await checkScope();
        if (!current()) return;
        const text = await read(progress => {
          if (current()) status.textContent = progress.stage || `Reading ${label}…`;
        }, current);
        if (!current()) return;
        await checkScope();
        if (!current()) return;
        const evidence = vhc.reportEvidence(kind, text, selected);
        canSubmit = !evidence.vinMismatch;
        delete reports[kind];
        if (evidence.issue) {
          updateReview();
          status.textContent = evidence.issue;
          return;
        }
        reports[kind] = { ...evidence, label };
        updateReview();
        status.textContent = Object.keys(evidence.fields).length ? `Read ${label}. Review the suggested values.` :
          `Read ${label}. Enter the remaining details by hand.`;
      } catch (error) {
        if (current()) status.textContent = errorText(error);
      } finally {
        if (kind === 'inspection' && current() && contributionFile && canSubmit &&
            vhc.reportFormat(contributionFile) && contributionFile.size <= maxFileBytes) {
          inspectionFile = contributionFile;
          submit.hidden = false;
          submit.disabled = false;
        }
      }
    }

    search.oninput = searchProfiles;
    root.querySelector('.close').onclick = () => modal.close();
    reportUrl.oninput = updateLink;
    docs.onchange = () => { readDocument.disabled = !docs.value; };
    get('[data-read-text]').onclick = () => {
      const text = get('[data-report-text]').value.trim();
      if (text) void importReport('history', 'CARFAX text', () => text);
      else status.textContent = 'Paste report text first.';
    };
    for (const input of root.querySelectorAll('[data-upload]')) {
      input.onchange = () => {
        const file = input.files[0];
        if (!file) return;
        const profile = input.dataset.upload === 'inspection' ? selected : undefined;
        void importReport(input.dataset.upload, file.name, (progress, current) => readFile(file, scan, progress, current, profile), file);
      };
    }
    readDocument.onclick = () => {
      const document = documents[Number(docs.value)];
      if (!docs.value || !document) return;
      const profile = selected;
      void importReport('inspection', document.name, async (progress, current) => {
        const blob = await getDocument(document);
        if (!current()) return '';
        return readFile(new File([blob], document.name, { type: document.type || blob.type }), scan, progress, current, profile);
      });
    };
    review.oninput = event => {
      const { name, value } = event.target;
      if (!name) return;
      edits[name] = value;
      if (name === 'question_12') updateReview();
      else {
        get(`[data-source="${name}"]`).textContent = '';
        showEvidenceReviewNote();
      }
    };
    submit.onclick = async () => {
      if (!inspectionFile || submit.disabled) return;
      const version = revision;
      const pendingFile = inspectionFile;
      submit.disabled = true;
      try {
        await submitInspection(selected, pendingFile);
        if (isCurrent(version) && inspectionFile === pendingFile) {
          submit.hidden = true;
          status.textContent = 'Inspection queued for Administration approval.';
        }
      } catch (error) {
        if (isCurrent(version) && inspectionFile === pendingFile) {
          submit.disabled = false;
          status.textContent = errorText(error);
        }
      }
    };
    review.onsubmit = async event => {
      event.preventDefault();
      if (saveButton.disabled) return;
      const version = revision;
      const values = Object.fromEntries(new FormData(review));
      const saveStatus = get('[data-save-status]');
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
    if (!modal.open) modal.showModal();
    search.focus();
  }

  window.LotKeysVHCUI = { show };
})();
