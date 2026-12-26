import express from "express";

import cloudinary from "../config/cloudinary.js";

import upload from "../middlewares/upload.js";

import {
  fail,
  ok,
  asyncHandler,
} from "./routeUtils.js";

import {
  protect,
  admin,
} from "./authAccess.js";

import {
  createManagedPublicId,
} from "../services/imageLifecycle.js";

const r = express.Router();

// ========================================
// CLOUDINARY IMAGE UPLOAD
// ========================================

r.post(
  "/admin/upload-image",

  protect,

  admin,

  // MULTER UPLOAD

  (req, res, next) => {
    upload.single("image")(
      req,

      res,

      (error) => {
        if (error) {
          console.error(
            "Image upload rejected:",
            error.code || error.name
          );

          return next(
            fail(
              400,
              "Invalid file or upload size"
            )
          );
        }

        next();
      }
    );
  },

  asyncHandler(async (req, res) => {

    // ====================================
    // VALIDATE FILE
    // ====================================

    if (
      !req.file ||
      !req.file.buffer ||
      !req.file.size
    ) {
      throw fail(
        400,
        "Please select an image"
      );
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (
      !allowedTypes.includes(
        req.file.mimetype
      )
    ) {
      throw fail(
        400,
        "Only JPG, PNG and WEBP are supported"
      );
    }

    if (
      req.file.size >
      5 * 1024 * 1024
    ) {
      throw fail(
        400,
        "Image must not exceed 5 MB"
      );
    }

    // ====================================
    // GENERATE UNIQUE IMAGE ID
    // ====================================

    let publicId;

    try {
      publicId =
        createManagedPublicId();
    } catch (error) {
      console.error(
        "Image configuration error:",
        error.message
      );

      throw fail(
        503,
        "Image service not configured"
      );
    }

    // ====================================
    // UPLOAD IMAGE
    // ====================================

    try {
      const result = await new Promise(
        (resolve, reject) => {

          const stream =
            cloudinary.uploader.upload_stream(
              {
                public_id: publicId,

                resource_type: "image",

                type: "upload",

                overwrite: false,

                allowed_formats: [
                  "jpg",
                  "jpeg",
                  "png",
                  "webp",
                ],
              },

              (error, result) => {
                if (error) {
                  return reject(error);
                }

                resolve(result);
              }
            );

          stream.on("error", reject);

          stream.end(req.file.buffer);
        }
      );

      if (
        !result?.secure_url ||
        result.public_id !== publicId
      ) {
        throw new Error(
          "Unexpected Cloudinary response"
        );
      }

      console.log(
        "Cloudinary upload successful:",
        publicId
      );

      // ==================================
      // RESPONSE
      // ==================================

      return ok(res, {
        message:
          "Image uploaded successfully",

        url: result.secure_url,

        publicId: result.public_id,

        width: result.width,

        height: result.height,

        bytes: result.bytes,

        format: result.format,
      });

    } catch (error) {
      console.error(
        "Cloudinary upload failed:",
        error?.http_code ||
          error?.name
      );

      throw fail(
        502,
        "Cloudinary image upload failed"
      );
    }
  })
);

export default r;