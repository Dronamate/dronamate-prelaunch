/* ==========================================================================
   DronaMate Pre-Launch — Shared Interactivity
   Handles: active nav state, mobile drawer, legal modals, FAQ accordion,
   contact hydration from SITE_CONFIG, and Preview callout pin highlights.
   ========================================================================== */

(function () {
  "use strict";

  var lastFocusedBeforeDrawer = null;
  var lastFocusedBeforeModal = null;

  /* ------------------------------------------------------------------------
     1. Active Navigation Reinforcement
     ------------------------------------------------------------------------ */
  function initActiveNav() {
    var path = window.location.pathname.split("/").pop() || "index.html";
    if (path === "") path = "index.html";
    var links = document.querySelectorAll(".nav-link, .drawer-link");
    links.forEach(function (link) {
      var href = link.getAttribute("href");
      if (href === path) {
        link.setAttribute("aria-current", "page");
      }
    });
  }

  /* ------------------------------------------------------------------------
     2. Mobile Navigation Drawer
     ------------------------------------------------------------------------ */
  function initMobileDrawer() {
    var toggleBtn = document.getElementById("nav-toggle");
    var drawer = document.getElementById("mobile-drawer");
    var backdrop = document.getElementById("drawer-backdrop");
    var closeBtn = document.getElementById("drawer-close");

    if (!toggleBtn || !drawer || !backdrop) return;

    function openDrawer() {
      lastFocusedBeforeDrawer = document.activeElement;
      drawer.classList.add("is-open");
      backdrop.classList.add("is-open");
      drawer.setAttribute("aria-hidden", "false");
      toggleBtn.setAttribute("aria-expanded", "true");
      document.body.classList.add("nav-open");
      if (closeBtn) closeBtn.focus();
    }

    function closeDrawer() {
      if (!drawer.classList.contains("is-open")) return;
      drawer.classList.remove("is-open");
      backdrop.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      toggleBtn.setAttribute("aria-expanded", "false");
      document.body.classList.remove("nav-open");
      if (lastFocusedBeforeDrawer && typeof lastFocusedBeforeDrawer.focus === "function") {
        lastFocusedBeforeDrawer.focus();
      }
    }

    toggleBtn.addEventListener("click", function () {
      if (drawer.classList.contains("is-open")) {
        closeDrawer();
      } else {
        openDrawer();
      }
    });

    if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
    backdrop.addEventListener("click", closeDrawer);

    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", closeDrawer);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && drawer.classList.contains("is-open")) {
        closeDrawer();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 900 && drawer.classList.contains("is-open")) {
        closeDrawer();
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. Accessible Legal Modal Dialogs (Privacy Policy & Terms of Service)
     ------------------------------------------------------------------------ */
  function initLegalModals() {
    var triggers = document.querySelectorAll("[data-open-modal]");
    var modals = document.querySelectorAll("dialog.legal-modal");

    if (!modals.length) return;

    function openModal(modalId) {
      var modal = document.getElementById("modal-" + modalId);
      if (!modal) return;
      lastFocusedBeforeModal = document.activeElement;
      if (typeof modal.showModal === "function") {
        modal.showModal();
      } else {
        modal.setAttribute("open", "");
      }
      var closeTarget = modal.querySelector("[data-close-modal]");
      if (closeTarget) closeTarget.focus();
    }

    function closeModal(modal) {
      if (!modal) return;
      if (typeof modal.close === "function" && modal.open) {
        modal.close();
      } else {
        modal.removeAttribute("open");
      }
      if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
        lastFocusedBeforeModal.focus();
      }
    }

    triggers.forEach(function (btn) {
      btn.addEventListener("click", function (event) {
        event.preventDefault();
        openModal(btn.getAttribute("data-open-modal"));
      });
    });

    modals.forEach(function (modal) {
      modal.querySelectorAll("[data-close-modal]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          closeModal(modal);
        });
      });

      // Backdrop click close
      modal.addEventListener("click", function (event) {
        if (event.target === modal) {
          closeModal(modal);
        }
      });

      // Restore focus on native ESC cancel
      modal.addEventListener("close", function () {
        if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
          lastFocusedBeforeModal.focus();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     4. FAQ Accordion (contact.html)
     ------------------------------------------------------------------------ */
  function initFaqAccordion() {
    var triggers = document.querySelectorAll(".faq-trigger");
    if (!triggers.length) return;

    triggers.forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        var expanded = trigger.getAttribute("aria-expanded") === "true";
        var panelId = trigger.getAttribute("aria-controls");
        var panel = panelId ? document.getElementById(panelId) : null;

        trigger.setAttribute("aria-expanded", String(!expanded));
        if (panel) {
          panel.hidden = expanded;
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Dynamic Contact Card Hydration from SITE_CONFIG (contact.html)
     ------------------------------------------------------------------------ */
  function initContactCard() {
    var card = document.getElementById("contact-info-card");
    if (!card || !window.SITE_CONFIG) return;

    var cfg = window.SITE_CONFIG;
    var hasAnyPrimary = false;

    var emailRow = document.getElementById("contact-email-row");
    var emailLink = document.getElementById("contact-email-link");
    var email = (cfg.supportEmail || "").trim();
    if (email && emailRow && emailLink) {
      emailLink.href = "mailto:" + email;
      emailLink.textContent = email;
      emailRow.hidden = false;
      hasAnyPrimary = true;
    }

    var phoneRow = document.getElementById("contact-phone-row");
    var phoneLink = document.getElementById("contact-phone-link");
    var phone = (cfg.supportPhone || "").trim();
    if (phone && phoneRow && phoneLink) {
      var digits = phone.replace(/[^\d+]/g, "");
      var waDigits = phone.replace(/\D/g, "");
      phoneLink.href = waDigits.length >= 8 ? "https://wa.me/" + waDigits : "tel:" + digits;
      if (waDigits.length >= 8) {
        phoneLink.target = "_blank";
        phoneLink.rel = "noopener noreferrer";
      }
      phoneLink.textContent = phone;
      phoneRow.hidden = false;
      hasAnyPrimary = true;
    }

    var hoursRow = document.getElementById("contact-hours-row");
    var hoursText = document.getElementById("contact-hours-text");
    var hours = (cfg.supportHours || "").trim();
    if (hours && hoursRow && hoursText) {
      hoursText.textContent = hours;
      hoursRow.hidden = false;
      hasAnyPrimary = true;
    }

    var emptyNote = document.getElementById("contact-empty-note");
    if (emptyNote) {
      emptyNote.hidden = hasAnyPrimary;
    }

    var socialRow = document.getElementById("contact-social-row");
    var social = cfg.socialLinks || {};
    var hasAnySocial = false;
    ["instagram", "linkedin", "youtube", "x"].forEach(function (network) {
      var btn = document.getElementById("social-" + network);
      var url = (social[network] || "").trim();
      if (btn && url && /^https?:\/\//i.test(url)) {
        btn.href = url;
        btn.hidden = false;
        hasAnySocial = true;
      }
    });
    if (socialRow) {
      socialRow.hidden = !hasAnySocial;
    }
  }

  /* ------------------------------------------------------------------------
     6. Preview Annotated Callout Pins <-> Legend Sync (preview.html)
     ------------------------------------------------------------------------ */
  function initPreviewPins() {
    var pins = document.querySelectorAll("[data-pin]");
    var items = document.querySelectorAll("[data-legend]");
    if (!pins.length || !items.length) return;

    function activate(id) {
      pins.forEach(function (pin) {
        var match = pin.getAttribute("data-pin") === id;
        pin.classList.toggle("is-active", match);
        pin.setAttribute("aria-pressed", String(match));
      });
      items.forEach(function (item) {
        var match = item.getAttribute("data-legend") === id;
        item.classList.toggle("is-active", match);
        item.setAttribute("aria-pressed", String(match));
      });
    }

    pins.forEach(function (pin) {
      var id = pin.getAttribute("data-pin");
      pin.addEventListener("click", function () {
        activate(id);
        var matchingLegend = document.querySelector('[data-legend="' + id + '"]');
        if (matchingLegend && window.innerWidth <= 900) {
          matchingLegend.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
      pin.addEventListener("focus", function () {
        activate(id);
      });
    });

    items.forEach(function (item) {
      var id = item.getAttribute("data-legend");
      item.addEventListener("click", function () {
        activate(id);
      });
      item.addEventListener("focus", function () {
        activate(id);
      });
    });

    // Default highlight on item 1 for immediate clarity
    activate("1");
  }

  /* ------------------------------------------------------------------------
     7. Shared Toast Helper
     ------------------------------------------------------------------------ */
  var toastTimer = null;
  window.showToast = function (message) {
    var toast = document.getElementById("site-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "site-toast";
      toast.className = "toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 2800);
  };

  /* ------------------------------------------------------------------------
     Initialize on DOM Ready
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    initActiveNav();
    initMobileDrawer();
    initLegalModals();
    initFaqAccordion();
    initContactCard();
    initPreviewPins();
  });
})();
