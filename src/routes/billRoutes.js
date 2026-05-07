const express = require("express");
const router = express.Router();
const {
  createBill,
  getBills,
  updateBillStatus,
} = require("../controllers/billController");
const { protect } = require("../middlewares/authMiddleware");

// @route   POST /api/bills
// This route is protected, meaning a user must be logged in to create a bill.
router.post("/", protect, createBill);

// @route   GET /api/bills
// This route is also protected and returns a paginated list of bills.
router.get("/", protect, getBills);

// @route   PATCH /api/bills/:id
// This protected route updates the status of a specific bill.
router.patch("/:id", protect, updateBillStatus);

module.exports = router;
