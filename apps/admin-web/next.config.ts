import type { NextConfig } from "next";

const R2_CDN_HOSTNAMES = (
  process.env.NEXT_PUBLIC_R2_CDN_HOSTNAMES ?? "cdn.64kbits.com"
)
  .split(",")
  .map((h) => h.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  allowedDevOrigins: ["admin-lms.64kbits.com", "lms.64kbits.com"],
  images: {
    remotePatterns: R2_CDN_HOSTNAMES.map((hostname) => ({
      protocol: "https",
      hostname,
    })),
  },
  async rewrites() {
    return [
      {
        source: "/api/auth/:path*",
        destination: `${process.env.NEXT_PUBLIC_API_URL}/api/auth/:path*`,
      },
      {
        source: "/api/v1/:path*",
        destination: `${process.env.NEXT_PUBLIC_API_URL}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
