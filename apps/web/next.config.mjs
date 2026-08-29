/** @type {import('next').NextConfig} */
export default {
  output: "export",          // static export: SEO-ready HTML + SPA hydration; no Next server
  trailingSlash: true,
  images: { unoptimized: true },
};
