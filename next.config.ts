import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/index.html",
        destination: "/",
        permanent: true,
      },
      {
        source: "/assets/photography.html",
        destination: "/photo-credits",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          destination: "/index.html",
        },
        {
          source: "/photo-credits",
          destination: "/assets/photography.html",
        },
      ],
    };
  },
  turbopack: {
    resolveAlias: {
      "cloudflare:workers": "./lib/cf-workers-stub.ts",
    },
  },
  webpack: (config) => {
    config.resolve = config.resolve || {};
    config.resolve.alias = {
      ...config.resolve.alias,
      "cloudflare:workers": path.resolve(process.cwd(), "lib/cf-workers-stub.ts"),
    };
    return config;
  },
};

export default nextConfig;
