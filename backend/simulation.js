import { randomUUID } from "node:crypto";
import { fullDate, methods, stageName, rupees } from "../shared.js";
export function payment(method) {
  return method === "COD"
    ? { payment: "Pending" }
    : { payment: "Paid", transactionId: "DEMO-" + randomUUID().toUpperCase() };
}
const wording = {
  "Pending Confirmation": "has been placed",
  Confirmed: "has been confirmed",
  Processing: "is being processed",
  Packed: "has been packed",
  Shipped: "has shipped",
  "Out for Delivery": "is out for delivery",
  Delivered: "has been delivered",
  Cancelled: "has been cancelled",
  Rejected: "has been rejected",
  "Delivery date updated": "has a new expected delivery date",
  "COD collected": "has been paid on delivery",
};
export function notify(t, o, event = o.status) {
  const message = [
    "Hello " + o.customer.name.split(" ")[0] + ",",
    "",
    "Your Geetai Groceries order " + wording[event] + ".",
    "",
    "Order ID: " + o.id,
    "Total Amount: " + rupees(o.total),
    "Payment Method: " + methods[o.method],
    "Payment Status: " + o.payment,
    o.deliveredAt
      ? "Delivered: " + fullDate(o.deliveredAt)
      : "Expected Delivery: " + fullDate(o.expectedDate),
    ...(["Cancelled", "Rejected"].includes(event)
      ? ["Reason: " + o.timeline.at(-1).reason]
      : []),
    "",
    "Thank you for shopping with Geetai Groceries.",
  ].join("\n");
  t.log("notifications", {
    order: o.id,
    status: stageName(event),
    message,
    state: "Simulated",
    attempts: 0,
  });
}
