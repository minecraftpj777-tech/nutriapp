import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@nutriapp/core"],
  serverExternalPackages: ["better-sqlite3"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
