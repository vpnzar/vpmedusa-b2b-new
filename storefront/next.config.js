const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  logging: {
    fetches: { fullUrl: true },
  },
  eslint: { ignoreDuringBuilds: true },
  typescript: { ignoreBuildErrors: true },
  images: {
    remotePatterns: [
      // Cloudinary — фото зі Strapi
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      // Schneider Electric
      {
        protocol: "https",
        hostname: "download.schneider-electric.com",
      },
      // Strapi local
      { protocol: "http", hostname: "127.0.0.1",   port: "1337", pathname: "/**" },
      { protocol: "http", hostname: "192.168.0.115", port: "1337", pathname: "/**" },
      { protocol: "http", hostname: "localhost",    port: "1337", pathname: "/**" },
      { protocol: "http", hostname: "strapi",       port: "1337", pathname: "/**" },
      // Medusa S3
      { protocol: "https", hostname: "medusa-public-images.s3.eu-west-1.amazonaws.com" },
      { protocol: "https", hostname: "medusa-server-testing.s3.amazonaws.com" },
      { protocol: "https", hostname: "medusa-server-testing.s3.us-east-1.amazonaws.com" },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [{ protocol: "https", hostname: S3_HOSTNAME, pathname: S3_PATHNAME }]
        : []),
    ],
  },
}

module.exports = nextConfig
