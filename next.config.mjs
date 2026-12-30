/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  basePath: "/nikdarman-demo",
  assetPrefix: "/nikdarman-demo/",
};

export default nextConfig;
