export const ORDER_STATUSES = ["PENDING", "CONFIRMED", "PREPARING", "COMPLETED", "CANCELLED"] as const;
export type OrderStatusValue = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatusValue, string> = {
  PENDING: "Pending WhatsApp confirmation",
  CONFIRMED: "Confirmed / Paid",
  PREPARING: "Preparing",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const BOOKING_STATUSES = ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
export type BookingStatusValue = (typeof BOOKING_STATUSES)[number];

export const BOOKING_STATUS_LABELS: Record<BookingStatusValue, string> = {
  PENDING: "Pending WhatsApp confirmation",
  CONFIRMED: "Confirmed / Deposit paid",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const STATUS_TONE: Record<string, string> = {
  PENDING: "bg-saffron-soft text-charcoal border-saffron/40",
  CONFIRMED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  PREPARING: "bg-sky-50 text-sky-800 border-sky-200",
  IN_PROGRESS: "bg-sky-50 text-sky-800 border-sky-200",
  COMPLETED: "bg-stone-100 text-stone-700 border-stone-200",
  CANCELLED: "bg-red-50 text-red-700 border-red-200",
};

export const DISH_STATUSES = ["AVAILABLE", "PREORDER", "SOLD_OUT"] as const;
export type DishStatusValue = (typeof DISH_STATUSES)[number];

export const DISH_STATUS_LABELS: Record<DishStatusValue, string> = {
  AVAILABLE: "Available",
  PREORDER: "Pre-order only",
  SOLD_OUT: "Sold out",
};

export const PAYMENT_METHOD_LABELS = {
  BANK_TRANSFER: "Bank transfer",
  PAY_ON_DELIVERY: "Pay on delivery / pickup",
  ONLINE: "Pay online (card)",
} as const;
export type PaymentMethodValue = keyof typeof PAYMENT_METHOD_LABELS;

export const DIETARY_TAGS = [
  "Spicy",
  "Mild",
  "Vegetarian",
  "Vegan",
  "Gluten-free",
  "Contains nuts",
  "Seafood",
  "Halal",
  "Kids' favourite",
] as const;

export const SERVICE_KINDS = ["Event Catering", "Private Chef Hire", "Weekly Meal Prep"] as const;
export const EVENT_TYPES = ["Wedding", "Birthday", "Corporate", "Naming / Christening", "Funeral / Memorial", "Other"] as const;
export const CUISINES = ["Nigerian classics", "Small chops & finger food", "Continental", "Grill / BBQ", "Pastries & desserts", "Vegetarian options"] as const;
