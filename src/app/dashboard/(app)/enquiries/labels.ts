export const STATUS_LABEL: Record<string, string> = {
  NEW: "New",
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  REPLIED: "Replied",
  CONVERTED: "Converted to booking",
  CLOSED: "Closed",
};

export const TYPE_LABEL: Record<string, string> = {
  CONTACT: "Contact",
  TAILOR_MADE: "Tailor-made",
  BOOKING: "Product question",
  GENERAL: "General",
};

export const when = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Cairo",
});
