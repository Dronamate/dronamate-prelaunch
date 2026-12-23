/* ==========================================================================
   DronaMate Pre-Launch — Central Site Configuration & Supabase Client
   SECURITY: Only use your public publishable key in front-end code.
   Never place any private/secret key in this repository.
   ========================================================================== */

window.SITE_CONFIG = Object.freeze({
  brandName: "DronaMate",
  legalName: "Dronamate Private Limited",
  tagline: "Your training partner",

  // Verified public contact details (leave empty until confirmed by founder)
  supportEmail: "",
  supportPhone: "",
  supportHours: "",

  // Verified social profile URLs (leave empty until live)
  socialLinks: Object.freeze({
    instagram: "",
    linkedin: "",
    youtube: "",
    x: ""
  }),

  // Supabase connection (single source of truth — publishable key ONLY)
  supabaseUrl: "https://aufqytyfsgiiagqjwttn.supabase.co",
  supabasePublishableKey: "sb_publishable_au2urQlm4tbkFC_E-Bzz8g_k7j5s0UA"
});

const supabaseClient =
  window.supabase &&
  typeof window.supabase.createClient === "function" &&
  window.SITE_CONFIG.supabaseUrl &&
  window.SITE_CONFIG.supabasePublishableKey &&
  !window.SITE_CONFIG.supabaseUrl.includes("YOUR_PROJECT_REF") &&
  !window.SITE_CONFIG.supabasePublishableKey.includes("YOUR_KEY_HERE")
    ? window.supabase.createClient(
        window.SITE_CONFIG.supabaseUrl,
        window.SITE_CONFIG.supabasePublishableKey
      )
    : null;

window.supabaseClient = supabaseClient;
