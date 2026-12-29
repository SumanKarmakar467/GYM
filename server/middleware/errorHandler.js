export default function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if(err.retryAfter)res.set("Retry-After",String(err.retryAfter));
  const unavailable =
    /Mongo(Network|ServerSelection|Topology|NotConnected)|MongooseServerSelection/.test(err.name) ||
    [20, 91, 112, 251].includes(err.code);
  const status = unavailable
    ? 503
    : err.code === 11000
      ? 409
      : ["ValidationError", "CastError"].includes(err.name)
        ? 400
        : err.statusCode || 500;
  res
    .status(status)
    .json({
      message: unavailable
        ? "Database unavailable. Retry shortly."
        : err.code === 11000
          ? "Duplicate record."
          : err.expose
            ? err.message
            : status < 500
              ? "Invalid request."
              : "Request failed.",
    });
}
