import coreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";

const eslintConfig = [
  ...coreWebVitals,
  ...nextTypescript,
  {
    ignores: ["test/e2e/**", "playwright-report/**", "test-results/**"],
  },
];

export default eslintConfig;
