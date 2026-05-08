const Bill = require("../models/Bill");
const Client = require("../models/Client");

// @desc    Create a new bill
// @route   POST /api/bills
// @access  Private
const createBill = async (req, res) => {
  try {
    // Destructure the client and bill details from the request body
    const {
      client: clientName,
      company,
      gstnum,
      email,
      phone,
      date,
      items,
      discount,
      status, // Read status from request body
    } = req.body;

    // Basic validation
    if (!clientName || !gstnum || !items || !date) {
      return res.status(400).json({
        message: "Please provide client name, gstnum, items, and date",
      });
    }

    // --- 1. Find and Update/Create Client (Upsert) ---
    // This is an atomic operation that finds a client by GST number and updates them.
    // If the client doesn't exist, `upsert: true` creates a new one.
    const client = await Client.findOneAndUpdate(
      { gstNumber: gstnum },
      {
        $set: {
          name: clientName,
          company: company,
          gstNumber: gstnum,
          email: email,
          phone: phone,
        },
      },
      {
        new: true, // Return the updated document
        upsert: true, // Create the document if it doesn't exist
      },
    );

    // --- 2. Calculate Bill Totals on the Backend ---
    // It's a security best practice to calculate financial data on the server
    // rather than trusting the client-side request.
    const subtotal = items.reduce(
      (acc, item) => acc + item.qty * item.price,
      0,
    );
    const gstAmount = subtotal * 0.18; // Assuming a fixed 18% GST
    const total = subtotal + gstAmount - (discount || 0);
    const invoiceNumber = `INV-${Date.now()}`;

    // --- 3. Create the New Bill ---
    const newBill = await Bill.create({
      invoiceNumber,
      client: client._id, // Link to the client document
      user: req.user.id, // Link to the logged-in user (from 'protect' middleware)
      date,
      status, // Use the provided status
      items,
      subtotal, // Use the securely calculated subtotal
      gstAmount, // Use the securely calculated GST
      discount,
      total, // Use the securely calculated total
    });

    // --- 4. Update the Client's list of bills ---
    client.bills.push(newBill._id);
    await client.save();

    // Respond with the newly created bill, populating client info
    const populatedBill = await Bill.findById(newBill._id).populate(
      "client",
      "name company gstNumber email phone",
    );

    res.status(201).json(populatedBill);
  } catch (error) {
    res.status(500).json({
      message: "Server error while creating bill",
      error: error.message,
    });
  }
};

// @desc    Get all bills for the logged-in user (paginated)
// @route   GET /api/bills
// @access  Private
const getBills = async (req, res) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    // Find bills created by the currently logged-in user
    const bills = await Bill.find({ user: req.user.id })
      .sort({ createdAt: -1 }) // Sort by most recent
      .skip(skip)
      .limit(limit)
      .populate("client", "name company gstNumber email phone"); // Populate client details

    // Get the total count of documents for pagination info
    const totalBills = await Bill.countDocuments({ user: req.user.id });

    res.status(200).json({
      bills,
      currentPage: page,
      totalPages: Math.ceil(totalBills / limit),
      totalBills,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error while fetching bills" });
  }
};

// @desc    Update a bill's status
// @route   PATCH /api/bills/:id
// @access  Private
const updateBillStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const billId = req.params.id;

    // Basic validation
    if (!status || (status !== "paid" && status !== "unpaid")) {
      return res.status(400).json({
        message: "Please provide a valid status ('paid' or 'unpaid')",
      });
    }

    const bill = await Bill.findById(billId);

    // Check if the bill exists
    if (!bill) {
      return res.status(404).json({ message: "Bill not found" });
    }

    // Security Check: Ensure the bill belongs to the user trying to update it
    if (bill.user.toString() !== req.user.id) {
      return res.status(401).json({ message: "User not authorized" });
    }

    // Update the status and save the document
    bill.status = status;
    await bill.save();

    res.status(200).json(bill);
  } catch (error) {
    res
      .status(500)
      .json({ message: "Server error while updating bill status" });
  }
};

module.exports = {
  createBill,
  getBills,
  updateBillStatus,
};
