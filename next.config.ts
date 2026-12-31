import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The folder's name changes whenever a sound does.
  headers: async () => [{ source: "/sound/:path*", headers: [{ key: "cache-control", value: "public, max-age=31536000, immutable" }] }],
};

export default nextConfig;
