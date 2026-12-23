/* ==========================================================================
   DronaMate Pre-Launch — 3-Step Conditional Survey State Machine
   Vanilla ES6+ | Wired to Supabase public.survey_submissions
   ========================================================================== */

(function () {
  "use strict";

  var form = document.getElementById("dronamate-survey-form");
  if (!form) return;

  var steps = Array.from(form.querySelectorAll(".survey-step"));
  var progressItems = Array.from(document.querySelectorAll(".progress-item"));
  var progressFill = document.getElementById("progress-fill");
  var stepLabel = document.getElementById("progress-step-label");
  var progressWrap = document.getElementById("survey-progress");

  var playerBranch = document.getElementById("branch-player");
  var coachBranch = document.getElementById("branch-coach");

  var btnPrev = document.getElementById("btn-prev");
  var btnNext = document.getElementById("btn-next");
  var btnSubmit = document.getElementById("btn-submit");
  var defaultSubmitLabel = btnSubmit ? btnSubmit.textContent : "Submit Survey";

  var thankYouCard = document.getElementById("survey-thank-you");
  var btnCopyLink = document.getElementById("btn-copy-link");
  var btnReset = document.getElementById("btn-reset-survey");
  var copyFeedback = document.getElementById("copy-link-feedback");

  var feedbackInput = document.getElementById("open_feedback");
  var feedbackCount = document.getElementById("feedback-char-count");

  var currentStep = 1;
  var totalSteps = steps.length;

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function getCheckedValue(name) {
    var el = form.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value.trim() : "";
  }

  function getCheckedValues(name) {
    var values = Array.from(
      form.querySelectorAll('input[name="' + name + '"]:checked')
    ).map(function (el) {
      return el.value.trim();
    });
    return Array.isArray(values) ? values : [];
  }

  function isCoachRole(role) {
    return role === "Coach / Academy";
  }

  function setError(errorId, message, invalidEl) {
    var errEl = document.getElementById(errorId);
    if (errEl) {
      errEl.textContent = message || "";
    }
    if (invalidEl) {
      invalidEl.classList.toggle("is-invalid", Boolean(message));
      invalidEl.setAttribute("aria-invalid", message ? "true" : "false");
    }
  }

  function clearStepErrors(stepNum) {
    var stepEl = steps[stepNum - 1];
    if (!stepEl) return;
    stepEl.querySelectorAll(".field-error").forEach(function (el) {
      el.textContent = "";
    });
    stepEl.querySelectorAll(".is-invalid").forEach(function (el) {
      el.classList.remove("is-invalid");
      el.setAttribute("aria-invalid", "false");
    });
  }

  function isValidEmailOrPhone(value) {
    var trimmed = value.trim();
    if (!trimmed) return false;

    // Standard email format
    var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (emailPattern.test(trimmed)) return true;

    // Phone / WhatsApp: allow +, spaces, hyphens; require 8–15 digits
    var allowedChars = /^[+\d\s-]+$/;
    var digitsOnly = trimmed.replace(/\D/g, "");
    return allowedChars.test(trimmed) && digitsOnly.length >= 8 && digitsOnly.length <= 15;
  }

  /* ------------------------------------------------------------------------
     Conditional Branching (Step 2)
     ------------------------------------------------------------------------ */
  function syncRoleBranch(clearStale) {
    var role = getCheckedValue("role");
    var coach = isCoachRole(role);

    if (playerBranch) playerBranch.hidden = coach;
    if (coachBranch) coachBranch.hidden = !coach;

    if (clearStale) {
      if (coach) {
        form.querySelectorAll('input[name="desired_ai_outputs"]').forEach(function (el) {
          el.checked = false;
        });
      } else {
        form.querySelectorAll('input[name="squad_size"], input[name="academy_bottleneck"]').forEach(function (el) {
          el.checked = false;
        });
      }
    }
  }

  form.querySelectorAll('input[name="role"]').forEach(function (radio) {
    radio.addEventListener("change", function () {
      syncRoleBranch(true);
      setError("err-role", "");
    });
  });

  /* Clear inline errors dynamically on user interaction */
  form.querySelectorAll("input, textarea, select").forEach(function (control) {
    control.addEventListener("input", function () {
      var errId = "err-" + control.name;
      if (document.getElementById(errId)) {
        setError(errId, "", control);
      }
    });
    control.addEventListener("change", function () {
      var errId = "err-" + control.name;
      if (document.getElementById(errId)) {
        setError(errId, "", control);
      }
    });
  });

  if (feedbackInput && feedbackCount) {
    feedbackInput.addEventListener("input", function () {
      feedbackCount.textContent = feedbackInput.value.length + " / 1000";
    });
  }

  /* ------------------------------------------------------------------------
     Step Navigation & Progress Bar
     ------------------------------------------------------------------------ */
  function renderStep(stepNum, shouldFocus) {
    currentStep = stepNum;
    syncRoleBranch(false);

    steps.forEach(function (step, idx) {
      step.hidden = idx + 1 !== stepNum;
    });

    progressItems.forEach(function (item, idx) {
      var n = idx + 1;
      item.classList.toggle("is-active", n === stepNum);
      item.classList.toggle("is-done", n < stepNum);
      if (n === stepNum) {
        item.setAttribute("aria-current", "step");
      } else {
        item.removeAttribute("aria-current");
      }
    });

    if (progressFill) {
      progressFill.style.width = ((stepNum / totalSteps) * 100).toFixed(2) + "%";
    }
    if (stepLabel) {
      stepLabel.textContent = "Step " + stepNum + " of " + totalSteps;
    }

    if (btnPrev) btnPrev.hidden = stepNum === 1;
    if (btnNext) btnNext.hidden = stepNum === totalSteps;
    if (btnSubmit) btnSubmit.hidden = stepNum !== totalSteps;

    if (shouldFocus) {
      var heading = steps[stepNum - 1].querySelector(".step-heading");
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus();
      }
    }
  }

  /* ------------------------------------------------------------------------
     Validation Per Step
     ------------------------------------------------------------------------ */
  function validateStep(stepNum) {
    clearStepErrors(stepNum);
    var firstInvalid = null;

    if (stepNum === 1) {
      var nameInput = document.getElementById("full_name");
      var contactInput = document.getElementById("contact");
      var roleVal = getCheckedValue("role");

      if (!nameInput.value.trim() || nameInput.value.trim().length < 2) {
        setError("err-full_name", "Please enter your full name (at least 2 characters).", nameInput);
        firstInvalid = firstInvalid || nameInput;
      }

      if (!contactInput.value.trim()) {
        setError("err-contact", "Please enter your email address or WhatsApp number.", contactInput);
        firstInvalid = firstInvalid || contactInput;
      } else if (!isValidEmailOrPhone(contactInput.value)) {
        setError("err-contact", "Enter a valid email address or an 8–15 digit phone/WhatsApp number.", contactInput);
        firstInvalid = firstInvalid || contactInput;
      }

      if (!roleVal) {
        setError("err-role", "Please select your primary role to continue.");
        firstInvalid = firstInvalid || form.querySelector('input[name="role"]');
      }
    }

    if (stepNum === 2) {
      var habit = getCheckedValue("video_recording_habit");
      if (!habit) {
        setError("err-video_recording_habit", "Please select how you currently record your sessions.");
        firstInvalid = firstInvalid || form.querySelector('input[name="video_recording_habit"]');
      }
    }

    if (stepNum === 3) {
      var uploadFlow = getCheckedValue("preferred_upload_flow");
      var consent = document.getElementById("privacy_consent");

      if (!uploadFlow) {
        setError("err-preferred_upload_flow", "Please choose your preferred video upload flow.");
        firstInvalid = firstInvalid || form.querySelector('input[name="preferred_upload_flow"]');
      }

      if (!consent || !consent.checked) {
        setError("err-privacy_consent", "Please confirm agreement with the Privacy Policy to submit.");
        firstInvalid = firstInvalid || consent;
      }
    }

    if (firstInvalid && typeof firstInvalid.focus === "function") {
      firstInvalid.focus();
      return false;
    }

    return true;
  }

  /* ------------------------------------------------------------------------
     Build Exact Supabase Payload (public.survey_submissions)
     Omits id and created_at so Postgres generates both automatically.
     ------------------------------------------------------------------------ */
  function buildPayload() {
    var role = getCheckedValue("role");
    var coach = isCoachRole(role);

    var answers = {
      city_or_club: (document.getElementById("city_or_club").value || "").trim(),
      video_recording_habit: getCheckedValue("video_recording_habit"),
      current_tracking: getCheckedValues("current_tracking"),
      preferred_upload_flow: getCheckedValue("preferred_upload_flow"),
      pricing_comfort: getCheckedValue("pricing_comfort"),
      open_feedback: (document.getElementById("open_feedback").value || "").trim()
    };

    if (coach) {
      answers.squad_size = getCheckedValue("squad_size");
      answers.academy_bottleneck = getCheckedValues("academy_bottleneck");
    } else {
      answers.desired_ai_outputs = getCheckedValues("desired_ai_outputs");
    }

    return {
      full_name: (document.getElementById("full_name").value || "").trim(),
      contact: (document.getElementById("contact").value || "").trim(),
      role: role,
      level: (document.getElementById("level").value || "").trim(),
      beta_opt_in: Boolean(document.getElementById("beta_opt_in").checked),
      answers: answers
    };
  }

  /* ------------------------------------------------------------------------
     Live Supabase Insert (no .select() chained — minimal anon round-trip)
     ------------------------------------------------------------------------ */
  async function submitSurveyPayload(payload) {
    if (!window.supabaseClient) {
      throw new Error(
        "Supabase is not configured. Add your Project URL and Publishable key in js/config.js."
      );
    }

    var response = await window.supabaseClient
      .from("survey_submissions")
      .insert([payload]);

    if (response && response.error) {
      throw response.error;
    }
  }

  /* ------------------------------------------------------------------------
     Event Listeners
     ------------------------------------------------------------------------ */
  if (btnPrev) {
    btnPrev.addEventListener("click", function () {
      if (currentStep > 1) {
        renderStep(currentStep - 1, true);
      }
    });
  }

  if (btnNext) {
    btnNext.addEventListener("click", function () {
      if (validateStep(currentStep) && currentStep < totalSteps) {
        renderStep(currentStep + 1, true);
      }
    });
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault();

    // 1. Spam honeypot check — silently abort before loading state or network call
    var honeypot = document.getElementById("website_url");
    if (honeypot && honeypot.value.trim() !== "") {
      return;
    }

    // 2. Double-submit lock
    if (btnSubmit.disabled) {
      return;
    }

    setError("err-submit", "");

    if (!validateStep(1)) {
      renderStep(1, false);
      validateStep(1);
      return;
    }
    if (!validateStep(2)) {
      renderStep(2, false);
      validateStep(2);
      return;
    }
    if (!validateStep(3)) {
      return;
    }

    // 3. Clear any stale hidden branch selections before building payload
    syncRoleBranch(true);
    var payload = buildPayload();

    btnSubmit.disabled = true;
    btnSubmit.textContent = "Submitting...";

    try {
      await submitSurveyPayload(payload);
      form.hidden = true;
      if (progressWrap) progressWrap.hidden = true;
      if (thankYouCard) {
        thankYouCard.hidden = false;
        var tyHeading = thankYouCard.querySelector("h2");
        if (tyHeading) {
          tyHeading.setAttribute("tabindex", "-1");
          tyHeading.focus();
        }
      }
    } catch (err) {
      console.error("Survey submission failed:", err);
      var friendlyMsg =
        err && err.message && err.message.indexOf("Supabase is not configured") === 0
          ? "Survey submissions are temporarily unavailable. Please try again later."
          : "Could not submit your response right now. Your answers are still saved here — please try again in a moment.";
      setError("err-submit", friendlyMsg);
    } finally {
      btnSubmit.disabled = false;
      btnSubmit.textContent = defaultSubmitLabel;
    }
  });

  if (btnCopyLink) {
    btnCopyLink.addEventListener("click", function () {
      var url = window.location.href.split("#")[0];
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(url).then(function () {
          if (copyFeedback) copyFeedback.textContent = "Survey link copied to clipboard.";
          if (typeof window.showToast === "function") window.showToast("Survey link copied!");
        }).catch(function () {
          fallbackCopy(url);
        });
      } else {
        fallbackCopy(url);
      }
    });
  }

  function fallbackCopy(text) {
    var temp = document.createElement("input");
    temp.value = text;
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand("copy");
      if (copyFeedback) copyFeedback.textContent = "Survey link copied to clipboard.";
      if (typeof window.showToast === "function") window.showToast("Survey link copied!");
    } catch (e) {
      if (copyFeedback) copyFeedback.textContent = "Copy manually: " + text;
    }
    document.body.removeChild(temp);
  }

  if (btnReset) {
    btnReset.addEventListener("click", function () {
      form.reset();
      clearStepErrors(1);
      clearStepErrors(2);
      clearStepErrors(3);
      if (feedbackCount) feedbackCount.textContent = "0 / 1000";
      if (copyFeedback) copyFeedback.textContent = "";
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.textContent = defaultSubmitLabel;
      }
      if (thankYouCard) thankYouCard.hidden = true;
      form.hidden = false;
      if (progressWrap) progressWrap.hidden = false;
      syncRoleBranch(true);
      renderStep(1, true);
    });
  }

  // Initial state
  renderStep(1, false);
})();
