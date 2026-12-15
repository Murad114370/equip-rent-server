const authorizeRoles =
  (...allowedRoles) =>
  (req, res, next) => {
    if (!req.user) {
      return res
        .status(401)
        .json({ success: false, message: "Authentication required" });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: you do not have permission to access this resource",
      });
    }

    next();
  };

export const verifyRenter = authorizeRoles("customer");
export const verifyOwner = authorizeRoles("owner");
export const verifyAdmin = authorizeRoles("admin");