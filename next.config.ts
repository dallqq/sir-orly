import type { NextConfig } from "next";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const tailwindLoaderPath = require.resolve("@tailwindcss/turbopack");

const nextConfig: NextConfig = {
  output: "export",
  distDir: "out",
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  outputFileTracingRoot: import.meta.dirname,
  experimental: {
    cpus: 1,
    webpackBuildWorker: false,
  },
  webpack(config) {
    // Hook Tailwind v4 JIT loader into Next.js's built-in CSS pipeline
    // without disabling Next.js built-in CSS support.
    for (const rule of config.module.rules) {
      if (rule && typeof rule === "object" && Array.isArray(rule.oneOf)) {
        for (const one of rule.oneOf) {
          if (one && Array.isArray(one.use)) {
            const hasPostCss = one.use.some(
              (u: unknown) =>
                typeof u === "object" &&
                u !== null &&
                "loader" in u &&
                typeof (u as { loader?: unknown }).loader === "string" &&
                (u as { loader: string }).loader.includes("postcss-loader")
            );
            if (hasPostCss) {
              one.use.push({
                loader: tailwindLoaderPath,
                options: { base: import.meta.dirname },
              });
            }
          }
        }
      }
    }
    return config;
  },
  turbopack: {
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
