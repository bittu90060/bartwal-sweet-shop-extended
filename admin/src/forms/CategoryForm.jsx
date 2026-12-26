import React from "react";
import "./CategoryForm.css";

export default function CategoryForm({ data, fields }) {
  const { updateName, field } = fields;

  return (
    <div className="edit-grid categories-fields">
      <label className="edit-field">
        <span>Category Name *</span>

        <input
          required
          value={data.name || ""}
          placeholder="Enter category name"
          onChange={(e) =>
            updateName("name", e.target.value)
          }
        />
      </label>

      {field("Category Slug", "slug")}

      {field(
        "Display Position",
        "position",
        "number"
      )}
    </div>
  );
}
