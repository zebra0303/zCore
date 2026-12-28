import { readFile, writeFile } from "node:fs/promises";
import { defineConfig } from "tsup";

// Bundle shared and client together with code splitting so shared classes (e.g. ApiError)
// stay single-instance across entrypoints while keeping server targeting Node.js cleanly.
export default defineConfig([
  {
    entry: {
      "shared/index": "src/shared/index.ts",
      "client/index": "src/client/index.ts",
    },
    format: ["esm", "cjs"],
    target: "es2022",
    splitting: true,
    dts: true,
    sourcemap: true,
    // Keep React JSX runtime and optional peer dependencies external
    external: ["react", "react-dom", "react/jsx-runtime", "zustand", "lucide-react"],
    outDir: "dist",
    async onSuccess() {
      // Ensure CJS client bundle also keeps "use client" in the directive prologue for Next.js RSC
      const cjsClientPath = "dist/client/index.cjs";
      const content = await readFile(cjsClientPath, "utf8");
      if (!content.startsWith('"use client";')) {
        const cleaned = content.replace('"use client";', "");
        await writeFile(cjsClientPath, `"use client";\n${cleaned}`, "utf8");
      }
    },
  },
  {
    entry: {
      "server/index": "src/server/index.ts",
    },
    format: ["esm", "cjs"],
    platform: "node",
    target: "es2022",
    dts: true,
    sourcemap: true,
    outDir: "dist",
  },
]);
