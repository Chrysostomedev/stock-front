import type { NextConfig } from "next";
import path from "path";

const isProd = process.env.NODE_ENV === "production";
const backendOrigin = (
  process.env.BACKEND_INTERNAL_URL || "http://localhost:3000"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  ...(isProd ? { output: "export" } : {}),
  images: {
    unoptimized: true,
  },
  turbopack: {
    root: path.resolve("."),
  },
  ...(!isProd
    ? {
        async rewrites() {
          return [
            {
              source: "/api/v1/:path*",
              destination: `${backendOrigin}/api/v1/:path*`,
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;
