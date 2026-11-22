import type { NextConfig } from "next";

// Proxy API calls to FastAPI so the browser only talks to one public origin.
// Locally this is localhost:8000; in production set API_PROXY_TARGET to the
// deployed API URL (see docs/deployment.md).
const apiTarget = (process.env.API_PROXY_TARGET ?? "http://127.0.0.1:8000").replace(
  /\/$/,
  "",
);

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiTarget}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
