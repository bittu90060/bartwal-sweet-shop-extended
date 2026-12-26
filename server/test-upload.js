import "dotenv/config";
import cloudinary from "./src/config/cloudinary.js";
import { readFile } from "node:fs/promises";

async function testUpload() {
  try {
    const timestamp = Math.floor(Date.now() / 1000);

    const signature = cloudinary.utils.api_sign_request(
      { timestamp },
      process.env.CLOUDINARY_API_SECRET
    );

    const image = await readFile("../laddu.png");

    const form = new FormData();

    form.append(
      "file",
      new Blob([image], { type: "image/png" }),
      "laddu.png"
    );

    form.append("api_key", process.env.CLOUDINARY_API_KEY);
    form.append("timestamp", String(timestamp));
    form.append("signature", signature);

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      {
        method: "POST",
        body: form,
      }
    );

    console.log("HTTP Status:", response.status);
    console.log("Cloudinary Error:", response.headers.get("x-cld-error"));
    console.log("Request ID:", response.headers.get("x-request-id"));
    console.log("Response:", await response.text());

  } catch (error) {
    console.error("ERROR:", error.message);
  }
}

testUpload();