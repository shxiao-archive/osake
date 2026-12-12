import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  images: {
    unoptimized: true,
  },
  ...(process.env.LOW_MEMORY_BUILD === "1"
    ? {
        // Low-memory VPS builds rely on pre-flight `tsc --noEmit` in CI/local dev.
        typescript: { ignoreBuildErrors: true },
        eslint: { ignoreDuringBuilds: true },
        experimental: {
          cpus: 1,
          staticGenerationMaxConcurrency: 2,
          staticGenerationMinPagesPerWorker: 1000,
        },
      }
    : {}),
};

export default nextConfig;
