// @ts-check
import { builtinModules } from "node:module";

import eslint from "@eslint/js";
import { defineConfig } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

/**
 * Imports the engine must never use: it has to stay pure TypeScript so it
 * runs unchanged in the app, the simulator and (later) the server.
 */
const engineForbiddenImports = {
  paths: builtinModules.map((name) => ({
    name,
    message: "The engine must not depend on Node built-ins.",
  })),
  patterns: [
    {
      group: ["node:*"],
      message: "The engine must not depend on Node built-ins.",
    },
    {
      group: ["react", "react-*", "react-native", "react-native-*", "@react-native/*"],
      message: "The engine must not depend on React or React Native.",
    },
    {
      group: ["expo", "expo-*", "@expo/*"],
      message: "The engine must not depend on Expo.",
    },
  ],
};

export default defineConfig(
  {
    ignores: [
      "**/dist/",
      "**/build/",
      "**/coverage/",
      "**/node_modules/",
      "**/.expo/",
      "apps/mobile/ios/",
      "apps/mobile/android/",
    ],
  },
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["*.mjs"],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
  {
    // Config files are plain JS without @types/node, so skip type-aware rules there.
    files: ["**/*.mjs", "**/*.cjs"],
    extends: [tseslint.configs.disableTypeChecked],
  },
  {
    // CommonJS tool configs (e.g. Metro) run on Node.
    files: ["**/*.cjs"],
    languageOptions: {
      sourceType: "commonjs",
      globals: { require: "readonly", module: "writable", __dirname: "readonly" },
    },
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // Repo scripts run on Node.
    files: ["scripts/**/*.mjs", "apps/*/scripts/**/*.mjs"],
    languageOptions: {
      globals: { console: "readonly", process: "readonly" },
    },
  },
  {
    files: ["packages/engine/**/*.ts"],
    rules: {
      "no-restricted-imports": ["error", engineForbiddenImports],
    },
  },
  {
    files: ["apps/mobile/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat["recommended-latest"]],
  },
);
