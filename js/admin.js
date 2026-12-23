/* ==========================================================================
   DronaMate Phase 3 — Master-Detail Survey Admin Inbox (Read-Only)
   Reuses global supabaseClient from js/config.js.
   SECURITY: SELECT queries only; renders every user field via textContent.
   ========================================================================== */

(function () {
  "use strict";

  var VIEWED_STORAGE_KEY = "dronamate_viewed_surveys";
  var KNOWN_ANSWER_KEYS = [
    "city_or_club",
    "video_recording_habit",
    "current_tracking",
    "desired_ai_outputs",
    "squad_size",
    "academy_bottleneck",
    "preferred_upload_flow",
    "pricing_comfort",
    "open_feedback"
  ];

  var workspaceEl = document.getElementById("admin-workspace");
  var countEl = document.getElementById("respondent-count");
  var listEl = document.getElementById("respondent-list");
  var detailContentEl = document.getElementById("admin-detail-content");
  var searchInput = document.getElementById("search-input");
  var roleFilter = document.getElementById("role-filter");
  var refreshBtn = document.getElementById("refresh-btn");
  var backToListBtn = document.getElementById("back-to-list-btn");

  var client = typeof window.supabaseClient !== "undefined" ? window.supabaseClient : null;
  var allRespondents = [];
  var detailCache = new Map();
  var selectedId = null;
  var lastSelectedBtnId = null;
  var viewedIds = loadViewedIds();

  /* ------------------------------------------------------------------------
     Safe DOM Helpers (Zero innerHTML for user data)
     ------------------------------------------------------------------------ */
  function clearNode(node) {
    while (node && node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function makeEl(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function safeArray(val) {
    return Array.isArray(val) ? val : [];
  }

  function formatTimestamp(iso) {
    if (!iso) return "Submission time unavailable";
    var date = new Date(iso);
    if (isNaN(date.getTime())) return String(iso);
    try {
      return new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
      }).format(date);
    } catch (e) {
      return date.toLocaleString();
    }
  }

  function humanizeKey(key) {
    return String(key || "")
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, function (c) {
        return c.toUpperCase();
      });
  }

  /* ------------------------------------------------------------------------
     Contact Validation (Safe mailto: / tel: links only)
     ------------------------------------------------------------------------ */
  function buildSafeContactNode(rawContact) {
    var contact = String(rawContact || "").trim();
    if (!contact) {
      return makeEl("span", "admin-contact-value admin-field-muted", "No contact provided");
    }

    var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (emailRegex.test(contact)) {
      var emailLink = makeEl("a", "admin-contact-value", contact);
      emailLink.href = "mailto:" + contact;
      return emailLink;
    }

    var phoneCharsRegex = /^[+\d\s().-]+$/;
    var digitsOnly = contact.replace(/\D/g, "");
    if (phoneCharsRegex.test(contact) && digitsOnly.length >= 7 && digitsOnly.length <= 15) {
      var telTarget = contact.replace(/[^\d+]/g, "");
      var telLink = makeEl("a", "admin-contact-value", contact);
      telLink.href = "tel:" + telTarget;
      return telLink;
    }

    return makeEl("span", "admin-contact-value", contact);
  }

  function copyText(text, btn) {
    function markCopied() {
      var labelNode = btn.querySelector("span");
      var prev = labelNode ? labelNode.textContent : "";
      btn.classList.add("is-copied");
      if (labelNode) labelNode.textContent = "Copied";
      window.setTimeout(function () {
        btn.classList.remove("is-copied");
        if (labelNode) labelNode.textContent = prev || "Copy Contact";
      }, 1800);
    }

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(markCopied).catch(function () {
        fallbackCopy(text, markCopied);
      });
    } else {
      fallbackCopy(text, markCopied);
    }
  }

  function fallbackCopy(text, onSuccess) {
    var temp = document.createElement("input");
    temp.value = text;
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    try {
      document.execCommand("copy");
      onSuccess();
    } catch (e) {
      console.error("Copy failed:", e);
    }
    document.body.removeChild(temp);
  }

  /* ------------------------------------------------------------------------
     Local Viewed State (localStorage only — never written to Supabase)
     ------------------------------------------------------------------------ */
  function loadViewedIds() {
    var set = new Set();
    try {
      var raw = window.localStorage.getItem(VIEWED_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          parsed.forEach(function (id) {
            if (id !== null && id !== undefined) set.add(String(id));
          });
        }
      }
    } catch (e) {
      // Storage unavailable or blocked; continue gracefully in memory
    }
    return set;
  }

  function markViewed(id) {
    var key = String(id);
    if (viewedIds.has(key)) return;
    viewedIds.add(key);
    try {
      window.localStorage.setItem(VIEWED_STORAGE_KEY, JSON.stringify(Array.from(viewedIds)));
    } catch (e) {
      // Ignore storage quota/privacy errors
    }
  }

  /* ------------------------------------------------------------------------
     UI State Helpers
     ------------------------------------------------------------------------ */
  function showEmptyDetail(message) {
    clearNode(detailContentEl);
    var box = makeEl("div", "admin-empty-state");
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.6");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var p1 = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p1.setAttribute("d", "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z");
    var p2 = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    p2.setAttribute("points", "14 2 14 8 20 8");
    var l1 = document.createElementNS("http://www.w3.org/2000/svg", "line");
    l1.setAttribute("x1", "16");
    l1.setAttribute("y1", "13");
    l1.setAttribute("x2", "8");
    l1.setAttribute("y2", "13");
    var l2 = document.createElementNS("http://www.w3.org/2000/svg", "line");
    l2.setAttribute("x1", "16");
    l2.setAttribute("y1", "17");
    l2.setAttribute("x2", "8");
    l2.setAttribute("y2", "17");
    svg.appendChild(p1);
    svg.appendChild(p2);
    svg.appendChild(l1);
    svg.appendChild(l2);
    box.appendChild(svg);
    box.appendChild(makeEl("p", "", message));
    detailContentEl.appendChild(box);
  }

  function showDetailBanner(message, isNotice, retryFn) {
    clearNode(detailContentEl);
    var banner = makeEl("div", isNotice ? "admin-banner admin-banner--notice" : "admin-banner");
    banner.setAttribute("role", "alert");
    banner.appendChild(makeEl("span", "", message));
    if (typeof retryFn === "function") {
      var retryBtn = makeEl("button", "admin-retry-btn", "Retry");
      retryBtn.type = "button";
      retryBtn.addEventListener("click", retryFn);
      banner.appendChild(retryBtn);
    }
    detailContentEl.appendChild(banner);
  }

  function setLoadingRefresh(loading) {
    if (!refreshBtn) return;
    refreshBtn.disabled = loading;
    refreshBtn.classList.toggle("is-loading", loading);
  }

  /* ------------------------------------------------------------------------
     Sidebar Filtering & Rendering (ONLY full_name + optional unread dot)
     ------------------------------------------------------------------------ */
  function getFilteredRespondents() {
    var query = (searchInput.value || "").trim().toLowerCase();
    var role = roleFilter.value || "";

    return allRespondents.filter(function (row) {
      if (role && row.role !== role) return false;
      if (query) {
        var name = String(row.full_name || "").toLowerCase();
        if (name.indexOf(query) === -1) return false;
      }
      return true;
    });
  }

  function renderSidebar() {
    var filtered = getFilteredRespondents();
    var isFiltered = Boolean((searchInput.value || "").trim() || roleFilter.value);

    countEl.textContent = isFiltered
      ? filtered.length + " / " + allRespondents.length
      : String(allRespondents.length);

    clearNode(listEl);

    if (!allRespondents.length) {
      listEl.appendChild(makeEl("p", "admin-sidebar-state", "No survey submissions yet."));
      return;
    }

    if (!filtered.length) {
      var emptyWrap = makeEl("div", "admin-sidebar-state");
      emptyWrap.appendChild(makeEl("p", "", "No matching names found."));
      var clearBtn = makeEl("button", "admin-clear-btn", "Clear Filters");
      clearBtn.type = "button";
      clearBtn.addEventListener("click", function () {
        searchInput.value = "";
        roleFilter.value = "";
        renderSidebar();
      });
      emptyWrap.appendChild(clearBtn);
      listEl.appendChild(emptyWrap);
      return;
    }

    filtered.forEach(function (row) {
      var rowId = String(row.id);
      var btn = makeEl("button", "admin-respondent-btn");
      btn.type = "button";
      btn.setAttribute("role", "listitem");
      btn.setAttribute("data-respondent-id", rowId);

      var isSelected = selectedId !== null && String(selectedId) === rowId;
      if (isSelected) {
        btn.classList.add("is-active");
        btn.setAttribute("aria-current", "true");
      }

      var nameText = row.full_name && String(row.full_name).trim()
        ? String(row.full_name).trim()
        : "Unnamed Respondent";
      btn.appendChild(makeEl("span", "admin-respondent-name", nameText));

      if (!viewedIds.has(rowId)) {
        var dot = makeEl("span", "unread-dot");
        dot.setAttribute("aria-label", "Unread");
        btn.appendChild(dot);
      }

      btn.addEventListener("click", function () {
        selectRespondent(row.id);
      });

      listEl.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------------
     Detail Pane Rendering (100% safe textContent / createElement)
     ------------------------------------------------------------------------ */
  function appendField(grid, label, value, fallbackText, fullWidth) {
    var wrap = makeEl("div", fullWidth ? "admin-field admin-field--full" : "admin-field");
    wrap.appendChild(makeEl("div", "admin-field-label", label));
    var text = value !== null && value !== undefined ? String(value).trim() : "";
    if (text) {
      wrap.appendChild(makeEl("div", "admin-field-value", text));
    } else {
      wrap.appendChild(makeEl("div", "admin-field-value admin-field-muted", fallbackText || "Not specified"));
    }
    grid.appendChild(wrap);
  }

  function appendPillsField(grid, label, items, emptyText) {
    var wrap = makeEl("div", "admin-field admin-field--full");
    wrap.appendChild(makeEl("div", "admin-field-label", label));
    var arr = safeArray(items).filter(function (v) {
      return v !== null && v !== undefined && String(v).trim() !== "";
    });
    if (!arr.length) {
      wrap.appendChild(makeEl("div", "admin-field-value admin-field-muted", emptyText || "None selected"));
    } else {
      var pillWrap = makeEl("div", "admin-pills");
      arr.forEach(function (item) {
        pillWrap.appendChild(makeEl("span", "admin-pill", String(item)));
      });
      wrap.appendChild(pillWrap);
    }
    grid.appendChild(wrap);
  }

  function makeSection(title) {
    var section = makeEl("section", "admin-section");
    section.appendChild(makeEl("h3", "admin-section-title", title));
    return section;
  }

  function renderDetail(record) {
    clearNode(detailContentEl);
    var ans = record.answers && typeof record.answers === "object" && !Array.isArray(record.answers)
      ? record.answers
      : {};

    var card = makeEl("article", "admin-detail-card");

    // Header Block
    var header = makeEl("div", "admin-detail-header");
    var headerTop = makeEl("div", "admin-detail-header-top");
    headerTop.appendChild(
      makeEl(
        "h2",
        "admin-detail-name",
        record.full_name && String(record.full_name).trim()
          ? String(record.full_name).trim()
          : "Unnamed Respondent"
      )
    );

    var betaYes = Boolean(record.beta_opt_in);
    var betaPill = makeEl(
      "span",
      betaYes ? "admin-beta-pill admin-beta-pill--yes" : "admin-beta-pill admin-beta-pill--no",
      betaYes ? "Beta Opt-In: Yes" : "Beta Opt-In: No"
    );
    headerTop.appendChild(betaPill);
    header.appendChild(headerTop);

    header.appendChild(makeEl("p", "admin-detail-meta", "Submitted " + formatTimestamp(record.created_at)));

    // Contact bar + Copy Contact button
    var contactBar = makeEl("div", "admin-contact-bar");
    contactBar.appendChild(buildSafeContactNode(record.contact));
    var contactStr = String(record.contact || "").trim();
    if (contactStr) {
      var copyBtn = makeEl("button", "admin-copy-btn");
      copyBtn.type = "button";
      var copySvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      copySvg.setAttribute("viewBox", "0 0 24 24");
      copySvg.setAttribute("fill", "none");
      copySvg.setAttribute("stroke", "currentColor");
      copySvg.setAttribute("stroke-width", "2.1");
      copySvg.setAttribute("stroke-linecap", "round");
      copySvg.setAttribute("stroke-linejoin", "round");
      copySvg.setAttribute("aria-hidden", "true");
      var rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", "9");
      rect.setAttribute("y", "9");
      rect.setAttribute("width", "13");
      rect.setAttribute("height", "13");
      rect.setAttribute("rx", "2");
      rect.setAttribute("ry", "2");
      var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1");
      copySvg.appendChild(rect);
      copySvg.appendChild(path);
      copyBtn.appendChild(copySvg);
      copyBtn.appendChild(makeEl("span", "", "Copy Contact"));
      copyBtn.addEventListener("click", function () {
        copyText(contactStr, copyBtn);
      });
      contactBar.appendChild(copyBtn);
    }
    header.appendChild(contactBar);
    card.appendChild(header);

    // Body Sections
    var body = makeEl("div", "admin-detail-body");

    // Section 1 — Profile
    var s1 = makeSection("1. Profile");
    var g1 = makeEl("div", "admin-field-grid");
    appendField(g1, "Role", record.role, "Not specified");
    appendField(g1, "Level", record.level, "Not specified");
    appendField(g1, "City / Club / Academy", ans.city_or_club, "Not specified");
    s1.appendChild(g1);
    body.appendChild(s1);

    // Section 2 — Current Video & Stats Habits
    var s2 = makeSection("2. Current Video & Stats Habits");
    var g2 = makeEl("div", "admin-field-grid");
    appendField(g2, "Video Recording Habit", ans.video_recording_habit, "Not specified", true);
    appendPillsField(g2, "Current Tracking", ans.current_tracking, "None selected");
    s2.appendChild(g2);
    body.appendChild(s2);

    // Section 3 — Role-Specific Responses
    var hasCoachKeys =
      record.role === "Coach / Academy" ||
      Object.prototype.hasOwnProperty.call(ans, "squad_size") ||
      Object.prototype.hasOwnProperty.call(ans, "academy_bottleneck");

    var s3 = makeSection("3. Role-Specific Responses");
    var g3 = makeEl("div", "admin-field-grid");
    if (hasCoachKeys) {
      appendField(g3, "Squad Size", ans.squad_size, "Not specified", true);
      appendPillsField(g3, "Academy Bottlenecks", ans.academy_bottleneck, "None selected");
    } else {
      appendPillsField(g3, "Desired AI Outputs", ans.desired_ai_outputs, "None selected");
    }
    s3.appendChild(g3);
    body.appendChild(s3);

    // Section 4 — AI Priorities & Pricing
    var s4 = makeSection("4. AI Priorities & Pricing");
    var g4 = makeEl("div", "admin-field-grid");
    appendField(g4, "Preferred Upload Flow", ans.preferred_upload_flow, "Not specified");
    appendField(g4, "Pricing Comfort", ans.pricing_comfort, "Not specified");
    s4.appendChild(g4);
    body.appendChild(s4);

    // Section 5 — Open Feedback
    var s5 = makeSection("5. Open Feedback");
    var feedback = ans.open_feedback !== null && ans.open_feedback !== undefined
      ? String(ans.open_feedback).trim()
      : "";
    if (feedback) {
      s5.appendChild(makeEl("div", "admin-feedback-box", feedback));
    } else {
      s5.appendChild(
        makeEl("div", "admin-feedback-box admin-feedback-box--empty", "No open feedback provided.")
      );
    }
    body.appendChild(s5);

    // Extra Keys Fallback (never hide unexpected future survey keys)
    var extraKeys = Object.keys(ans).filter(function (k) {
      return KNOWN_ANSWER_KEYS.indexOf(k) === -1;
    });
    if (extraKeys.length) {
      var sExtra = makeSection("Additional Responses");
      var gExtra = makeEl("div", "admin-field-grid");
      extraKeys.forEach(function (key) {
        var val = ans[key];
        if (Array.isArray(val)) {
          appendPillsField(gExtra, humanizeKey(key), val, "None selected");
        } else if (val && typeof val === "object") {
          appendField(gExtra, humanizeKey(key), JSON.stringify(val), "Not specified", true);
        } else {
          appendField(gExtra, humanizeKey(key), val, "Not specified");
        }
      });
      sExtra.appendChild(gExtra);
      body.appendChild(sExtra);
    }

    card.appendChild(body);
    detailContentEl.appendChild(card);
  }

  /* ------------------------------------------------------------------------
     Two-Step Lean Fetching (SELECT only — zero INSERT/UPDATE/DELETE)
     ------------------------------------------------------------------------ */
  async function loadRespondents() {
    if (!client) return;

    setLoadingRefresh(true);
    clearNode(listEl);
    listEl.appendChild(makeEl("p", "admin-sidebar-state", "Loading respondents..."));

    try {
      var result = await client
        .from("survey_submissions")
        .select("id, full_name, role, created_at")
        .order("created_at", { ascending: false });

      if (result.error) {
        throw result.error;
      }

      allRespondents = Array.isArray(result.data) ? result.data : [];
      renderSidebar();

      if (selectedId !== null) {
        var stillExists = allRespondents.some(function (row) {
          return String(row.id) === String(selectedId);
        });
        if (stillExists) {
          await selectRespondent(selectedId, true);
        } else {
          selectedId = null;
          showEmptyDetail("Select a respondent from the sidebar to view their survey responses.");
          workspaceEl.classList.remove("detail-open");
        }
      }
    } catch (err) {
      console.error("Failed to load respondents:", err);
      allRespondents = [];
      countEl.textContent = "0";
      clearNode(listEl);
      listEl.appendChild(makeEl("p", "admin-sidebar-state", "Unable to load respondents."));
      showDetailBanner(
        "Could not load survey submissions (" +
          ((err && err.code) ? "Error " + err.code : "network/policy error") +
          "). Please check your Supabase connection and SELECT policy, then retry.",
        false,
        function () {
          loadRespondents();
        }
      );
    } finally {
      setLoadingRefresh(false);
    }
  }

  async function selectRespondent(id, forceFetch) {
    if (!client) return;

    selectedId = id;
    lastSelectedBtnId = String(id);
    markViewed(id);
    renderSidebar();
    workspaceEl.classList.add("detail-open");

    var cacheKey = String(id);
    if (!forceFetch && detailCache.has(cacheKey)) {
      renderDetail(detailCache.get(cacheKey));
      return;
    }

    showEmptyDetail("Loading responses...");

    try {
      var result = await client
        .from("survey_submissions")
        .select("id, full_name, contact, role, level, beta_opt_in, answers, created_at")
        .eq("id", id)
        .single();

      // Guard against stale race conditions if user clicked another row
      if (String(selectedId) !== cacheKey) return;

      if (result.error) {
        throw result.error;
      }

      if (!result.data) {
        showDetailBanner("This submission could not be found.", false);
        return;
      }

      detailCache.set(cacheKey, result.data);
      renderDetail(result.data);
    } catch (err) {
      if (String(selectedId) !== cacheKey) return;
      console.error("Failed to load submission detail:", err);
      showDetailBanner(
        "Could not load this response (" +
          ((err && err.code) ? "Error " + err.code : "network/policy error") +
          "). Please try again.",
        false,
        function () {
          selectRespondent(id, true);
        }
      );
    }
  }

  /* ------------------------------------------------------------------------
     Wire Events & Initialize
     ------------------------------------------------------------------------ */
  if (searchInput) {
    searchInput.addEventListener("input", renderSidebar);
  }
  if (roleFilter) {
    roleFilter.addEventListener("change", renderSidebar);
  }
  if (refreshBtn) {
    refreshBtn.addEventListener("click", function () {
      detailCache.clear();
      loadRespondents();
    });
  }
  if (backToListBtn) {
    backToListBtn.addEventListener("click", function () {
      workspaceEl.classList.remove("detail-open");
      if (lastSelectedBtnId) {
        var btns = listEl.querySelectorAll(".admin-respondent-btn");
        for (var i = 0; i < btns.length; i++) {
          if (btns[i].getAttribute("data-respondent-id") === lastSelectedBtnId) {
            btns[i].focus();
            break;
          }
        }
      }
    });
  }

  if (!client) {
    countEl.textContent = "0";
    clearNode(listEl);
    listEl.appendChild(makeEl("p", "admin-sidebar-state", "Supabase not configured."));
    showDetailBanner(
      "Supabase client is not configured. Check your Project URL and Publishable key in js/config.js.",
      true
    );
    return;
  }

  loadRespondents();
})();
