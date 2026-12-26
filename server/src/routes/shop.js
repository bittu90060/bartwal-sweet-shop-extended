import "dotenv/config";
import express from "express";

import authRoutes from "./auth.js";
import categoriesRoutes from "./categories.js";
import branchesRoutes from "./branches.js";
import pagesRoutes from "./pages.js";
import productsRoutes from "./products.js";
import quoteRoutes from "./quote.js";
import ordersRoutes from "./orders.js";
import reviewsRoutes from "./reviews.js";
import adminRoutes from "./admin.js";
import imageUploadRoutes from "./imageUpload.js";


const r = express.Router();

r.use(authRoutes);
r.use(categoriesRoutes);
r.use(branchesRoutes);
r.use(pagesRoutes);
r.use(productsRoutes);
r.use(quoteRoutes);
r.use(ordersRoutes);
r.use(reviewsRoutes);
r.use(adminRoutes);
r.use(imageUploadRoutes);


export default r;