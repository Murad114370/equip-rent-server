import { createRemoteJWKSet, jwtVerify } from "jose";
import { getCollections } from "../config/db.js";

const VALID_ROLES = ["customer", "owner", "admin"];

let jwks = null;

const getBaseUrl = () => (process.env.BETTER_AUTH_URL || "").replace(/\/$/, "");

const getJwks = () => {
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${getBaseUrl()}/api/auth/jwks`));
  }
  return jwks;
};

const unauthorized = (res, message) =>
  res.status(401).json({ success: false, message });

export const verifyToken = async (req, res, next) => {
  const baseUrl = getBaseUrl();
  if (!baseUrl) {
    console.error("BETTER_AUTH_URL is not defined");
    return res
      .status(500)
      .json({ success: false, message: "Server auth configuration error" });
  }

  const [scheme, token] = (req.headers.authorization || "").split(" ");
  if (scheme !== "Bearer" || !token) {
    return unauthorized(res, "Authorization token is missing");
  }

  try {
    const { payload } = await jwtVerify(token, getJwks(), { issuer: baseUrl });

    const email = String(payload.email || "").toLowerCase();
    if (!email) return unauthorized(res, "Invalid token payload");

    // role সবসময় ডাটাবেস থেকে: টোকেনের পুরনো role বিশ্বাস করি না
    const { users } = await getCollections();
    const user = await users.findOne(
      { email },
      { projection: { name: 1, email: 1, image: 1, role: 1 } }
    );
    if (!user) return unauthorized(res, "User not found");

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      image: user.image ?? null,
      role: VALID_ROLES.includes(user.role) ? user.role : "customer",
    };

    next();
  } catch (error) {
    const isTokenProblem =
      typeof error?.code === "string" &&
      /^ERR_(JWT|JWS|JWKS_NO_MATCHING_KEY)/.test(error.code);

    if (isTokenProblem) {
      return unauthorized(res, "Invalid or expired token");
    }
    next(error);
  }
};