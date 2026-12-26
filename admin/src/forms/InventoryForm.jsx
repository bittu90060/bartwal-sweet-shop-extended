import React from "react";
import "./InventoryForm.css";

export default function InventoryForm({ data, D, id, products, branches, fields }) {
  const { update, field } = fields;
  const selectedProduct = products.find(
    (p) => p._id === data.product
  );
  return (
    <div className="edit-grid inventory-fields">
      <label className="edit-field">
        <span>Product Name *</span>

        <select
          required
          disabled={Boolean(id)}
          value={data.product || ""}
          onChange={(e) =>
            D((prev) => ({
              ...prev,
              product: e.target.value,
              sku: "",
            }))
          }
        >
          <option value="">
            Select Product
          </option>

          {products.map((product) => (
            <option
              key={product._id}
              value={product._id}
            >
              {product.name}
            </option>
          ))}
        </select>
      </label>

      <label className="edit-field">
        <span>Branch Name *</span>

        <select
          required
          disabled={Boolean(id)}
          value={data.branch || ""}
          onChange={(e) =>
            update("branch", e.target.value)
          }
        >
          <option value="">
            Select Branch
          </option>

          {branches.map((branch) => (
            <option
              key={branch._id}
              value={branch._id}
            >
              {branch.name}

              {!branch.active
                ? " (Inactive)"
                : ""}
            </option>
          ))}
        </select>
      </label>

      <label className="edit-field">
        <span>Product Variant *</span>

        <select
          required
          disabled={
            !data.product || Boolean(id)
          }
          value={data.sku || ""}
          onChange={(e) =>
            update("sku", e.target.value)
          }
        >
          <option value="">
            Select Variant
          </option>

          {selectedProduct?.variants?.map(
            (variant) => (
              <option
                key={variant.sku}
                value={variant.sku}
              >
                {variant.weight} — ₹{variant.price}
              </option>
            )
          )}
        </select>
      </label>

      {field(
        "Available Stock",
        "stock",
        "number"
      )}

      <label className="edit-field full-width">
        <span>Product SKU (Automatic)</span>

        <input
          type="text"
          value={data.sku || ""}
          placeholder="Select product and variant"
          readOnly
        />
      </label>

      <div className="form-note full-width">
        Stock represents the available number
        of packages for the selected product
        variant and branch.
      </div>
    </div>
  );
}
