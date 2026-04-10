/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_CONVEX_URL: process.env.NEXT_PUBLIC_CONVEX_URL ?? process.env.CONVEX_URL ?? "",
    NEXT_PUBLIC_N8N_URL: process.env.NEXT_PUBLIC_N8N_URL ?? process.env.N8N_URL ?? "",
    NEXT_PUBLIC_HAS_N8N_PUBLISH_WEBHOOK:
      (process.env.N8N_PUBLISH_WEBHOOK ?? process.env.NEXT_PUBLIC_N8N_PUBLISH_WEBHOOK) ? "true" : "",
  },
};

export default nextConfig;
