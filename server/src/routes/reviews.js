import express from "express";
import { Order, Review } from "../models/index.js";
import { STATUS } from "../constants/index.js";
import { fail, ok, asyncHandler } from "./routeUtils.js";
import { protect } from "./authAccess.js";

const r = express.Router();

// ========================================
// GET PRODUCT REVIEWS
// ========================================

r.get(
  "/products/:id/reviews",

  asyncHandler(async (req, res) => {
    const reviews = await Review.find({
      product: req.params.id,
    })
      .select(
        "rating comment createdAt"
      )
      .sort("-createdAt")
      .limit(50);

    return ok(res, reviews);
  })
);

// ========================================
// CREATE PRODUCT REVIEW
// ========================================

r.post(
  "/products/:id/reviews",

  protect,

  asyncHandler(async (req, res) => {
    const {
      rating,
      comment,
    } = req.body || {};

    if (
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5 ||
      typeof comment !== "string" ||
      comment.length > 1000
    ) {
      throw fail(400, "Invalid review");
    }

    const purchased =
      await Order.exists({
        user: req.user.id,

        status: STATUS.DELIVERED,

        "items.product": req.params.id,
      });

    if (!purchased) {
      throw fail(
        403,
        "Delivered purchase required"
      );
    }

    const review =
      await Review.findOneAndUpdate(
        {
          user: req.user.id,

          product: req.params.id,
        },

        {
          $set: {
            rating,

            comment: comment.trim(),
          },
        },

        {
          upsert: true,

          returnDocument: "after",

          runValidators: true,
        }
      );

    return ok(res, review);
  })
);


export default r;
