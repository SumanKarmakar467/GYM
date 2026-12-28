import mongoose from "mongoose";
export function check(ok, message = "Invalid input", statusCode = 400) {
  if (!ok) throw Object.assign(Error(message), { statusCode, expose: true });
}
export function str(v, max = 160, min = 1) {
  check(typeof v === "string" && v.trim().length >= min && v.trim().length <= max);
  return v.trim();
}
export const optional = (v, max = 500) => str(v ?? "", max, 0);
export function id(v) {
  check(mongoose.isObjectIdOrHexString(v), "Invalid identifier");
  return v;
}
export function num(v, min = 0, max = 1e9, integer = true) {
  check(
    typeof v === "number" && v >= min && v <= max && (!integer || Number.isSafeInteger(v)),
    "Invalid number",
  );
  return v;
}
export function choice(v, list) {
  check(list.includes(v));
  return v;
}
export function date(v) {
  check(
    typeof v === "string" &&
      /^20\d\d-\d\d-\d\d$/.test(v) &&
      Number.isFinite(Date.parse(v)) &&
      new Date(v).toISOString().slice(0, 10) === v,
    "Invalid calendar date",
  );
  return v;
}
export function localDate(timezone = process.env.GYM_TIMEZONE || "Asia/Kolkata", when = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: timezone }).format(new Date(when));
}
export function add(start, n, unit = "days") {
  const d = new Date(start);
  if (unit === "months") {
    const day = d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth() + n, 1);
    d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  } else d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
