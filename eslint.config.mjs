import js from "@eslint/js";
import prettier from "eslint-config-prettier";

/**
 * ملفات JavaScript مُصغَّرة (minified) يدويًا داخل js/ — لا يوجد خط بناء (build pipeline)
 * في هذا المشروع حاليًا، لذا هذه الملفات مكتوبة مباشرة بصيغتها المضغوطة النهائية.
 * تُستثنى من الفحص والتنسيق حتى تتم إضافة خط بناء رسمي (minifier) يفصل المصدر المقروء
 * عن الناتج المضغوط. لا تُعِد تهيئة أو تنسيق هذه الملفات يدويًا.
 */
const MINIFIED_JS = [
  "js/about.js",
  "js/blog.js",
  "js/blog-en.js",
  "js/brands.js",
  "js/brands-en.js",
  "js/company-profile.js",
  "js/contact.js",
  "js/contact-en.js",
  "js/faq-schema-injector.js",
  "js/index-en.js",
  "js/lang-switch.js",
  "js/perf.js",
  "js/projects.js",
  "js/projects-en.js",
  "js/seo-injector.js",
  "js/services-deep-content.js",
  "js/services.js",
  "js/services-en.js",
  "js/shared.js",
  "js/site-shell.js",
];

const BROWSER_GLOBALS = {
  window: "readonly",
  document: "readonly",
  navigator: "readonly",
  location: "readonly",
  history: "readonly",
  fetch: "readonly",
  FormData: "readonly",
  URLSearchParams: "readonly",
  crypto: "readonly",
  Blob: "readonly",
  requestAnimationFrame: "readonly",
  cancelAnimationFrame: "readonly",
  ResizeObserver: "readonly",
  IntersectionObserver: "readonly",
  MutationObserver: "readonly",
  sessionStorage: "readonly",
  localStorage: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
  setInterval: "readonly",
  clearInterval: "readonly",
  console: "readonly",
};

const WORKER_GLOBALS = {
  Request: "readonly",
  Response: "readonly",
  Headers: "readonly",
  fetch: "readonly",
  crypto: "readonly",
  URL: "readonly",
  URLSearchParams: "readonly",
  FormData: "readonly",
  HTMLRewriter: "readonly",
  TextEncoder: "readonly",
  TextDecoder: "readonly",
  btoa: "readonly",
  atob: "readonly",
  console: "readonly",
};

const UNUSED_VARS_RULE = ["warn", { argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }];

export default [
  {
    // Wrangler writes generated bundles into a .wrangler/ directory beside each
    // config it builds, so the pattern has to match at any depth — the Worker in
    // workers/digest/ has one of its own.
    ignores: [
      "node_modules/**",
      "backups/**",
      "**/.wrangler/**",
      "dist/**",
      "vendor/**",
      ...MINIFIED_JS,
    ],
  },
  js.configs.recommended,
  prettier,
  {
    files: [
      "js/index.js",
      "js/conversion-kit.js",
      "js/maintenance-estimator.js",
      "js/turnstile-lazy.js",
      "js/branches-map.js",
    ],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: BROWSER_GLOBALS,
    },
    rules: {
      "no-unused-vars": UNUSED_VARS_RULE,
    },
  },
  {
    files: ["js/lead-tracking-lib.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: BROWSER_GLOBALS,
    },
    rules: {
      "no-unused-vars": UNUSED_VARS_RULE,
    },
  },
  {
    // Pages Functions and the standalone scheduled Worker share one runtime and
    // one set of globals; workers/ is listed here rather than given its own
    // block so the two cannot drift into different rules.
    files: ["functions/**/*.js", "workers/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: WORKER_GLOBALS,
    },
    rules: {
      "no-unused-vars": UNUSED_VARS_RULE,
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        console: "readonly",
        process: "readonly",
        URL: "readonly",
        Buffer: "readonly",
        TextEncoder: "readonly",
        TextDecoder: "readonly",
      },
    },
    rules: {
      "no-unused-vars": UNUSED_VARS_RULE,
    },
  },
  {
    files: ["tests/**/*.mjs"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        console: "readonly",
        process: "readonly",
        URL: "readonly",
        Request: "readonly",
        Response: "readonly",
      },
    },
    rules: {
      "no-unused-vars": UNUSED_VARS_RULE,
    },
  },
];
