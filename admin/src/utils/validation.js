import { getId } from "./getId";

export function validateDraft(draft, { tab, rows, products, id }) {
  const payload = structuredClone(draft);
  // Category validation
  if (tab === "categories") {
    payload.name = payload.name.trim();
    payload.slug = payload.slug.trim();

    if (!payload.name || !payload.slug) {
      throw new Error("Category name and slug are required.");
    }

    if (
      payload.position === "" ||
      !Number.isInteger(Number(payload.position)) ||
      Number(payload.position) < 0
    ) {
      throw new Error("Invalid display position.");
    }

    payload.position = Number(payload.position);
  }

  // Inventory validation
  if (tab === "inventory") {
    payload.branch = getId(payload.branch);
    payload.product = getId(payload.product);

    if (
      !payload.branch ||
      !payload.product ||
      !payload.sku ||
      payload.stock === "" ||
      payload.stock == null ||
      !Number.isInteger(Number(payload.stock)) ||
      Number(payload.stock) < 0
    ) {
      throw new Error("Please enter valid inventory details.");
    }

    payload.stock = Number(payload.stock);

    const selectedProduct = products.find((p) => p._id === payload.product);

    const validVariant = selectedProduct?.variants?.some(
      (v) => v.sku === payload.sku,
    );

    if (!validVariant) {
      throw new Error("Please select a valid product variant.");
    }

    const duplicate = rows.some(
      (r) =>
        r._id !== id &&
        getId(r.branch) === payload.branch &&
        getId(r.product) === payload.product &&
        r.sku === payload.sku,
    );

    if (duplicate) {
      throw new Error(
        "Inventory already exists. Edit the existing record.",
      );
    }
  }

  // Branch validation
  if (tab === "branches") {
    payload.name = payload.name.trim();

    if (!payload.name) {
      throw new Error("Branch name is required.");
    }

    payload.deliveryPincodes = [
      ...new Set(
        (payload.deliveryPincodes || [])
          .map((pin) => String(pin).trim())
          .filter(Boolean),
      ),
    ];

    if (payload.deliveryPincodes.some((pin) => !/^[1-9]\d{5}$/.test(pin))) {
      throw new Error("Enter valid 6-digit PIN codes.");
    }

    const [lng, lat] = payload.location?.coordinates || [];

    if (
      lng === "" ||
      lat === "" ||
      lng == null ||
      lat == null ||
      !Number.isFinite(Number(lng)) ||
      !Number.isFinite(Number(lat)) ||
      Math.abs(Number(lng)) > 180 ||
      Math.abs(Number(lat)) > 90
    ) {
      throw new Error("Invalid branch coordinates.");
    }

    payload.location = {
      type: "Point",
      coordinates: [Number(lng), Number(lat)],
    };

    if (
      payload.deliveryRadiusKm === "" ||
      payload.deliveryRadiusKm == null ||
      !Number.isFinite(Number(payload.deliveryRadiusKm)) ||
      Number(payload.deliveryRadiusKm) <= 0
    ) {
      throw new Error("Invalid delivery radius.");
    }

    payload.deliveryRadiusKm = Number(payload.deliveryRadiusKm);
  }

  // Product validation
  if (tab === "products") {
    payload.name = payload.name.trim();
    payload.slug = payload.slug.trim();
    payload.category = getId(payload.category);

    if (!payload.name || !payload.slug || !payload.category) {
      throw new Error("Product name, slug and category are required.");
    }

    if (!payload.variants?.length) {
      throw new Error("Add at least one product variant.");
    }

    payload.variants = payload.variants.map((v) => {
      const sku = String(v.sku || "").trim();
      const weight = String(v.weight || "").trim();

      if (
        !sku ||
        !weight ||
        v.price === "" ||
        v.price == null ||
        !Number.isFinite(Number(v.price)) ||
        Number(v.price) < 0
      ) {
        throw new Error("Enter valid product variant details.");
      }

      return {
        ...v,
        sku,
        weight,
        price: Number(v.price),
      };
    });

    const skus = payload.variants.map((v) => v.sku);

    if (new Set(skus).size !== skus.length) {
      throw new Error("Variant SKUs must be unique.");
    }
  }

  // Page validation
  if (tab === "pages") {
    payload.title = payload.title.trim();
    payload.slug = payload.slug.trim();

    if (!payload.title || !payload.slug || !payload.content?.trim()) {
      throw new Error("Page title, slug and content are required.");
    }
  }
  return payload;
}
