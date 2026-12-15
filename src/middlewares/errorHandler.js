// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  const isCorsError = err.message === "Not allowed by CORS";
  const status = err.status || (isCorsError ? 403 : 500);

  console.error(`[${req.method} ${req.originalUrl}]`, err);

  res.status(status).json({
    success: false,
    message: status === 500 ? "Internal server error" : err.message,
  });
};