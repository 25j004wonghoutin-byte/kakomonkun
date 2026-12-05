import path from "node:path";
import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

const nextConfig: NextConfig = {
  devIndicators: false,
  outputFileTracingIncludes: {
    "/practice/algorithm-final/*": ["./private/practice/algorithm-final/questions/*.webp"],
    "/api/final-exams/explanations/*": ["./private/practice/algorithm-final/*.webp"],
    "/api/ai/explanation": ["./public/kakomon/**/*.{png,webp,jpg,jpeg}"],
    "/api/practice/sessions/*/ai-explanation": ["./public/kakomon/**/*.{png,webp,jpg,jpeg}"],
  },
  distDir: process.env.KAKOMON_TEST_ENV === "1" ? "coverage/next-test" : ".next",
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default async function config(phase: string): Promise<NextConfig> {
  if (phase === PHASE_PRODUCTION_BUILD) {
    const { assertMockAssetManifest } = await import("./scripts/build-mock-asset-manifest.mjs");
    assertMockAssetManifest(path.resolve(__dirname));
  }
  return nextConfig;
}
