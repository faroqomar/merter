/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_CONVEX_URL: process.env.NEXT_PUBLIC_CONVEX_URL ?? process.env.CONVEX_URL ?? "",
    NEXT_PUBLIC_N8N_URL: process.env.NEXT_PUBLIC_N8N_URL ?? process.env.N8N_URL ?? "",
  },
};

export default nextConfig;
