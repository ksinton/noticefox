/** @type {import('next').NextConfig} */
export default {
  output: "export",          // static export: SEO-ready HTML + SPA hydration; no Next server
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ["@noticefox/shared"],
  webpack: (config) => {
    // shared pkg uses ESM ".js" specifiers over TS sources
    config.resolve.extensionAlias = { ".js": [".ts", ".tsx", ".js"] };
    return config;
  },
};
