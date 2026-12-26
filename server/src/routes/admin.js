import express from "express";
import mongoose from "mongoose";
import {
  Category,
  Branch,
  Product,
  Inventory,
  Page,
  Order,
  User,
  Review,
  Session,
} from "../models/index.js";
import { ROLES, STATUS } from "../constants/index.js";
import { fail, ok, asyncHandler } from "./routeUtils.js";
import { protect, staff, admin } from "./authAccess.js";
import { advanceOrderStatus } from "../services/orderStatus.service.js";
import {
  createReconciliationReport,
} from "../services/reconciliation.service.js";

const r = express.Router();

// ========================================
// ADMIN RESOURCES
// ========================================

const resources = {
  categories: Category,

  branches: Branch,

  products: Product,

  inventory: Inventory,

  pages: Page,
};

// ========================================
// ADMIN GET, CREATE AND UPDATE
// ========================================

for (const [name, Model] of Object.entries(resources)) {
  // GET RECORDS

  r.get(
    "/admin/" + name,

    protect,

    staff,

    asyncHandler(async (req, res) => {
      const manager = req.user.role === ROLES.MANAGER;

      if (manager && (name !== "inventory" || !req.user.branch)) {
        throw fail(403, "Forbidden");
      }

      const query = manager
        ? {
            branch: req.user.branch,
          }
        : {};

      let dbQuery = Model.find(query).limit(500);

      if (name === "products") {
        dbQuery = dbQuery.populate("category", "name slug");
      }

      if (name === "inventory") {
        dbQuery = dbQuery
          .populate("product", "name slug image variants")
          .populate("branch", "name");
      }

      const data = await dbQuery;

      return ok(res, data);
    }),
  );

  // CREATE RECORD

  r.post(
    "/admin/" + name,

    protect,

    admin,

    asyncHandler(async (req, res) => {
      const data = await Model.create(req.body);

      return ok(res, data);
    }),
  );

  // UPDATE RECORD

  r.put(
    "/admin/" + name + "/:id",

    protect,

    admin,

    asyncHandler(async (req, res) => {
      const document = await Model.findById(req.params.id);

      if (!document) {
        throw fail(404, "Not found");
      }

      document.set(req.body);

      await document.save();

      return ok(res, document);
    }),
  );
}

// ========================================
// ADMIN GET ORDERS
// ========================================

r.get(
  "/admin/orders",

  protect,

  staff,

  asyncHandler(async (req, res) => {
    const manager = req.user.role === ROLES.MANAGER;

    if (manager && !req.user.branch) {
      throw fail(403, "Forbidden");
    }

    const query = manager
      ? {
          branch: req.user.branch,
        }
      : {};

    const orders = await Order.find(query).sort("-createdAt").limit(500);

    return ok(res, orders);
  }),
);

// ========================================
// ADMIN UPDATE ORDER STATUS
// ========================================

// ========================================
// ADMIN UPDATE ORDER STATUS
// ========================================

r.patch(
  "/admin/orders/:id",

  protect,

  staff,

  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { status } = req.body || {};

    // Validate requested status

    if (
      typeof status !== "string" ||
      !Object.values(STATUS).includes(
        status
      )
    ) {
      throw fail(
        400,
        "Invalid order status"
      );
    }

    // Advance order using shared service

    const order =
      await advanceOrderStatus({
        orderId: id,

        user: req.user,

        nextStatus: status,
      });

    return ok(res, order);
  })
);
// ========================================
// ADMIN GET USERS
// ========================================

r.get(
  "/admin/users",

  protect,

  admin,

  asyncHandler(async (req, res) => {
    const users = await User.find()
      .select("name email role branch verified")
      .limit(500);

    return ok(res, users);
  }),
);

// ========================================
// ADMIN DELETE RECORD
// ========================================

r.delete(
  "/admin/:resource/:id",

  protect,

  admin,

  asyncHandler(async (req, res) => {
    const { resource, id } = req.params;

    if (!Object.hasOwn(resources, resource)) {
      throw fail(400, "Invalid resource");
    }

    const Model = resources[resource];

    if (!mongoose.isValidObjectId(id)) {
      throw fail(400, "Invalid record ID");
    }

    const record = await Model.findById(id);

    if (!record) {
      throw fail(404, "Record not found");
    }

    // Category dependency check

    if (resource === "categories") {
      const used = await Product.exists({
        category: id,
      });

      if (used) {
        throw fail(409, "This category contains products.");
      }
    }

    // Product dependency check

    if (resource === "products") {
      const stock = await Inventory.exists({
        product: id,
      });

      const order = await Order.exists({
        "items.product": record._id,
      });

      const review = await Review.exists({
        product: id,
      });

      if (stock || order || review) {
        throw fail(409, "Product is linked to inventory, orders or reviews.");
      }
    }

    // Branch dependency check

    if (resource === "branches") {
      const stock = await Inventory.exists({
        branch: id,
      });

      const order = await Order.exists({
        branch: id,
      });

      const manager = await User.exists({
        branch: id,
      });

      if (stock || order || manager) {
        throw fail(409, "Branch is linked to inventory, orders or staff.");
      }
    }

    // Inventory dependency check

    if (resource === "inventory") {
      const pendingOrder = await Order.exists({
        branch: record.branch,

        status: {
          $nin: ["delivered", "cancelled", "refunded"],
        },

        items: {
          $elemMatch: {
            product: record.product,

            sku: record.sku,
          },
        },
      });

      if (pendingOrder) {
        throw fail(409, "Inventory is linked to an unfinished order.");
      }
    }

    await Model.deleteOne({
      _id: id,
    });

    return ok(res, {
      message: "Record deleted successfully",

      id,
    });
  }),
);

// ========================================
// ADMIN UPDATE USER ROLE
// ========================================

r.patch(
  "/admin/users/:id/role",

  protect,

  admin,

  asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { role, branch } = req.body || {};

    // Validate target user ID

    if (!/^[a-f0-9]{24}$/i.test(id)) {
      throw fail(400, "Invalid user ID");
    }

    // Only customer and branch manager
    // roles may be assigned using this route

    if (![ROLES.CUSTOMER, ROLES.MANAGER].includes(role)) {
      throw fail(400, "Invalid role assignment");
    }

    // Prevent admin from changing own role

    if (id === String(req.user.id)) {
      throw fail(403, "You cannot change your own role");
    }

    // Manager requires a branch

    if (
      role === ROLES.MANAGER &&
      (typeof branch !== "string" || !/^[a-f0-9]{24}$/i.test(branch))
    ) {
      throw fail(400, "Please select a valid branch");
    }

    let updatedUser;

    // ========================================
    // TRANSACTION
    // ========================================

    await mongoose.connection.transaction(async (session) => {
      const user = await User.findById(id).select("+password").session(session);

      if (!user) {
        throw fail(404, "User not found");
      }

      // Protect administrator accounts

      if (user.role === ROLES.ADMIN) {
        throw fail(403, "Administrator roles cannot be modified");
      }

      if (!user.verified) {
        throw fail(409, "User must verify their email first");
      }

      let selectedBranch = null;

      // ====================================
      // BRANCH MANAGER VALIDATION
      // ====================================

      if (role === ROLES.MANAGER) {
        if (!user.password) {
          throw fail(
            409,
            "User must set a password before becoming a branch manager",
          );
        }

        selectedBranch = await Branch.findOne({
          _id: branch,

          active: true,
        }).session(session);

        if (!selectedBranch) {
          throw fail(400, "Active branch not found");
        }
      }

      // Prevent unnecessary session revocation
      // if no permissions actually changed

      const existingBranch = user.branch ? String(user.branch) : null;

      const nextBranch = selectedBranch ? String(selectedBranch._id) : null;

      if (user.role === role && existingBranch === nextBranch) {
        updatedUser = {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          branch: user.branch,
          verified: user.verified,
        };

        return;
      }

      // ====================================
      // UPDATE ROLE AND BRANCH
      // ====================================

      const updates = {
        $set: {
          role,

          roleChangedAt: new Date(),

          roleChangedBy: req.user.id,
        },

        $inc: {
          authVersion: 1,
        },
      };

      if (selectedBranch) {
        updates.$set.branch = selectedBranch._id;
      } else {
        updates.$unset = {
          branch: 1,
        };
      }

      updatedUser = await User.findOneAndUpdate(
        {
          _id: user._id,

          role: user.role,

          verified: true,
        },

        updates,

        {
          returnDocument: "after",

          session,

          runValidators: true,
        },
      ).select("name email role branch verified");

      if (!updatedUser) {
        throw fail(409, "User permissions changed. Try again.");
      }

      // Revoke existing refresh sessions

      await Session.deleteMany(
        {
          user: user._id,
        },

        {
          session,
        },
      );
    });

    return ok(res, updatedUser);
  }),
);

// ========================================
// ADVANCED DASHBOARD STATISTICS
// ========================================

r.get(
  "/admin/dashboard",

  protect,

  staff,

  asyncHandler(async (req, res) => {
    const isAdmin = req.user.role === ROLES.ADMIN;

    const isManager = req.user.role === ROLES.MANAGER;

    if (!isAdmin && !isManager) {
      throw fail(403, "Forbidden");
    }

    // Branch-level authorization

    const scope = {};

    if (isManager) {
      if (!req.user.branch || !mongoose.isValidObjectId(req.user.branch)) {
        throw fail(403, "Branch assignment required");
      }

      scope.branch = new mongoose.Types.ObjectId(String(req.user.branch));
    }

    // Paid order statuses

    const paidStatuses = [
      STATUS.PAID,
      STATUS.PACKING,
      STATUS.OUT,
      STATUS.DELIVERED,
    ];

    const paidFilter = {
      status: { $in: paidStatuses },
      paidAt: { $type: "date" },
    };

    // Last seven calendar days in India

    const indiaOffset = 330 * 60 * 1000;

    const today = new Date(Date.now() + indiaOffset).toISOString().slice(0, 10);

    const firstDay = new Date(`${today}T00:00:00.000Z`);

    firstDay.setUTCDate(firstDay.getUTCDate() - 6);

    const startDate = new Date(firstDay.getTime() - indiaOffset);

    const branchQuery = isManager ? { _id: scope.branch } : {};

    // ====================================
    // LOAD STATISTICS
    // ====================================

    const [
      totalOrders,
      pendingOrders,
      deliveredOrders,
      paidSummary,
      customerCount,
      totalProducts,
      inventorySummary,
      sales,
      branches,
      branchSales,
      recentOrders,
    ] = await Promise.all([
      Order.countDocuments(scope),

      Order.countDocuments({
        ...scope,
        status: STATUS.PENDING,
      }),

      Order.countDocuments({
        ...scope,
        status: STATUS.DELIVERED,
      }),

      // Recorded paid order totals

      Order.aggregate([
        {
          $match: {
            ...scope,
            ...paidFilter,
          },
        },
        {
          $group: {
            _id: null,
            revenue: { $sum: "$total" },
            paidOrders: { $sum: 1 },
          },
        },
      ]),

      // Admin: all verified customers
      // Manager: unique ordering users of own branch

      isAdmin
        ? User.countDocuments({
            role: ROLES.CUSTOMER,
            verified: true,
          })
        : Order.aggregate([
            {
              $match: {
                ...scope,
                user: { $type: "objectId" },
              },
            },
            {
              $group: {
                _id: "$user",
              },
            },
            {
              $count: "total",
            },
          ]).then((result) => result[0]?.total || 0),

      // Total catalog or branch inventory products

      isAdmin
        ? Product.countDocuments()
        : Inventory.aggregate([
            { $match: scope },
            { $group: { _id: "$product" } },
            { $count: "total" },
          ]).then((result) => result[0]?.total || 0),

      // Inventory statistics

      Inventory.aggregate([
        { $match: scope },

        {
          $group: {
            _id: null,

            records: { $sum: 1 },

            totalStock: { $sum: "$stock" },

            lowStock: {
              $sum: {
                $cond: [
                  {
                    $and: [{ $gt: ["$stock", 0] }, { $lte: ["$stock", 10] }],
                  },
                  1,
                  0,
                ],
              },
            },

            outOfStock: {
              $sum: {
                $cond: [{ $eq: ["$stock", 0] }, 1, 0],
              },
            },
          },
        },
      ]),

      // Last seven days paid sales

      Order.aggregate([
        {
          $match: {
            ...scope,
            ...paidFilter,
            paidAt: {
              $type: "date",
              $gte: startDate,
              $lte: new Date(),
            },
          },
        },

        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$paidAt",
                timezone: "Asia/Kolkata",
              },
            },

            revenue: { $sum: "$total" },

            orders: { $sum: 1 },
          },
        },

        { $sort: { _id: 1 } },
      ]),

      // Visible branches

      Branch.find(branchQuery).select("name active").sort("name").lean(),

      // Branch-wise paid sales

      Order.aggregate([
        {
          $match: {
            ...scope,
            ...paidFilter,
          },
        },

        {
          $group: {
            _id: "$branch",

            revenue: { $sum: "$total" },

            orders: { $sum: 1 },
          },
        },
      ]),

      // Recent orders (no private payment details)

      Order.find(scope)
        .select("_id branch total status createdAt")
        .sort("-createdAt")
        .limit(6)
        .lean(),
    ]);

    // Fill days with no sales

    const salesByDate = new Map(sales.map((item) => [item._id, item]));

    const salesChart = Array.from(
      { length: 7 },

      (_, index) => {
        const date = new Date(firstDay);

        date.setUTCDate(date.getUTCDate() + index);

        const key = date.toISOString().slice(0, 10);

        return {
          date: key,

          revenue: salesByDate.get(key)?.revenue || 0,

          orders: salesByDate.get(key)?.orders || 0,
        };
      },
    );

    const salesByBranch = new Map(
      branchSales.map((item) => [String(item._id), item]),
    );

    const branchNames = new Map(
      branches.map((branch) => [String(branch._id), branch.name]),
    );

    const performance = branches.map((branch) => ({
      _id: branch._id,

      name: branch.name,

      active: branch.active,

      revenue: salesByBranch.get(String(branch._id))?.revenue || 0,

      orders: salesByBranch.get(String(branch._id))?.orders || 0,
    }));

    // ====================================
    // RESPONSE
    // ====================================

    return ok(res, {
      scope: isAdmin ? "all" : "branch",

      branch: isManager ? String(scope.branch) : null,

      summary: {
        revenue: paidSummary[0]?.revenue || 0,

        paidOrders: paidSummary[0]?.paidOrders || 0,

        totalOrders,
        pendingOrders,
        deliveredOrders,
        totalCustomers: customerCount,
        totalProducts,

        totalBranches: branches.length,

        inventoryRecords: inventorySummary[0]?.records || 0,

        totalStock: inventorySummary[0]?.totalStock || 0,

        lowStock: inventorySummary[0]?.lowStock || 0,

        outOfStock: inventorySummary[0]?.outOfStock || 0,
      },

      salesChart,

      branchPerformance: performance,

      recentOrders: recentOrders.map((order) => ({
        ...order,

        branchName: branchNames.get(String(order.branch)) || "Unknown branch",
      })),
    });
  }),
);


// ========================================
// ADMIN PAYMENT RECONCILIATION
// ========================================

r.get(
  "/admin/reconciliation",

  protect,

  admin,

  asyncHandler(async (req, res) => {
    const limit = 500;

    const orders = await Order.find({})
      .select(
        "_id total status paymentId paidAt paymentReview.paymentId"
      )
      .sort("-createdAt")
      .limit(limit + 1)
      .lean();

    const truncated = orders.length > limit;

    const report = createReconciliationReport(
      orders.slice(0, limit)
    );

    const summary = {
      total: report.length,
      confirmed: 0,
      pending: 0,
      requires_review: 0,
      inconsistent: 0,
      cancelled: 0,
      invalid: 0,
    };

    for (const row of report) {
      summary[row.reconciliation]++;
    }

    res.set("Cache-Control", "no-store");

    return ok(res, {
      summary,
      report,
      truncated,
    });
  })
);

export default r;
