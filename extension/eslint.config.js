import js from "@eslint/js";
import tseslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  {
    ignores: [".output", ".wxt", "coverage", "node_modules", "test-results", "playwright-report"],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  ...tseslint.configs.stylistic,
  {
    files: ["src/**/*.{ts,tsx}"],
    ...react.configs.flat.recommended,
    ...react.configs.flat["jsx-runtime"],
    settings: {
      react: { version: "detect" },
    },
  },
  {
    rules: {
      "id-length": ["error", { min: 2, exceptions: ["_"], properties: "never" }],
      "id-denylist": ["error", "err", "obj", "val", "tmp", "arr", "res"],
      "max-depth": ["error", 3],
      "max-nested-callbacks": ["error", 3],
      "max-params": ["error", 4],
      "max-lines-per-function": ["error", { max: 40, skipBlankLines: true, skipComments: true }],
      "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
      complexity: ["error", 10],
    },
  },
  {
    files: ["tests/**"],
    rules: { "max-lines": "off", "max-lines-per-function": "off", "max-nested-callbacks": "off" },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: reactHooks.configs.recommended.rules,
  },
  {
    files: [
      "src/ui/**/*.{ts,tsx}",
      "src/entrypoints/{content,popup,options,panel,blocked,welcome}/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/worker/*",
                "@/features/*/worker",
                "@/features/timer/badge",
              ],
              message:
                "Page and UI code must not import worker modules; they register handlers and alarms. Talk to the worker via @/shared/messages.",
            },
          ],
        },
      ],
    },
  },
  prettier,
);
