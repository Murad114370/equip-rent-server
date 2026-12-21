import { getCollections } from "../config/db.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const clean = (value) => (typeof value === "string" ? value.trim() : "");

// POST /api/contact (Public)
export const createMessage = async (req, res, next) => {
  try {
    const body = req.body ?? {};

    // honeypot: মানুষ এই লুকানো ঘর পূরণ করে না, বট করে
    if (clean(body.website)) {
      return res.status(201).json({ success: true, message: "Message sent" });
    }

    const name = clean(body.name);
    const email = clean(body.email).toLowerCase();
    const subject = clean(body.subject);
    const message = clean(body.message);

    const errors = [];
    if (name.length < 2 || name.length > 80) {
      errors.push("Name must be between 2 and 80 characters");
    }
    if (!EMAIL_REGEX.test(email) || email.length > 120) {
      errors.push("Enter a valid email address");
    }
    if (subject.length > 120) errors.push("Subject must be at most 120 characters");
    if (message.length < 10 || message.length > 1000) {
      errors.push("Message must be between 10 and 1000 characters");
    }
    if (errors.length > 0) {
      return res
        .status(400)
        .json({ success: false, message: "Validation failed", errors });
    }

    const { messages } = await getCollections();

    // সহজ সুরক্ষা: একই IP থেকে ঘণ্টায় সর্বোচ্চ ৫টা বার্তা
    const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "")
      .split(",")[0]
      .trim();
    const recent = await messages.countDocuments({
      ip,
      createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) },
    });
    if (recent >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many messages. Please try again later.",
      });
    }

    await messages.insertOne({ name, email, subject, message, ip, createdAt: new Date() });

    res.status(201).json({ success: true, message: "Message sent" });
  } catch (error) {
    next(error);
  }
};