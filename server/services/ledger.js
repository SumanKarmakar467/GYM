import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { AuditLog, Notification, MembershipPlan, Membership, Invoice, Payment } from "../models/gym.js";
import User from "../models/User.js";
import { id, check, str, num, optional, choice, date, add } from "../validators/input.js";
export const tx = (fn) => mongoose.connection.transaction(fn, { writeConcern: { w: "majority" } });
export const audit = (user, action, recordId, session, details) =>
  new AuditLog({ gymId: user.gymId, actorId: user._id, action, recordId, details }).save({ session });
export const notify = (customerId, event, message, session) =>
  Notification.updateOne(
    { customerId, event },
    { $setOnInsert: { message, createdAt: new Date() } },
    { upsert: true, session, timestamps: false },
  );
export const net = (p) => (p.status === "reversal" ? -p.amountPaise : p.amountPaise);
export function balances(invoices, payments, today) {
  const totals = new Map();
  for (const p of payments) totals.set(String(p.invoiceId), (totals.get(String(p.invoiceId)) || 0) + net(p));
  return invoices.map((i) => {
    const paid = totals.get(String(i._id)) || 0;
    const outstanding = i.totalAmountPaise - paid;
    return {
      ...i,
      paid,
      outstanding,
      status: !outstanding
        ? "paid"
        : i.dueDate < today
          ? "overdue"
          : paid
            ? "partially_paid"
            : totals.has(String(i._id))
              ? "refunded"
              : "unpaid",
    };
  });
}
export function term(m, today) {
  return {
    ...m,
    status: ["suspended", "cancelled"].includes(m.status)
      ? m.status
      : m.endDate <= today
        ? "expired"
        : m.startDate > today
          ? "pending"
          : "active",
  };
}
export function enroll({ user, body: b, today }) {
  return tx(async (session) => {
    const { gymId, _id: createdBy } = user,
      customerId = id(b.customerId),
      scope = { gymId, customerId };
    const customer = await User.findOneAndUpdate(
      { _id: customerId, gymId, role: "customer", accountStatus: "active" },
      { $inc: { membershipRevision: 1 } },
      { session },
    );
    check(customer, "Customer unavailable", 404);
    const plan = await MembershipPlan.findOne({ _id: id(b.planId), gymId, isActive: true }).session(session);
    check(plan, "Plan unavailable", 404);
    const last = await Membership.findOne({ ...scope, status: { $ne: "cancelled" } })
      .sort({ endDate: -1 })
      .session(session);
    const startDate = date(b.startDate),
      endDate = add(startDate, plan.duration, plan.durationUnit);
    check(!last || last.endDate <= startDate, "New term overlaps an existing membership", 409);
    const m = await new Membership({
      ...scope,
      createdBy,
      planId: plan._id,
      planName: plan.name,
      pricePaise: plan.pricePaise,
      startDate,
      endDate,
      status: "active",
      renewalOf: last?._id,
    }).save({ session });
    const invoice = await new Invoice({
      ...scope,
      membershipId: m._id,
      invoiceNumber: "INV-" + randomUUID(),
      totalAmountPaise: m.pricePaise,
      dueDate: date(b.dueDate || startDate),
    }).save({ session });
    await audit(user, last ? "membership.renew" : "membership.create", m._id, session);
    await notify(
      customerId,
      "membership:" + m._id,
      "Membership " + m.planName + " starts " + startDate,
      session,
    );
    return { membership: term(m.toObject(), today), invoice };
  });
}
export function recordPayment({ user, body: b }) {
  return tx(async (session) => {
    const { gymId, _id: recordedBy } = user;
    const key = str(b.idempotencyKey, 100, 16);
    const invoice = await Invoice.findOneAndUpdate(
      { _id: id(b.invoiceId), gymId },
      { $inc: { revision: 1 } },
      { session },
    );
    check(invoice, "Invoice unavailable", 404);
    const { customerId, _id: invoiceId } = invoice;
    const rows = await Payment.find({ gymId, invoiceId }).session(session);
    const original = b.reversalOf && rows.find((p) => p.id === id(b.reversalOf) && p.status === "recorded");
    check(!b.reversalOf || original, "Invalid reversal");
    const amountPaise = original ? original.amountPaise : num(b.amountPaise, 1, 1e12);
    const paymentMethod = original
      ? original.paymentMethod
      : choice(b.paymentMethod, ["upi", "cash", "bank_transfer"]);
    const transactionReference = original
      ? str(b.transactionReference)
      : optional(b.transactionReference, 160);
    const prior = rows.find((p) => p.idempotencyKey === key);
    if (prior) {
      check(
        prior.amountPaise === amountPaise &&
          prior.paymentMethod === paymentMethod &&
          prior.transactionReference === transactionReference &&
          String(prior.reversalOf || "") === String(b.reversalOf || ""),
        "Key already used",
        409,
      );
      return prior;
    }
    if (original) check(!rows.some((p) => String(p.reversalOf) === original.id), "Already reversed", 409);
    else
      check(
        rows.reduce((sum, p) => sum + net(p), 0) + amountPaise <= invoice.totalAmountPaise,
        "Payment exceeds balance",
        409,
      );
    const payment = await new Payment({
      gymId,
      customerId,
      invoiceId,
      recordedBy,
      idempotencyKey: key,
      receiptNumber: "GF-" + randomUUID(),
      paidAt: new Date(),
      amountPaise,
      paymentMethod,
      transactionReference,
      status: original ? "reversal" : "recorded",
      reversalOf: original?._id,
    }).save({ session });
    await audit(user, "payment." + payment.status, payment._id, session);
    await notify(
      customerId,
      "payment:" + payment._id,
      original ? "Payment reversed" : "Payment recorded",
      session,
    );
    return payment;
  });
}
