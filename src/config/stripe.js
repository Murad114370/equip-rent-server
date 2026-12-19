import Stripe from "stripe";

export const PAYMENT_CURRENCY = "bdt";

// BDT দুই দশমিকের কারেন্সি: ৳১০০ = ১০০০০ (পয়সা)
export const toMinorUnits = (amount) => Math.round(amount * 100);

// Stripe একটা charge-এ সর্বোচ্চ ৮ অঙ্কের minor unit নেয়
export const MAX_MINOR_UNITS = 99999999;

let stripe = null;

export const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not defined in environment variables");
  }
  if (!stripe) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return stripe;
};