import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ESLint is not set up yet; type errors still fail the build.
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
