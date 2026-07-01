import { FlatCompat } from "@eslint/eslintrc";
import { dirname } from "path";
import { fileURLToPath } from "url";
import importPlugin from "eslint-plugin-import";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const baseConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
];

const eslintConfig = [
  ...baseConfig,
  {
    ignores: ["node_modules", "dist", ".next"],

    files: ["**/*.{js,jsx,ts,tsx}"],

    rules: {
      /* -------------------- General JS -------------------- */
      "no-console": "error",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^(?:_.*|error)$",
          ignoreRestSiblings: true,
        },
      ],
      "@typescript-eslint/no-explicit-any": "warn",
      "react-hooks/exhaustive-deps": "warn",
      "@next/next/no-assign-module-variable": "error",
      "@next/next/no-img-element": "error",
      "react/no-unescaped-entities": "error",
      "@typescript-eslint/no-require-imports": "error",
    },

    settings: {
      react: {
        version: "detect",
      },
    },
  },
];

// Assign before export (fixes ESLint warning)
export default eslintConfig;
