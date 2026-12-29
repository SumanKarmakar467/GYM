import "dotenv/config";
if (process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT) {
  const { NodeSDK } = await import("@opentelemetry/sdk-node");
  const { OTLPTraceExporter } =
    await import("@opentelemetry/exporter-trace-otlp-http");
  const rate = Number(process.env.GF_TRACE_RATIO || 0.05);
  if (!(rate >= 0 && rate <= 1)) throw Error("Invalid GF_TRACE_RATIO");
  process.env.OTEL_TRACES_SAMPLER ??= "parentbased_traceidratio";
  process.env.OTEL_TRACES_SAMPLER_ARG ??= String(rate);
  const sdk = new NodeSDK({
    serviceName: process.env.OTEL_SERVICE_NAME || "gymforge",
    autoDetectResources: false,
    traceExporter: new OTLPTraceExporter({ timeoutMillis: 3000 }),
  });
  sdk.start();
  globalThis.shutdownTracing = () => sdk.shutdown();
}
