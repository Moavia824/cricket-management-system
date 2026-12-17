
const asyncHandler = require("../utils/asyncHandler");

const {
  getDashboardData
} = require("../services/dashboardService");

const getDashboard = asyncHandler(async (req, res) => {

  const rawLimit = req.query.limit ?? "10";

  const limit = Number(rawLimit);

  // Validate limit

  if (
    typeof rawLimit !== "string" ||
    !/^[0-9]+$/.test(rawLimit) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 50
  ) {
    return res.status(400).json({
      success: false,
      message: "Limit must be an integer between 1 and 50"
    });
  }

  // Fetch dashboard data

  const dashboard = await getDashboardData(limit);

  // Return response

  return res.status(200).json({
    success: true,
    data: dashboard
  });
});

module.exports = {
  getDashboard
};
