import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every signed-in page is per-user and rendered at request time. Cache Components
  // is left off: it would require a static shell for routes that have no
  // cross-user cacheable content, and its instant-navigation validation flagged
  // every authenticated page. Loading states come from loading.tsx boundaries.
  cacheComponents: false,
  poweredByHeader: false,
  turbopack: {
    // Pin the workspace root so a stray lockfile higher up the disk isn't picked up.
    root: process.cwd(),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
