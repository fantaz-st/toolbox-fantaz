const nextConfig = {
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  serverExternalPackages: ["puppeteer"],
};

export default nextConfig;
