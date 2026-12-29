// Return only static diagnostics. Never print URLs, credentials or raw parse errors.
export function productionErrors(env) {
  const errors = [];
  for (const key of [
    "MONGO_URI",
    "REDIS_URL",
    "SMTP_URL",
    "SMTP_FROM",
    "FRONTEND_URL",
    "JWT_SECRET",
    "JWT_REFRESH_SECRET",
    "OTP_HMAC_SECRET",
  ]) {
    if (!env[key]?.trim()) errors.push(key + " is missing");
  }
  if (env.MONGO_URI && !/^mongodb(?:\+srv)?:\/\/.+/.test(env.MONGO_URI))
    errors.push("MONGO_URI must be a MongoDB connection string");
  for (const [key, scheme] of [
    ["REDIS_URL", "redis"],
    ["SMTP_URL", "smtp"],
  ]) {
    if (!env[key]) continue;
    try {
      const url = new URL(env[key]);
      if (
        !url.hostname ||
        ![scheme + ":", scheme + "s:"].includes(url.protocol)
      )
        throw Error();
    } catch {
      errors.push(
        key +
          " must start with " +
          scheme +
          ":// or " +
          scheme +
          "s:// and include a host",
      );
    }
  }
  if (env.FRONTEND_URL) {
    for (const entry of env.FRONTEND_URL.split(",")) {
      try {
        const url = new URL(entry.trim());
        if (
          url.protocol !== "https:" ||
          url.username ||
          url.password ||
          url.pathname !== "/" ||
          url.search ||
          url.hash
        )
          throw Error();
      } catch {
        errors.push(
          "FRONTEND_URL must contain only comma-separated HTTPS origins",
        );
        break;
      }
    }
  }
  const seen = new Set();
  for (const key of ["JWT_SECRET", "JWT_REFRESH_SECRET", "OTP_HMAC_SECRET"]) {
    const value = env[key];
    if (!value) continue;
    if (value.trim().length < 32 || value.startsWith("replace-with"))
      errors.push(key + " requires at least 32 random characters");
    if (seen.has(value))
      errors.push(key + " must be independent of other secrets");
    seen.add(value);
  }
  if (env.SESSION_TTL_SECONDS && env.SESSION_TTL_SECONDS !== "86400")
    errors.push("SESSION_TTL_SECONDS must equal 86400");
  for (const key of [
    "OTP_TTL_SECONDS",
    "OTP_RESEND_COOLDOWN_SECONDS",
    "OTP_MAX_VERIFY_ATTEMPTS",
    "OTP_VERIFY_IP_MAX",
    "OTP_SEND_MAX",
    "OTP_SEND_DAILY_MAX",
    "AUTH_LOGIN_ACCOUNT_MAX",
    "AUTH_LOGIN_IP_MAX",
    "SMS_ACTION_RATE_LIMIT",
    "SMS_DAILY_MAX",
    "API_RATE_LIMIT",
    "ASSISTANT_RATE_LIMIT",
  ])
    if (env[key] && (!Number.isSafeInteger(+env[key]) || +env[key] < 1))
      errors.push(key + " must be a positive integer");
  return errors;
}
