import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// The same rules as the apps (hooks, accessibility). There are no pages here to check links against.
export default defineConfig([...nextVitals, ...nextTs, { rules: { "@next/next/no-html-link-for-pages": "off" } }]);
