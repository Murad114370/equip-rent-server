import express from "express";
import cors from "cors";
import routes from "./routes/index.js";
import { notFound } from "./middlewares/notFound.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { handleStripeWebhook } from "./controllers/payments.controller.js";


const app = express();

const allowedOrigins = (process.env.CLIENT_URLS || "http://localhost:3000")
  .split(",")
  .map((url) => url.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // origin না থাকলে (server-to-server, curl, Postman) অনুমতি দিই
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json" }),
  handleStripeWebhook
);

app.use(express.json());

app.get("/", (req, res) => {
  res.json({ success: true, message: "EquipRent API is running" });
});

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

export default app;