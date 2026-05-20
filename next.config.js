/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // OpenTelemetry + Langfuse use Node built-ins (stream, grpc) that Webpack
  // refuses to bundle. Mark them external so Next.js loads them at runtime.
  serverExternalPackages: [
    "@opentelemetry/sdk-trace-node",
    "@opentelemetry/resources",
    "@langfuse/otel",
    "@langfuse/tracing",
  ],
  webpack: (config) => {
    // pdfjs-dist tries to require('canvas') in its Node fallback path.
    // We only run it in the browser via @react-pdf-viewer, so alias the
    // canvas module to a no-op for the bundler.
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      canvas: false,
    };
    return config;
  },
};

module.exports = nextConfig;
