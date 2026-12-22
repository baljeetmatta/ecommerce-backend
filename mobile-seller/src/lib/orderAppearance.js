import { colors, taskTones } from "@/theme";

export const statusColors = {
  pending: { color: "#a1192b", backgroundColor: "#fde8eb" },
  delivered: taskTones.blue,
  completed: { color: colors.success, backgroundColor: colors.successSoft },
  processing: { color: "#864100", backgroundColor: "#ffedcc" },
  confirmed: { color: "#194e9d", backgroundColor: "#e5f0ff" },
  packed: { color: "#60278d", backgroundColor: "#f1e5fc" },
  ready: { color: "#854d0e", backgroundColor: "#fef3c7" },
  shipped: { color: "#155e75", backgroundColor: "#cffafe" },
  delivery: { color: "#075e56", backgroundColor: "#ccfbf1" },
  issue: { color: "#86194c", backgroundColor: "#fce7f3" },
  returned: { color: "#9a3412", backgroundColor: "#ffedd5" },
  refunded: { color: "#3730a3", backgroundColor: "#e0e7ff" },
};
export const statusTones = {
  Success: "completed", Verified: "completed", Resolved: "completed", Released: "completed",
  Credited: "completed", Processed: "completed", Active: "completed", Closed: "packed",
  "In Progress": "processing", "Pending Update": "processing", "Rejected Update": "issue",
  Blocked: "issue", Suspended: "issue", Unpaid: "pending", Canceled: "issue",
  All: "packed", open: "processing", Rejected: "issue", Approved: "completed", Requested: "processing",
  Received: "completed", "Pickup Scheduled": "ready",
  Pending: "pending", Completed: "completed", Delivered: "delivered", Paid: "completed",
  Placed: "confirmed", Accepted: "confirmed", Confirmed: "confirmed", Processing: "processing",
  Packed: "packed", "Ready to Dispatch": "ready", "Ready to Ship": "ready", Shipped: "shipped",
  "Out for Delivery": "delivery", Cancelled: "issue", Failed: "issue", "Return Rejected": "issue",
  Returned: "returned", RTO: "returned", "Return Requested": "processing", "Return Approved": "confirmed",
  Refunded: "refunded", "Partially Refunded": "refunded",
};
export const historyIcons = {
  delivered: "checkmark-done-outline",
  completed: "checkmark-circle-outline",
  confirmed: "receipt-outline",
  delivery: "navigate-outline",
  issue: "alert-circle-outline",
  packed: "cube-outline",
  pending: "time-outline",
  processing: "hourglass-outline",
  ready: "clipboard-outline",
  refunded: "wallet-outline",
  returned: "return-up-back-outline",
  shipped: "car-outline",
};

const normalizedTones = new Map(Object.entries(statusTones).map(([name, key]) => [name.toLowerCase(), key]));

export function orderStatusAppearance(status) {
  const key = normalizedTones.get(String(status).trim().toLowerCase().replace(/[_-]+/g, " "));
  return {
    tone: statusColors[key] || taskTones.violet,
    icon: historyIcons[key] || "time-outline",
  };
}
