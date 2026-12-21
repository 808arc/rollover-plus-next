import tseslint from "typescript-eslint";
import obsidianmd from "eslint-plugin-obsidianmd";

export default [
  ...obsidianmd.configs.recommended,
  {
    files: ["src/**/*.js"],
    rules: {
      "no-implicit-globals": "off",
      // Proper nouns: the plugin's name, its Inbox (the term in reference/AGENTS.md) and its Trail view; "Regenerate" names a button; "Anna" is a person in an example.
      // "earlier daily notes" means the notes themselves, not the Daily Notes plugin.
      "obsidianmd/ui/sentence-case": ["warn", {
        brands: ["Obsidian", "Markdown", "Daily Notes", "Periodic Notes", "xX-", "Rollover Plus Next", "Inbox", "Trail"],
        ignoreWords: ["Regenerate", "Anna"],
        ignoreRegex: ["earlier daily notes"],
      }],
    },
  },
  {
    files: ["src/**/*.ts"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "no-implicit-globals": "off",
      // Proper nouns: the plugin's name, its Inbox (the term in reference/AGENTS.md) and its Trail view; "Regenerate" names a button; "Anna" is a person in an example.
      // "earlier daily notes" means the notes themselves, not the Daily Notes plugin.
      "obsidianmd/ui/sentence-case": ["warn", {
        brands: ["Obsidian", "Markdown", "Daily Notes", "Periodic Notes", "xX-", "Rollover Plus Next", "Inbox", "Trail"],
        ignoreWords: ["Regenerate", "Anna"],
        ignoreRegex: ["earlier daily notes"],
      }],
    },
  },
  {
    // The one settings tab. getSettingDefinitions() is the declarative settings API of Obsidian 1.13; minAppVersion is
    // 1.4.0, and adopting it is a feature, not a lint fix (follow-up). Scoped to this file only.
    files: ["src/settings.js"],
    rules: { "obsidianmd/settings-tab/prefer-setting-definitions": "off" },
  },
  {
    files: ["manifest.json"],
    languageOptions: { parser: tseslint.parser },
    rules: { "obsidianmd/validate-manifest": "error" },
  },
];
