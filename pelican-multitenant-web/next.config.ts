import type { NextConfig } from "next";

const s3Bucket = process.env.PELICAN_AWS_BUCKET_NAME || "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https" as const,
        hostname: "dev-pelicanapi-docs.s3.amazonaws.com",
        pathname: "/**",
      },
      {
        protocol: "https" as const,
        hostname: "dev-pelicanapi-docs-eu.s3.eu-west-2.amazonaws.com",
        pathname: "/**",
      },
      ...(s3Bucket
        ? [
            {
              protocol: "https" as const,
              hostname: `${s3Bucket}.s3.amazonaws.com`,
              pathname: "/**",
            },
            {
              protocol: "https" as const,
              hostname: `${s3Bucket}.s3.us-east-1.amazonaws.com`,
              pathname: "/**",
            },
          ]
        : []),
    ],
  },
};

export default nextConfig;
