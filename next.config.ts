import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "192.168.178.47"],
  serverExternalPackages: ["tesseract.js", "tesseract.js-core"]
};

export default nextConfig;
