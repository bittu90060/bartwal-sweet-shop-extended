import express from "express";
import mongoose from "mongoose";

import { Product } from "../models/index.js";

import {
  PRODUCT_FILTERS,
} from "../constants/product.js";

import {
  fail,
  ok,
  asyncHandler,
} from "./routeUtils.js";

const r = express.Router();

// ========================================
// VALIDATE TEXT FILTER
// ========================================

function readText(
  value,
  name,
  maxLength = PRODUCT_FILTERS.MAX_FILTER_LENGTH
) {
  if (value === undefined) {
    return "";
  }

  if (
    typeof value !== "string" ||
    value.length > maxLength
  ) {
    throw fail(
      400,
      `Invalid ${name}`
    );
  }

  return value.trim();
}

// ========================================
// VALIDATE PRICE
// ========================================

function readPrice(value) {
  if (
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  if (
    typeof value !== "string" ||
    !value.trim()
  ) {
    throw fail(
      400,
      "Invalid price range"
    );
  }

  const price = Number(value);

  if (
    !Number.isFinite(price) ||
    price < PRODUCT_FILTERS.MIN_PRICE
  ) {
    throw fail(
      400,
      "Invalid price range"
    );
  }

  return price;
}

// ========================================
// VALIDATE BOOLEAN FILTER
// ========================================

function readBoolean(value, name) {
  if (
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  if (value === "true") return true;

  if (value === "false") return false;

  throw fail(
    400,
    `Invalid ${name} filter`
  );
}

// ========================================
// VALIDATE ALLERGEN FILTERS
// ========================================

function readAllergens(value) {
  if (
    value === undefined ||
    value === ""
  ) {
    return [];
  }

  const values = Array.isArray(value)
    ? value
    : [value];

  if (
    values.length >
      PRODUCT_FILTERS.MAX_ALLERGENS ||
    values.some(
      (item) =>
        typeof item !== "string" ||
        item.length >
          PRODUCT_FILTERS.MAX_FILTER_LENGTH
    )
  ) {
    throw fail(
      400,
      "Invalid allergen filters"
    );
  }

  const allergens = [
    ...new Set(
      values
        .flatMap((item) => item.split(","))
        .map((item) => item.trim())
        .filter(Boolean)
    ),
  ];

  if (
    allergens.length >
    PRODUCT_FILTERS.MAX_ALLERGENS
  ) {
    throw fail(
      400,
      "Too many allergen filters"
    );
  }

  return allergens;
}

// ========================================
// VALIDATE PAGE NUMBER
// ========================================

function readPage(value) {
  if (
    value === undefined ||
    value === ""
  ) {
    return 1;
  }

  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value)
  ) {
    throw fail(
      400,
      "Invalid page number"
    );
  }

  const page = Number(value);

  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > PRODUCT_FILTERS.MAX_PAGE
  ) {
    throw fail(
      400,
      "Invalid page number"
    );
  }

  return page;
}

// ========================================
// PRODUCT SORTING
// ========================================

function getSort(value) {
  const SORT = PRODUCT_FILTERS.SORT;

  switch (value) {
    case SORT.PRICE_LOW:

      return {
        _priceMissing: 1,
        priceFrom: 1,
        _id: 1,
      };

    case SORT.PRICE_HIGH:

      return {
        _priceMissing: 1,
        priceFrom: -1,
        _id: 1,
      };

    case SORT.NAME_ASC:

      return {
        name: 1,
        _id: 1,
      };

    case SORT.NAME_DESC:

      return {
        name: -1,
        _id: 1,
      };

    case undefined:
    case "":
    case "-createdAt":
    case SORT.NEWEST:

      return {
        createdAt: -1,
        _id: -1,
      };

    default:

      throw fail(
        400,
        "Invalid sorting option"
      );
  }
}

// ========================================
// GET PRODUCTS WITH ADVANCED FILTERS
// ========================================

r.get(
  "/products",

  asyncHandler(async (req, res) => {
    const query = {};

    // ========================================
    // PRODUCT SEARCH
    // ========================================

    const search = readText(
      req.query.search,

      "search",

      PRODUCT_FILTERS.MAX_SEARCH_LENGTH
    );

    if (search) {
      query.$text = {
        $search: search,
      };
    }

    // ========================================
    // CATEGORY FILTER
    // ========================================

    const category = readText(
      req.query.category,
      "category"
    );

    if (category) {
      if (
        !/^[a-f0-9]{24}$/i.test(category)
      ) {
        throw fail(
          400,
          "Invalid category ID"
        );
      }

      query.category =
        new mongoose.Types.ObjectId(
          category
        );
    }

    // ========================================
    // INDIAN STATE FILTER
    // ========================================

    const origin = readText(
      req.query.origin,
      "origin state"
    );

    if (origin) {
      query.origin = origin;
    }

    // ========================================
    // VEGETARIAN FILTER
    // ========================================

    const veg = readBoolean(
      req.query.veg,
      "vegetarian"
    );

    if (veg !== null) {
      query.veg = veg;
    }

    // ========================================
    // SUGAR FREE FILTER
    // ========================================

    const sugarFree = readBoolean(
      req.query.sugarFree,
      "sugar-free"
    );

    if (sugarFree !== null) {
      query.sugarFree = sugarFree;
    }

    // ========================================
    // MULTIPLE ALLERGEN EXCLUSION
    // ========================================

    const allergens = readAllergens(
      req.query.allergen
    );

    if (allergens.length) {
      query.allergens = {
        $nin: allergens,
      };
    }

    // ========================================
    // PRICE RANGE FILTER
    // ========================================

    const min = readPrice(
      req.query.min
    );

    const max = readPrice(
      req.query.max
    );

    if (
      min !== null &&
      max !== null &&
      max < min
    ) {
      throw fail(
        400,
        "Maximum price must be greater than or equal to minimum price"
      );
    }

    if (
      min !== null ||
      max !== null
    ) {
      const priceFilter = {};

      if (min !== null) {
        priceFilter.$gte = min;
      }

      if (max !== null) {
        priceFilter.$lte = max;
      }

      // Match price on the same variant

      query.variants = {
        $elemMatch: {
          price: priceFilter,
        },
      };
    }

    // ========================================
    // PAGINATION
    // ========================================

    const page = readPage(
      req.query.page
    );

    const limit =
      PRODUCT_FILTERS.PAGE_SIZE;

    const skip = (page - 1) * limit;

    // ========================================
    // SORTING
    // ========================================

    const sort = getSort(
      req.query.sort
    );

    // ========================================
    // FILTER MATCHING VARIANT PRICES
    // ========================================

    const priceConditions = [
      {
        $isNumber: "$$variant.price",
      },

      {
        $gte: [
          "$$variant.price",
          PRODUCT_FILTERS.MIN_PRICE,
        ],
      },
    ];

    if (min !== null) {
      priceConditions.push({
        $gte: [
          "$$variant.price",
          min,
        ],
      });
    }

    if (max !== null) {
      priceConditions.push({
        $lte: [
          "$$variant.price",
          max,
        ],
      });
    }

    // ========================================
    // PRODUCT AGGREGATION
    // ========================================

    const pipeline = [
      {
        $match: query,
      },

      {
        $addFields: {
          priceFrom: {
            $min: {
              $map: {
                input: {
                  $filter: {
                    input: {
                      $ifNull: [
                        "$variants",
                        [],
                      ],
                    },

                    as: "variant",

                    cond: {
                      $and: priceConditions,
                    },
                  },
                },

                as: "variant",

                in: "$$variant.price",
              },
            },
          },
        },
      },

      {
        $addFields: {
          _priceMissing: {
            $cond: [
              {
                $eq: [
                  "$priceFrom",
                  null,
                ],
              },

              1,

              0,
            ],
          },
        },
      },

      {
        $sort: sort,
      },

      {
        $skip: skip,
      },

      {
        $limit: limit,
      },

      {
        $project: {
          _priceMissing: 0,
        },
      },
    ];

    // ========================================
    // FETCH DATA FROM DATABASE
    // ========================================

    const [
      items,
      total,
      origins,
      availableAllergens,
    ] = await Promise.all([
      Product.aggregate(pipeline),

      Product.countDocuments(query),

      Product.distinct("origin"),

      Product.distinct("allergens"),
    ]);

    // ========================================
    // DYNAMIC FILTER OPTIONS
    // ========================================

    const cleanOptions = (values) =>
      values
        .filter(
          (value) =>
            typeof value === "string" &&
            value.trim()
        )
        .sort((a, b) =>
          a.localeCompare(b)
        );

    const totalPages = Math.ceil(
      total / limit
    );

    // ========================================
    // STANDARD API RESPONSE
    // ========================================

    return ok(res, {
      items,

      total,

      page,

      limit,

      totalPages,

      hasNextPage: page < totalPages,

      hasPrevPage: page > 1,

      filters: {
        origins: cleanOptions(origins),

        allergens: cleanOptions(
          availableAllergens
        ),
      },
    });
  })
);

// ========================================
// GET SINGLE PRODUCT DETAILS
// ========================================

r.get(
  "/products/:slug",

  asyncHandler(async (req, res) => {
    const product = await Product.findOne({
      slug: req.params.slug,
    }).lean();

    if (!product) {
      throw fail(
        404,
        "Product not found"
      );
    }

    return ok(res, product);
  })
);

export default r;