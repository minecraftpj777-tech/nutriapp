import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@nutriapp/core"],
  serverExternalPackages: ["better-sqlite3"],
  // Versión web de la app del cliente (exportada desde apps/mobile a public/app)
  async rewrites() {
    return {
      beforeFiles: [{ source: "/app", destination: "/app/index.html" }],
      afterFiles: [],
      fallback: [{ source: "/app/:path*", destination: "/app/index.html" }],
    };
  },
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
