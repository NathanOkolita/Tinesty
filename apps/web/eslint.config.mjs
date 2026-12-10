import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

const config = [
  ...nextCoreWebVitals,
  {
    ignores: ["android/**", "ios/**", "out/**"],
  },
];

export default config;
