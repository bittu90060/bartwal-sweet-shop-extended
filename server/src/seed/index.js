
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

import {
  Category,
  Branch,
  Product,
  Inventory,
  User,
} from "../models/index.js";

// Slug generator
const slug = (s) => s.toLowerCase().replaceAll(" ", "-");

const seedDatabase = async () => {
  try {
    // Environment validation
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing");
    }

    if (!adminEmail) {
      throw new Error("ADMIN_EMAIL is missing");
    }

    if (!adminPassword || adminPassword.length < 12) {
      throw new Error(
        "ADMIN_PASSWORD must contain at least 12 characters"
      );
    }

    // MongoDB connection
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB connected successfully");

    // =========================
    // CATEGORIES
    // =========================

    const categories = [
      "Laddu",
      "Barfi",
      "Milk sweets",
      "Bengali sweets",
      "Halwa",
      "Dry fruit",
      "Traditional",
      "Festival",
    ];

    const cats = [];

    for (const [position, name] of categories.entries()) {
      const category = await Category.findOneAndUpdate(
        { slug: slug(name) },
        {
          $set: {
            name,
            position,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
        }
      );

      cats.push(category);
    }

    console.log(`${cats.length} categories seeded`);

    // =========================
    // BRANCHES
    // =========================

    const branches = [];

    const branchData = [
      ["Dehradun", [78.0322, 30.3165]],
      ["Haridwar", [78.1642, 29.9457]],
    ];

    for (const [name, coordinates] of branchData) {
      const branch = await Branch.findOneAndUpdate(
        { name },
        {
          $setOnInsert: {
            name,
            location: {
              type: "Point",
              coordinates,
            },
            deliveryRadiusKm: 3,
            active: false,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
        }
      );

      branches.push(branch);
    }

    console.log(`${branches.length} branches seeded`);

    // =========================
    // SWEETS PRODUCTS
    // =========================

    const sweets = [
      ["Besan Laddu", 0, "Rajasthan", "gram flour,ghee,sugar", "milk"],
      ["Motichoor Laddu", 0, "Rajasthan", "gram flour,sugar,ghee", "milk"],
      ["Kaju Katli", 1, "Maharashtra", "cashew,sugar", "cashew"],
      ["Coconut Barfi", 1, "Maharashtra", "coconut,milk,sugar", "milk"],
      ["Milk Peda", 2, "Uttar Pradesh", "milk,sugar,cardamom", "milk"],
      ["Rasgulla", 3, "West Bengal", "chhena,sugar", "milk"],
      ["Sandesh", 3, "West Bengal", "chhena,sugar", "milk"],
      ["Gajar Halwa", 4, "Punjab", "carrot,milk,ghee,sugar", "milk"],
      ["Moong Dal Halwa", 4, "Rajasthan", "moong dal,ghee,sugar", "milk"],
      ["Badam Barfi", 5, "Rajasthan", "almond,sugar", "almond"],
      ["Bal Mithai", 6, "Uttarakhand", "khoya,sugar", "milk"],
      ["Singori", 6, "Uttarakhand", "khoya,coconut,sugar", "milk"],
      ["Gujia", 7, "Uttar Pradesh", "wheat flour,khoya,sugar,ghee", "wheat,milk"],
      ["Mysore Pak", 6, "Karnataka", "gram flour,ghee,sugar", "milk"],
      ["Modak", 7, "Maharashtra", "rice flour,coconut,jaggery", ""],
      ["Kalakand", 2, "Rajasthan", "milk,sugar", "milk"],
      ["Boondi Laddu", 0, "Rajasthan", "gram flour,sugar,ghee", "milk"],
      ["Til Laddu", 0, "Maharashtra", "sesame,jaggery", "sesame"],
      ["Rava Laddu", 0, "Karnataka", "semolina,ghee,sugar", "wheat,milk"],
      ["Dharwad Peda", 2, "Karnataka", "milk,sugar", "milk"],
      ["Mathura Peda", 2, "Uttar Pradesh", "khoya,sugar", "milk"],
      ["Chum Chum", 3, "West Bengal", "chhena,sugar", "milk"],
      ["Mishti Doi", 3, "West Bengal", "milk,sugar,yogurt", "milk"],
      ["Rasmalai", 3, "West Bengal", "milk,chhena,sugar,pistachio", "milk,pistachio"],
      ["Sohan Halwa", 4, "Punjab", "wheat,ghee,sugar", "wheat,milk"],
      ["Karachi Halwa", 4, "Maharashtra", "cornstarch,sugar,ghee", "milk"],
      ["Anjeer Roll", 5, "Gujarat", "fig,cashew,almond", "cashew,almond"],
      ["Pinni", 6, "Punjab", "wheat,ghee,sugar", "wheat,milk"],
      ["Thekua", 7, "Bihar", "wheat,jaggery,ghee", "wheat,milk"],
      ["Adhirasam", 7, "Tamil Nadu", "rice flour,jaggery", ""],
      ["Pootharekulu", 6, "Andhra Pradesh", "rice starch,sugar,ghee", "milk"],
      ["Unniyappam", 7, "Kerala", "rice flour,banana,jaggery", ""],
    ];

    let productCount = 0;
    let inventoryCount = 0;

    for (const [
      name,
      c,
      origin,
      ingredients,
      allergens,
    ] of sweets) {
      const variants = [250, 500, 1000].map((g) => ({
        sku: slug(name) + "-" + g,
        weight: g + "g",
        price: g * 0.6,
      }));

      const product = await Product.findOneAndUpdate(
        { slug: slug(name) },
        {
          $setOnInsert: {
            name,
            category: cats[c]._id,
            origin,
            ingredients: ingredients.split(","),
            allergens: allergens
              ? allergens.split(",")
              : [],
            veg: true,
            sugarFree: false,
            shelfLife: "Confirm with shop",
            variants,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
        }
      );

      productCount++;

      // =========================
      // INVENTORY
      // =========================

      for (const branch of branches) {
        for (const variant of product.variants) {
          await Inventory.updateOne(
            {
              branch: branch._id,
              product: product._id,
              sku: variant.sku,
            },
            {
              $setOnInsert: {
                stock: 0,
              },
            },
            {
              upsert: true,
            }
          );

          inventoryCount++;
        }
      }
    }

    console.log(`${productCount} products seeded`);
    console.log(`${inventoryCount} inventory records processed`);

    // =========================
    // ADMIN ACCOUNT
    // =========================

    const existingAdmin = await User.findOne({
      email: adminEmail,
    });

    if (!existingAdmin) {
      const hashedPassword = await bcrypt.hash(
        adminPassword,
        12
      );

      const result = await User.updateOne(
        {
          email: adminEmail,
        },
        {
          $setOnInsert: {
            name: "Administrator",
            role: "admin",
            verified: true,
            password: hashedPassword,
          },
        },
        {
          upsert: true,
        }
      );

      if (result.upsertedCount === 1) {
        console.log("Admin account created successfully");
      } else {
        console.log("Account already exists; unchanged");
      }

    } else if (existingAdmin.role !== "admin") {
      throw new Error(
        "This email belongs to an existing non-admin account"
      );

    } else {
      console.log("Admin account already exists");
      console.log("Existing credentials unchanged");
    }

    console.log("--------------------------------");
    console.log("Database seeding completed successfully");
    console.log("--------------------------------");

  } catch (error) {
    console.error("Database seeding failed:", error.name);

    if (error.code) {
      console.error("Error code:", error.code);
    }

    if (error.name === "Error") {
      console.error(error.message);
    }

    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
    console.log("MongoDB disconnected");
  }
};

seedDatabase();
