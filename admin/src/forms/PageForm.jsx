import React from "react";
import "./PageForm.css";

export default function PageForm({ data, fields }) {
  const { updateName, update, field } = fields;

  return (
    <div className="edit-grid pages-fields">
      <label className="edit-field">
        <span>Page Title *</span>

        <input
          required
          value={data.title || ""}
          onChange={(e) =>
            updateName("title", e.target.value)
          }
        />
      </label>

      {field("Page Slug", "slug")}

      <label className="edit-field full-width">
        <span>Page Content *</span>

        <textarea
          required
          rows="10"
          value={data.content || ""}
          placeholder="Enter page content..."
          onChange={(e) =>
            update("content", e.target.value)
          }
        />
      </label>
    </div>
  );
}
