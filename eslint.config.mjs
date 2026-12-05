// Lint setup matching the Obsidian community directory review: the official obsidianmd rules
// plus typescript-eslint's type-checked recommendations.
import { defineConfig, globalIgnores } from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";
import tseslint from "typescript-eslint";

export default defineConfig([
  // Build output, Node build scripts and the Node tests are not plugin code
  // (the community plugin scanner does not lint tests either).
  globalIgnores(["node_modules", "dist", "out", "main.js", "esbuild.config.mjs", "version-bump.mjs", "test"]),
  ...obsidianmd.configs.recommended,
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.recommendedTypeChecked],
  },
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["eslint.config.mjs"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
]);
