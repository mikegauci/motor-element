import next from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

export default [...next, ...typescript, { rules: {
  "react-hooks/refs": "warn",
  "react-hooks/set-state-in-effect": "warn",
  "react-hooks/purity": "warn",
  "react-hooks/immutability": "warn",
} }];
