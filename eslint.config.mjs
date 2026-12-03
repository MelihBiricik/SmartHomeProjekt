import js from "@eslint/js";
import globals from "globals";

// Funktionen aus common.js / minichart.js, die die Seiten-Skripte als Globals nutzen
// (die Seiten laden klassische <script>-Dateien, keine Module).
const FRONTEND_GLOBALS = { MiniChart: "readonly", formatEuro: "readonly" };

export default [
  { ignores: ["node_modules/", "coverage/"] },
  js.configs.recommended,
  {
    files: ["**/*.js"],
    rules: {
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "smart"],
      "max-params": ["error", 4],
      "max-lines-per-function": ["warn", { max: 40, skipBlankLines: true, skipComments: true }],
      complexity: ["warn", 10],
    },
  },
  {
    files: ["app.js", "server.js", "seed.js"],
    languageOptions: { ecmaVersion: 2022, sourceType: "commonjs", globals: globals.node },
  },
  {
    files: ["app.js"],
    rules: { "no-console": ["error", { allow: ["error"] }] },
  },
  {
    files: ["public/js/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: globals.browser,
    },
    rules: {
      "no-console": ["error", { allow: ["warn", "error"] }],
      // Top-Level-Funktionen werden von anderen Skripten derselben Seite benutzt
      "no-unused-vars": ["error", { vars: "local" }],
    },
  },
  {
    // Seiten-Skripte: duerfen die Helfer aus common.js / minichart.js benutzen
    files: ["public/js/**/*.js"],
    ignores: ["public/js/common.js", "public/js/minichart.js"],
    languageOptions: { globals: FRONTEND_GLOBALS },
  },
  {
    files: ["tests/**/*.js", "*.config.mjs"],
    languageOptions: { ecmaVersion: 2022, sourceType: "module", globals: globals.node },
  },
];
