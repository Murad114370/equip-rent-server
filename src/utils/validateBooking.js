import {
  DAY_MS,
  MAX_RENTAL_DAYS,
  parseDateOnly,
  todayInDhaka,
} from "./pricing.js";

const PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;

export function validateBookingInput(body = {}) {
  const errors = [];

  const equipmentId =
    typeof body.equipmentId === "string" ? body.equipmentId.trim() : "";
  if (!equipmentId) errors.push("Equipment is required");

  const startDate = parseDateOnly(body.startDate);
  const endDate = parseDateOnly(body.endDate);
  if (!startDate) errors.push("Rental start date is invalid");
  if (!endDate) errors.push("Rental end date is invalid");

  if (startDate && endDate) {
    if (body.startDate < todayInDhaka()) {
      errors.push("Start date cannot be in the past");
    }
    if (
      (startDate - parseDateOnly(todayInDhaka())) / DAY_MS >
      MAX_RENTAL_DAYS
    ) {
      errors.push("Bookings can be made up to one year in advance");
    }
    if (endDate < startDate) {
      errors.push("End date cannot be before the start date");
    } else if ((endDate - startDate) / DAY_MS > MAX_RENTAL_DAYS) {
      errors.push(`Rental period cannot exceed ${MAX_RENTAL_DAYS} days`);
    }
  }

  const quantity = Number(body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
    errors.push("Quantity must be a whole number of at least 1");
  }

  const contactNumber = String(body.contactNumber ?? "").replace(/[\s-]/g, "");
  if (!PHONE_REGEX.test(contactNumber)) {
    errors.push("Enter a valid Bangladeshi mobile number (e.g. 01712345678)");
  }

  const deliveryAddress =
    typeof body.deliveryAddress === "string" ? body.deliveryAddress.trim() : "";
  if (deliveryAddress.length < 5 || deliveryAddress.length > 300) {
    errors.push("Delivery address must be between 5 and 300 characters");
  }

  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  if (notes.length > 500) errors.push("Notes must be at most 500 characters");

  return {
    errors,
    data: {
      equipmentId,
      startDate,
      endDate,
      quantity,
      contactNumber,
      deliveryAddress,
      notes,
    },
  };
}
