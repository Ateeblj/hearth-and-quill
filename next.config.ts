import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Admin cover uploads are sent to a server action (the browser shrinks them first; this is the safety limit).
  experimental: {
    serverActions: { bodySizeLimit: "6mb" },
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "covers.openlibrary.org",
        pathname: "/b/**",
      },
      {
        protocol: "https",
        hostname: "books.google.com",
        pathname: "/books/content/**",
      },
    ],
  },
  // Allow webpack to handle node: protocol by falling back to empty modules
  webpack(config) {
    config.resolve = config.resolve ?? {};
    config.resolve.fallback = {
      ...(config.resolve.fallback ?? {}),
      crypto: false,
    };
    return config;
  },
};

export default nextConfig;
