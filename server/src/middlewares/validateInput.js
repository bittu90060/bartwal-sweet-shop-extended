const hasInvalidKeys = (value) => {
  if (!value || typeof value !== "object") {
    return false;
  }

  return Object.keys(value).some(
    (key) =>
      key.startsWith("$") ||
      key.includes(".") ||
      key === "__proto__" ||
      key === "constructor" ||
      key === "prototype" ||
      hasInvalidKeys(value[key])
  );
};

export function validateInput(req, res, next) {
  if (
    hasInvalidKeys(req.body) ||
    hasInvalidKeys(req.query)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid input",
    });
  }

  next();
}