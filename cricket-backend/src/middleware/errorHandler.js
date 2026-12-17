
const errorHandler = (err, req, res, next) => {

  if (res.headersSent) {
    return next(err);
  }

  // 1. Mongoose validation error

  if (err.name === "ValidationError") {

    const errors = {};

    for (const [field, error] of Object.entries(err.errors)) {
      errors[field] = error.message;
    }

    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors
    });
  }

  // 2. Invalid data type or ObjectId

  if (err.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: `Invalid value for ${err.path}`
    });
  }

  // 3. Duplicate unique index violation

  if (err.code === 11000) {

    const fields = Object.keys(
      err.keyPattern || err.keyValue || {}
    );

    return res.status(409).json({
      success: false,
      message: "Duplicate record already exists",
      fields
    });
  }

  // 4. Invalid JSON request body

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body"
    });
  }

  // 5. Request payload too large

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request payload is too large"
    });
  }

  // 6. Unexpected internal error

  console.error("Unexpected server error:", err.message);

  return res.status(500).json({
    success: false,
    message: "Internal Server Error"
  });
};

module.exports = errorHandler;
