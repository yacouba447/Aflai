// Charge src/scene/djenne/plan.ts dans Node (transpilé par l'esbuild de Vite).
import { readFileSync } from "node:fs";
import { transformSync } from "esbuild";

const src = readFileSync(new URL("../../src/scene/djenne/plan.ts", import.meta.url), "utf8");
const { code } = transformSync(src, { loader: "ts", format: "esm" });
export default await import("data:text/javascript;base64," + Buffer.from(code).toString("base64"));
