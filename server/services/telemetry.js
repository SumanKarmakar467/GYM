import {
  trace,
  context,
  propagation,
  SpanStatusCode,
} from "@opentelemetry/api";
import { limit } from "./shared.js";
const tracer = trace.getTracer("gymforge");
export function requestTrace(req, res, next) {
  const parent = propagation.extract(context.active(), {
    traceparent: req.get("traceparent"),
  });
  tracer.startActiveSpan("api", { kind: 1 }, parent, (span) => {
    const id = span.spanContext().traceId;
    if (!/^0+$/.test(id)) res.set("X-Trace-Id", id);
    res.once("close", () => {
      const path =
        typeof req.route?.path === "string" ? req.route.path : "unmatched";
      span.updateName(req.method + " " + path);
      span.setAttribute("http.response.status_code", res.statusCode);
      if (res.statusCode >= 500 || !res.writableFinished)
        span.setStatus({ code: SpanStatusCode.ERROR });
      span.end();
    });
    next();
  });
}
export function timed(name, fn) {
  return tracer.startActiveSpan(name, async (span) => {
    try {
      return await fn();
    } catch (e) {
      span.setStatus({ code: SpanStatusCode.ERROR });
      throw e;
    } finally {
      span.end();
    }
  });
}
export async function vitals(req, res, next) {
  if (process.env.ENABLE_RUM !== "true") return res.sendStatus(404);
  try {
    await limit("vitals", req.ip, 30, 60);
    const { route, device, metrics } = req.body || {};
    if (
      ![
        "landing",
        "login",
        "register",
        "customer",
        "owner",
        "trainer",
        "onboarding",
        "other",
      ].includes(route) ||
      !["mobile", "desktop"].includes(device) ||
      !Array.isArray(metrics) ||
      metrics.length > 5
    )
      return res.sendStatus(400);
    const safe = [];
    for (const { name, value } of metrics) {
      if (
        !["CLS", "LCP", "TTFB", "FCP", "INP"].includes(name) ||
        !Number.isFinite(value) ||
        value < 0 ||
        value > 120000
      )
        return res.sendStatus(400);
      safe.push({ name, value: Math.round(value * 1000) / 1000 });
    }
    console.info(
      JSON.stringify({ event: "vitals", route, device, metrics: safe }),
    );
    res.sendStatus(204);
  } catch (e) {
    next(e);
  }
}
