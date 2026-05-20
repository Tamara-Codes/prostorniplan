/**
 * Next.js auto-loads this file at startup (project root, alongside
 * package.json). We register a minimal OpenTelemetry tracer provider
 * with Langfuse's span processor so every observation created via
 * @langfuse/tracing gets exported to Langfuse.
 *
 * We deliberately avoid @opentelemetry/sdk-node because it transitively
 * pulls in gRPC exporters whose Node built-ins (fs, stream) can't be
 * bundled by Webpack inside `instrumentation.ts`. LangfuseSpanProcessor
 * speaks HTTP to Langfuse's API, so the trace SDK alone is enough.
 */
export async function register() {
  // OTel only runs in the Node.js runtime.
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { NodeTracerProvider } = await import("@opentelemetry/sdk-trace-node");
  const { LangfuseSpanProcessor } = await import("@langfuse/otel");

  const langfuseSpanProcessor = new LangfuseSpanProcessor();

  const provider = new NodeTracerProvider({
    spanProcessors: [langfuseSpanProcessor],
  });

  provider.register();

  // Flush on shutdown so traces from the dev server aren't dropped.
  const shutdown = () => provider.shutdown().catch(() => {});
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
