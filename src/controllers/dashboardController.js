const Bill = require("../models/Bill");
const mongoose = require("mongoose");

// @desc    Get dashboard statistics for the logged-in user
// @route   GET /api/dashboard
// @access  Private
const getDashboardStats = async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user.id);

    const pipeline = [
      // Stage 1: Filter bills to only those owned by the logged-in user.
      // This is the most important stage for performance and security.
      {
        $match: { user: userId },
      },
      // Stage 2: Use $facet to run multiple aggregation pipelines in parallel.
      {
        $facet: {
          // Pipeline 1: Calculate total invoices
          totalInvoices: [{ $count: "count" }],

          // Pipeline 2: Calculate revenue and pending amounts
          revenueAndPending: [
            {
              $group: {
                _id: "$status", // Group by 'paid' or 'unpaid'
                totalAmount: { $sum: "$total" }, // Sum the total for each group
              },
            },
          ],

          // Pipeline 3: Get the list of unpaid invoices
          unpaidInvoices: [
            { $match: { status: "unpaid" } },
            { $sort: { date: -1 } }, // Show the most recent unpaid invoices first
            {
              $lookup: {
                from: "clients",
                localField: "client",
                foreignField: "_id",
                as: "clientInfo",
              },
            },
            { $unwind: "$clientInfo" },
            {
              $project: {
                invoiceNumber: 1,
                clientName: "$clientInfo.name",
                total: 1,
                date: 1,
                status: 1,
              },
            },
          ],
        },
      },
    ];

    const results = await Bill.aggregate(pipeline);

    // Process the faceted results to create a clean response object
    const stats = results[0];
    const totalInvoices = stats.totalInvoices[0]
      ? stats.totalInvoices[0].count
      : 0;

    let revenue = 0;
    let pending = 0;
    stats.revenueAndPending.forEach((item) => {
      if (item._id === "paid") {
        revenue = item.totalAmount;
      } else if (item._id === "unpaid") {
        pending = item.totalAmount;
      }
    });

    const unpaidInvoices = stats.unpaidInvoices;

    res.status(200).json({
      totalInvoices,
      revenue,
      pending,
      unpaidInvoices,
    });
  } catch (error) {
    console.error("Error fetching dashboard stats:", error);
    res
      .status(500)
      .json({ message: "Server error while fetching dashboard stats" });
  }
};

module.exports = {
  getDashboardStats,
};
