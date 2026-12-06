import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import jsxA11y from "eslint-plugin-jsx-a11y";

const config = [
  ...nextCoreWebVitals,
  {
    rules: {
      "react-hooks/immutability": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/use-memo": "warn",
    },
  },
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    rules: { ...jsxA11y.flatConfigs.strict.rules },
  },
  {
    files: ["components/base/**/*.tsx"],
    rules: { "jsx-a11y/no-autofocus": "off" },
  },
  {
    files: ["components/moveuff/energy-chart.tsx", "components/moveuff/fleet-energy-charts.tsx"],
    rules: {
      "jsx-a11y/no-noninteractive-tabindex": ["error", { roles: ["application"] }],
      "jsx-a11y/no-noninteractive-element-interactions": "off",
    },
  },
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts"] },
];

export default config;
