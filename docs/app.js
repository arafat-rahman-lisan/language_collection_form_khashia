(function () {
  function qs(sel) { return document.querySelector(sel); }
  function qsa(sel) { return Array.from(document.querySelectorAll(sel)); }

  // --------- CONFIG ----------
  const API = "https://language-api.arafatrahmanlis02.workers.dev/api";
  const AUTH_KEY = "lc_auth_v1";

  const speakerKey = "lc_speaker_info_v2";
  const speakerLockedKey = "lc_speaker_locked_v2";
  const consentKey = "lc_speaker_consent_v2";

  const page = document.body.getAttribute("data-page");
  const sentenceId = +(document.body.getAttribute("data-sentence-id") || "0");
  const pageStoreKey = `lc_page_${page}_v2`;

  function getAuth() {
    try { return JSON.parse(localStorage.getItem(AUTH_KEY) || "null"); }
    catch { return null; }
  }
  function setAuth(a) { localStorage.setItem(AUTH_KEY, JSON.stringify(a)); }
  function clearAuth() { localStorage.removeItem(AUTH_KEY); }

  // --------- Guard: must be logged in for data pages ----------
  const auth = getAuth();
  const isDataPage = page === "1" || page === "2" || page === "3";
  if (isDataPage) {
    if (!auth || !auth.role) {
      location.href = "login.html";
      return;
    }
    // only volunteers should collect
    if (auth.role !== "VOLUNTEER") {
      alert("Only VOLUNTEER can fill collection pages.");
      location.href = "login.html";
      return;
    }
  }

  // show user pill if exists
  const userPill = qs("#userPill");
  if (userPill && auth?.code) {
    let txt = `${auth.code} • ${auth.role}`;
    if (auth.assignment?.range_start) txt += ` • ${auth.assignment.range_start}-${auth.assignment.range_end}`;
    userPill.textContent = txt;
  }

  // enforce range if assignment exists
  if (isDataPage && auth?.assignment) {
    const rs = +auth.assignment.range_start;
    const re = +auth.assignment.range_end;
    if (sentenceId && (sentenceId < rs || sentenceId > re)) {
      alert(`This page serial (${sentenceId}) is outside your assigned range (${rs}-${re}).`);
      // keep them on login
      location.href = "login.html";
      return;
    }
  }

  // ---------- Speaker ----------
  const speakerPanel = qs("#speakerPanel");
  const speakerInputs = {
    speakerId: qs("#speakerId"),
    region: qs("#region"),
    date: qs("#date")
  };

  const btnLockSpeaker = qs("#btnLockSpeaker");
  const btnNewSpeaker = qs("#btnNewSpeaker");
  const lockedBadge = qs("#lockedBadge");
  const consentBadge = qs("#consentBadge");

  function getJson(key) {
    try { return JSON.parse(localStorage.getItem(key) || "null"); }
    catch { return null; }
  }
  function setJson(key, obj) {
    localStorage.setItem(key, JSON.stringify(obj));
  }

  function isLocked() {
    return localStorage.getItem(speakerLockedKey) === "1";
  }
  function setLocked(v) {
    localStorage.setItem(speakerLockedKey, v ? "1" : "0");
  }

  function getConsent() {
    return localStorage.getItem(consentKey) || "";
  }
  function setConsent(v) {
    localStorage.setItem(consentKey, v || "");
  }

  function updateConsentBadge() {
    if (!consentBadge) return;
    const c = getConsent();
    consentBadge.textContent = c ? `Consent: ${c}` : "Consent: (not set)";
  }

  function applySpeakerLockedState() {
    const locked = isLocked();
    speakerPanel?.classList.toggle("locked", locked);

    Object.values(speakerInputs).forEach(inp => {
      if (!inp) return;
      inp.disabled = locked;
    });

    if (btnLockSpeaker) btnLockSpeaker.disabled = locked;
    if (lockedBadge) lockedBadge.style.display = locked ? "inline-flex" : "none";
  }

  function loadSpeakerToUI() {
    const info = getJson(speakerKey);
    if (!info) return;
    if (speakerInputs.speakerId) speakerInputs.speakerId.value = info.speakerId || "";
    if (speakerInputs.region) speakerInputs.region.value = info.region || "";
    if (speakerInputs.date) speakerInputs.date.value = info.date || "";
  }

  function wireSpeakerAutosave() {
    Object.values(speakerInputs).forEach(inp => {
      inp?.addEventListener("input", () => {
        setJson(speakerKey, {
          speakerId: speakerInputs.speakerId?.value?.trim() || "",
          region: speakerInputs.region?.value?.trim() || "",
          date: speakerInputs.date?.value || ""
        });
      });
    });
  }

  // ---------- Consent modal ----------
  const modalBackdrop = qs("#consentBackdrop");
  const btnConsentSave = qs("#btnConsentSave");
  const btnConsentCancel = qs("#btnConsentCancel");

  function openConsentModal(force) {
    if (!modalBackdrop) return;
    if (!force && getConsent()) return;

    const c = getConsent();
    if (c) {
      const r = qs(`input[name="consentChoice"][value="${c}"]`);
      if (r) r.checked = true;
    } else {
      qsa(`input[name="consentChoice"]`).forEach(x => x.checked = false);
    }

    modalBackdrop.style.display = "flex";
  }

  function closeConsentModal() {
    if (!modalBackdrop) return;
    modalBackdrop.style.display = "none";
  }

  if (btnConsentSave) {
    btnConsentSave.addEventListener("click", () => {
      const sel = qs('input[name="consentChoice"]:checked');
      if (!sel) {
        alert("Please select a consent option.");
        return;
      }
      setConsent(sel.value);
      updateConsentBadge();
      closeConsentModal();
    });
  }

  if (btnConsentCancel) {
    btnConsentCancel.addEventListener("click", () => {
      if (!getConsent()) {
        alert("Consent is required for this speaker. Please select one option.");
        return;
      }
      closeConsentModal();
    });
  }

  modalBackdrop?.addEventListener("click", (e) => {
    if (e.target !== modalBackdrop) return;
    if (!getConsent()) return;
    closeConsentModal();
  });

  // ---------- Speaker buttons ----------
  btnLockSpeaker?.addEventListener("click", () => {
    const sid = speakerInputs.speakerId?.value?.trim();
    const reg = speakerInputs.region?.value?.trim();
    const dt = speakerInputs.date?.value;

    if (!sid || !reg || !dt) {
      alert("Please fill Speaker ID, Region/Village, and Date before locking.");
      return;
    }
    if (!getConsent()) {
      openConsentModal(true);
      return;
    }

    setLocked(true);
    applySpeakerLockedState();
    updateConsentBadge();
  });

  btnNewSpeaker?.addEventListener("click", () => {
    setLocked(false);
    setJson(speakerKey, { speakerId: "", region: "", date: "" });
    setConsent("");
    loadSpeakerToUI();
    applySpeakerLockedState();
    updateConsentBadge();
    openConsentModal(false);
  });

  // ---------- Page fields ----------
  const pageForm = qs("#pageForm");
  function pageGet() { return getJson(pageStoreKey); }
  function pageSet(obj) { setJson(pageStoreKey, obj); }

  function loadPageFields() {
    const data = pageGet();
    if (!data) return;

    qsa("[data-save]").forEach(el => {
      const key = el.getAttribute("data-save");
      if (!(key in data)) return;

      if (el.type === "checkbox") el.checked = !!data[key];
      else el.value = data[key] ?? "";
    });
  }

  function collectPageFields() {
    const obj = {};
    qsa("[data-save]").forEach(el => {
      const key = el.getAttribute("data-save");
      if (!key) return;

      if (el.type === "checkbox") obj[key] = el.checked;
      else obj[key] = el.value;
    });
    return obj;
  }

  pageForm?.addEventListener("input", () => pageSet(collectPageFields()));
  pageForm?.addEventListener("change", () => pageSet(collectPageFields()));

  function setGivenTextsFromDataset() {
    const bn = document.body.getAttribute("data-bn") || "";
    const en = document.body.getAttribute("data-en") || "";
    const bg = qs("#banglaGiven");
    const eg = qs("#englishGiven");
    if (bg) bg.value = bn;
    if (eg) eg.value = en;
  }

  // Audio checkbox auto toggle
  const audioFile = qs("#audioFile");
  const audioRecorded = qs("#audioRecorded");
  audioFile?.addEventListener("change", () => {
    const has = audioFile.files && audioFile.files[0];
    if (audioRecorded) audioRecorded.checked = !!has;
    pageSet(collectPageFields());
  });

  // Save button
  qs("#btnSave")?.addEventListener("click", () => {
    pageSet(collectPageFields());
    alert("Saved ✅ (Speaker + this page stored in this browser)");
  });

  // Header pill
  const pill = qs("#pagePill");
  if (pill) pill.textContent = `Page ${page} • Sentence #${sentenceId}`;

  // ---------- SUBMIT (only on page 3 if button exists) ----------
  const btnSubmit = qs("#btnSubmit");
  if (btnSubmit) {
    btnSubmit.addEventListener("click", async () => {
      // speaker must be locked + consent set
      if (!isLocked()) { alert("Lock the speaker first."); return; }
      if (!getConsent()) { alert("Consent required."); return; }

      // collect all 3 pages (demo) if they have content
      const utterances = [];
      for (const p of ["1","2","3"]) {
        const key = `lc_page_${p}_v2`;
        const data = getJson(key);
        if (!data) continue;

        // only submit if romanizedEnglish exists (minimum)
        const romEn = (data.romanizedEnglish || "").trim();
        if (!romEn) continue;

        const serial = (p === "1") ? 1 : (p === "2" ? 2 : 3);

        utterances.push({
          serial,
          speaker_id: speakerInputs.speakerId.value.trim(),
          domain: "General",
          intent: "Statement",
          native_text_romanized: romEn,
          native_text_script_optional: (data.nativeSentence || "").trim(),
          bn_romanized_recommended: (data.romanizedBangla || "").trim() || "(empty)",
          bn_gloss: (document.body.getAttribute("data-bn") || "").trim(),
          en_gloss: (document.body.getAttribute("data-en") || "").trim(),
          emotion_tag: (data.emotionTag || "").trim() || "Neutral / Normal talk",
          audio_filename_uploaded: (qs("#audioFile")?.files?.[0]?.name) || "",
          collected_date: speakerInputs.date.value
        });
      }

      if (!utterances.length) {
        alert("No filled utterances found to submit (need at least Romanized English).");
        return;
      }

      const speakers = [{
        speaker_id: speakerInputs.speakerId.value.trim(),
        full_name: "",
        age: "",
        gender: "",
        location: speakerInputs.region.value.trim(),
        phone: "",
        consent_date: speakerInputs.date.value,
        collector_name: ""
      }];

      try {
        btnSubmit.disabled = true;
        btnSubmit.textContent = "Submitting...";

        const r = await fetch(API + "/volunteer/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: auth.code,
            speakers,
            utterances
          })
        });

        const d = await r.json();
        if (!r.ok || !d.ok) {
          alert(d.error || "Submit failed");
          btnSubmit.disabled = false;
          btnSubmit.textContent = "Submit (Final)";
          return;
        }

        alert(`Submitted ✅ Inserted: ${d.inserted}\nAssignment marked completed in DB.`);
      } catch (e) {
        alert("Network error: " + e.message);
      } finally {
        btnSubmit.disabled = false;
        btnSubmit.textContent = "Submit (Final)";
      }
    });
  }

  // Boot
  setGivenTextsFromDataset();
  loadSpeakerToUI();
  wireSpeakerAutosave();
  applySpeakerLockedState();
  updateConsentBadge();
  loadPageFields();

  if (!getConsent()) openConsentModal(false);
})();