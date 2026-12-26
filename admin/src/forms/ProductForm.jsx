import React from "react";
import ProductImageUpload from "./ProductImageUpload";
import "./ProductForm.css";

export default function ProductForm({ data, D, categories, fields, upload }) {
  const { updateName, update, field, arrayField, checkbox } = fields;
  const { busy } = upload;
  function updateVariant(index, key, value) {
    D((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, i) =>
        i === index
          ? { ...variant, [key]: value }
          : variant
      ),
    }));
  }

  function addVariant() {
    D((prev) => ({
      ...prev,
      variants: [
        ...(prev.variants || []),
        {
          sku: "",
          weight: "",
          price: 0,
        },
      ],
    }));
  }

  function removeVariant(index) {
    D((prev) => ({
      ...prev,
      variants:
        prev.variants.length > 1
          ? prev.variants.filter((_, i) => i !== index)
          : prev.variants,
    }));
  }
  return (
    <div className="edit-grid products-fields">
      <label className="edit-field">
        <span>Product Name *</span>

        <input
          required
          value={data.name || ""}
          placeholder="Enter sweet name"
          onChange={(e) =>
            updateName("name", e.target.value)
          }
        />
      </label>

      {field("Product Slug", "slug")}

      <label className="edit-field">
        <span>Category *</span>

        <select
          required
          value={data.category || ""}
          onChange={(e) =>
            update("category", e.target.value)
          }
        >
          <option value="">
            Select Category
          </option>

          {categories.map((category) => (
            <option
              key={category._id}
              value={category._id}
            >
              {category.name}
            </option>
          ))}
        </select>
      </label>

      {field("Origin / State", "origin")}

      {field("Shelf Life", "shelfLife")}

      {/* CLOUDINARY IMAGE UPLOAD */}

      <ProductImageUpload data={data} upload={upload} />

      {arrayField(
        "Ingredients",
        "ingredients",
        "Milk, Sugar, Ghee"
      )}

      {arrayField(
        "Allergens",
        "allergens",
        "Milk, Wheat, Cashew"
      )}

      {checkbox("Vegetarian", "veg")}

      {checkbox("Sugar Free", "sugarFree")}

      {/* PRODUCT VARIANTS */}

      <div className="full-width variant-section">
        <div className="variant-heading">
          <h3>Product Variants</h3>

          <button
            type="button"
            onClick={addVariant}
          >
            + Add Variant
          </button>
        </div>

        {data.variants?.map((variant, index) => (
          <div
            className="variant-row"
            key={index}
          >
            <label className="edit-field">
              <span>SKU *</span>

              <input
                required
                value={variant.sku}
                placeholder="besan-laddu-250"
                onChange={(e) =>
                  updateVariant(
                    index,
                    "sku",
                    e.target.value
                  )
                }
              />
            </label>

            <label className="edit-field">
              <span>Weight *</span>

              <input
                required
                value={variant.weight}
                placeholder="250g"
                onChange={(e) =>
                  updateVariant(
                    index,
                    "weight",
                    e.target.value
                  )
                }
              />
            </label>

            <label className="edit-field">
              <span>Price (₹) *</span>

              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={variant.price}
                onChange={(e) =>
                  updateVariant(
                    index,
                    "price",
                    e.target.value === ""
                      ? ""
                      : Number(e.target.value)
                  )
                }
              />
            </label>

            <button
              type="button"
              className="remove-variant"
              disabled={
                busy || data.variants.length === 1
              }
              onClick={() =>
                removeVariant(index)
              }
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
