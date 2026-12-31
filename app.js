(function () {
  "use strict";

  const cfg = window.WEDDING_CONFIG || {};

  // Hydrate configurable wedding details
  const setText = (id, value) => {
    const el = document.getElementById(id);
    if (el && value) el.textContent = value;
  };

  if (cfg.coupleNames) {
    document.title = `${cfg.coupleNames} — Wedding RSVP`;
  }
  setText("inviteLead", cfg.leadIn);
  setText("partnerOne", cfg.partnerOne);
  setText("partnerTwo", cfg.partnerTwo);
  setText("dateUpper", cfg.dateUpper);
  setText("timeWords", cfg.timeWords);
  setText("venueUpper", cfg.venueNameUpper || cfg.venueName);
  setText("venueRoom", cfg.venueRoom);
  setText("inviteClosing", cfg.closingLine);
  setText("deadlineDisplay", cfg.rsvpDeadline);
  setText("footerMonogram", cfg.monogram);
  setText("footerDressCode", cfg.dressCode);

  const mapLink = document.getElementById("venueMapLink");
  if (mapLink && cfg.venueMapUrl) {
    mapLink.href = cfg.venueMapUrl;
  }

  const isPreviewMode = !cfg.appsScriptUrl || !cfg.appsScriptUrl.trim();
  const previewBanner = document.getElementById("previewBanner");
  if (previewBanner && isPreviewMode && cfg.showPreviewBanner) {
    previewBanner.hidden = false;
  }

  // Save the Date Lightbox
  const stdModal = document.getElementById("stdModal");
  const openStdBtn = document.getElementById("openStdBtn");
  const closeStdBtn = document.getElementById("closeStdBtn");
  const stdBackdrop = document.getElementById("stdBackdrop");

  const closeStdModal = () => {
    if (stdModal) stdModal.hidden = true;
  };
  if (openStdBtn && stdModal) {
    openStdBtn.addEventListener("click", () => {
      stdModal.hidden = false;
    });
  }
  if (closeStdBtn) closeStdBtn.addEventListener("click", closeStdModal);
  if (stdBackdrop) stdBackdrop.addEventListener("click", closeStdModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && stdModal && !stdModal.hidden) {
      closeStdModal();
    }
  });

  // DOM References
  const form = document.getElementById("rsvpForm");
  const formSection = document.getElementById("formSection");
  const confirmSection = document.getElementById("confirmSection");
  const attendingRadios = form.querySelectorAll('input[name="attending"]');
  const attendingDetails = document.getElementById("attendingDetails");
  const guestNameInput = document.getElementById("guestName");
  const guestSideSelect = document.getElementById("guestSide");
  const guestCountSelect = document.getElementById("guestCount");
  const additionalGuestsGroup = document.getElementById("additionalGuestsGroup");
  const additionalGuestsInput = document.getElementById("additionalGuests");
  const dietaryCheckboxes = Array.from(form.querySelectorAll('input[name="dietary"]'));
  const dietaryOtherCheck = document.getElementById("dietaryOtherCheck");
  const dietaryOtherWrap = document.getElementById("dietaryOtherWrap");
  const dietaryOtherText = document.getElementById("dietaryOtherText");
  const remarksInput = document.getElementById("remarks");
  const submitBtn = document.getElementById("submitBtn");
  const submitError = document.getElementById("submitError");
  const calendarBtn = document.getElementById("calendarBtn");
  const resetBtn = document.getElementById("resetBtn");

  // Show/hide attending details
  attendingRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      const isAttending = radio.value === "yes" && radio.checked;
      attendingDetails.hidden = !isAttending;
      setFieldError("attendingError", "");
    });
  });

  // Show/hide accompanying guests field when count > 1
  guestCountSelect.addEventListener("change", () => {
    const count = parseInt(guestCountSelect.value, 10);
    additionalGuestsGroup.hidden = count <= 1;
    if (count <= 1) {
      additionalGuestsInput.value = "";
    }
  });

  // Mutual exclusivity for "No restrictions" vs specific dietary chips
  dietaryCheckboxes.forEach((cb) => {
    cb.addEventListener("change", () => {
      if (cb.value === "None" && cb.checked) {
        dietaryCheckboxes.forEach((other) => {
          if (other.value !== "None") other.checked = false;
        });
      } else if (cb.value !== "None" && cb.checked) {
        const noneBox = dietaryCheckboxes.find((x) => x.value === "None");
        if (noneBox) noneBox.checked = false;
      }

      if (!dietaryCheckboxes.some((x) => x.checked)) {
        const noneBox = dietaryCheckboxes.find((x) => x.value === "None");
        if (noneBox) noneBox.checked = true;
      }

      dietaryOtherWrap.hidden = !dietaryOtherCheck.checked;
      if (!dietaryOtherCheck.checked) {
        dietaryOtherText.value = "";
      }
    });
  });

  // Clear inline validation errors on edit
  guestNameInput.addEventListener("input", () => {
    guestNameInput.classList.remove("is-invalid");
    setFieldError("nameError", "");
  });
  guestSideSelect.addEventListener("change", () => {
    guestSideSelect.classList.remove("is-invalid");
    setFieldError("sideError", "");
  });

  function setFieldError(id, msg) {
    const el = document.getElementById(id);
    if (el) el.textContent = msg;
  }

  function getSelectedAttendance() {
    const checked = form.querySelector('input[name="attending"]:checked');
    return checked ? checked.value : "";
  }

  function getDietarySummary() {
    const selected = dietaryCheckboxes
      .filter((cb) => cb.checked && cb.value !== "None")
      .map((cb) => {
        if (cb.value === "Other") {
          const custom = dietaryOtherText.value.trim();
          return custom ? `Other: ${custom}` : "Other";
        }
        return cb.value;
      });
    return selected.length ? selected.join(", ") : "None";
  }

  function validate() {
    let valid = true;

    if (!getSelectedAttendance()) {
      setFieldError("attendingError", "Please let us know whether you can make it.");
      valid = false;
    }

    if (!guestNameInput.value.trim()) {
      guestNameInput.classList.add("is-invalid");
      setFieldError("nameError", "Please enter your name.");
      valid = false;
    }

    if (!guestSideSelect.value) {
      guestSideSelect.classList.add("is-invalid");
      setFieldError("sideError", "Please select your guest group.");
      valid = false;
    }

    return valid;
  }

  function setLoading(loading) {
    submitBtn.disabled = loading;
    submitBtn.classList.toggle("is-loading", loading);
    submitBtn.querySelector(".btn-label").textContent = loading ? "Sending…" : "Confirm RSVP";
  }

  async function submitPayload(payload) {
    if (isPreviewMode) {
      await new Promise((r) => setTimeout(r, 420));
      try {
        const key = "alvin_louisa_rsvp_preview";
        const existing = JSON.parse(localStorage.getItem(key) || "[]");
        existing.push(payload);
        localStorage.setItem(key, JSON.stringify(existing));
      } catch (_) {}
      return { ok: true, mode: "preview" };
    }

    const res = await fetch(cfg.appsScriptUrl.trim(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error(`Server responded with status ${res.status}`);
    }

    const text = await res.text();
    try {
      const data = JSON.parse(text);
      if (data && data.ok === false) {
        throw new Error(data.error || "Unable to save RSVP.");
      }
      return data;
    } catch (parseErr) {
      if (parseErr instanceof SyntaxError) return { ok: true };
      throw parseErr;
    }
  }

  function showConfirmation(payload) {
    const attending = payload.attending === "yes";
    setText("confirmTitle", attending ? "We can’t wait to celebrate with you" : "Thank you for letting us know");
    setText(
      "confirmMessage",
      attending
        ? `Your RSVP has been recorded, ${payload.name}. We look forward to seeing you on ${cfg.dateDisplay || "21 November 2027"}.`
        : `We’ll miss having you there, ${payload.name}, and appreciate your warm wishes.`
    );

    const summaryEl = document.getElementById("confirmSummary");
    summaryEl.innerHTML = "";

    const rows = [
      ["Guest", payload.name],
      ["Group", payload.side === "Friends" ? "Friends" : `${payload.side}’s Family`],
      ["Response", attending ? "Joyfully Accepts" : "Regretfully Declines"]
    ];

    if (attending) {
      rows.push(["Guests", `${payload.guestCount}`]);
      if (payload.additionalGuests) {
        rows.push(["Accompanying", payload.additionalGuests]);
      }
      rows.push(["Dietary", payload.dietary]);
    }

    if (payload.remarks) {
      rows.push(["Remarks", payload.remarks]);
    }

    rows.forEach(([label, val]) => {
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = val;
      summaryEl.appendChild(dt);
      summaryEl.appendChild(dd);
    });

    calendarBtn.hidden = !attending;
    formSection.hidden = true;
    confirmSection.hidden = false;
    document.getElementById("rsvpCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submitError.hidden = true;

    if (!validate()) return;

    const attending = getSelectedAttendance();
    const payload = {
      name: guestNameInput.value.trim(),
      side: guestSideSelect.value,
      attending,
      guestCount: attending === "yes" ? parseInt(guestCountSelect.value, 10) : 0,
      additionalGuests: attending === "yes" ? additionalGuestsInput.value.trim() : "",
      dietary: attending === "yes" ? getDietarySummary() : "",
      remarks: remarksInput.value.trim(),
      submittedAt: new Date().toISOString()
    };

    setLoading(true);
    try {
      await submitPayload(payload);
      showConfirmation(payload);
    } catch (err) {
      submitError.textContent =
        "Something went wrong while saving your RSVP. Please try again in a moment.";
      submitError.hidden = false;
      console.error("RSVP submission error:", err);
    } finally {
      setLoading(false);
    }
  });

  // Download .ics calendar invite
  calendarBtn.addEventListener("click", () => {
    const cal = cfg.calendar || {};
    const dtStart = cal.startLocal || "20271121T120000";
    const dtEnd = cal.endLocal || "20271121T153000";
    const tz = cal.timeZone || "Asia/Singapore";
    const summary = `${cfg.coupleNames || "Alvin & Louisa"} — ${cfg.eventTitle || "Wedding Luncheon"}`;
    const locationParts = [cfg.venueName, cfg.venueRoom, cfg.venueAddress].filter(Boolean);
    const location = locationParts.join(", ") || "Four Seasons Hotel Singapore";
    const description = cal.description || "Celebrating the wedding luncheon of Alvin & Louisa.";

    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Alvin & Louisa Wedding//RSVP//EN",
      "BEGIN:VEVENT",
      `DTSTART;TZID=${tz}:${dtStart}`,
      `DTEND;TZID=${tz}:${dtEnd}`,
      `SUMMARY:${summary}`,
      `LOCATION:${location}`,
      `DESCRIPTION:${description}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "alvin-and-louisa-wedding.ics";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  });

  // Reset form for another family member
  resetBtn.addEventListener("click", () => {
    form.reset();
    attendingDetails.hidden = true;
    additionalGuestsGroup.hidden = true;
    dietaryOtherWrap.hidden = true;
    submitError.hidden = true;
    confirmSection.hidden = true;
    formSection.hidden = false;
    document.getElementById("rsvpCard").scrollIntoView({ behavior: "smooth", block: "start" });
  });
})();
