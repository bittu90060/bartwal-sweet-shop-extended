export const API_PREFIX = "/api/v1";
export const LIMITS = Object.freeze({
  windowMs: 15 * 60 * 1000,
  max: 300,
  json: "100kb",
});
export const ROLES = Object.freeze({
  CUSTOMER: "customer",
  ADMIN: "admin",
  MANAGER: "branch_manager",
});

export const STATUS = {
  PENDING: "pending",
  PAID: "paid",
  PACKING: "packing",
  OUT: "out_for_delivery",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
};
export const AUTH = {
  access: "15m",
  refreshMs: 604800000,
  otpMs: 600000,
  attempts: 5,
  cooldown: 60000,
};
export const DELIVERY_MINUTES = 30;
