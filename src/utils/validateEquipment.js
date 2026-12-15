import {
  CATEGORIES,
  CONDITIONS,
  RENTAL_TYPES,
} from "../constants/equipment.js";

const isHttpUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

export function validateEquipmentInput(body = {}) {
  const errors = [];

  const text = (key, label, { min = 1, max = 200 } = {}) => {
    const value = typeof body[key] === "string" ? body[key].trim() : "";
    if (value.length < min) {
      errors.push(`${label} must be at least ${min} character(s)`);
    }
    if (value.length > max) {
      errors.push(`${label} must be at most ${max} characters`);
    }
    return value;
  };

  const oneOf = (key, label, options) => {
    const value = body[key];
    if (!options.includes(value)) errors.push(`Invalid ${label}`);
    return value;
  };

  const rentalPrice = Number(body.rentalPrice);
  if (!Number.isFinite(rentalPrice) || rentalPrice <= 0) {
    errors.push("Rental price must be greater than 0");
  }

  const availableQuantity = Number(body.availableQuantity);
  if (
    !Number.isInteger(availableQuantity) ||
    availableQuantity < 1 ||
    availableQuantity > 1000
  ) {
    errors.push("Available quantity must be a whole number between 1 and 1000");
  }

  const image = typeof body.image === "string" ? body.image.trim() : "";
  if (!isHttpUrl(image)) errors.push("A valid image URL is required");

  const data = {
    name: text("name", "Equipment name", { min: 3, max: 120 }),
    description: text("description", "Description", { min: 20, max: 2000 }),
    category: oneOf("category", "category", CATEGORIES),
    location: text("location", "Location", { min: 2, max: 150 }),
    rentalPrice,
    rentalType: oneOf("rentalType", "rental type", RENTAL_TYPES),
    availableQuantity,
    condition: oneOf("condition", "condition", CONDITIONS),
    brand: text("brand", "Brand", { max: 80 }),
    model: text("model", "Model", { max: 80 }),
    image,
    terms: text("terms", "Rental terms", { min: 10, max: 2000 }),
  };

  return { errors, data };
}