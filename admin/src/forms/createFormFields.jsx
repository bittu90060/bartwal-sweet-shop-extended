import React from "react";

const makeSlug = (value) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default function createFormFields(data, D, id) {
  function update(key, value) {
    D((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  function updateName(key, value) {
    D((prev) => ({
      ...prev,
      [key]: value,
      ...(!id ? { slug: makeSlug(value) } : {}),
    }));
  }

  function field(
    label,
    key,
    type = "text",
    required = true
  ) {
    return (
      <label className="edit-field">
        <span>
          {label}
          {required ? " *" : ""}
        </span>

        <input
          type={type}
          value={data[key] ?? ""}
          required={required}
          min={type === "number" ? 0 : undefined}
          step={
            key === "deliveryRadiusKm"
              ? "0.1"
              : type === "number"
              ? "1"
              : undefined
          }
          onChange={(e) =>
            update(
              key,
              type === "number" && e.target.value !== ""
                ? Number(e.target.value)
                : e.target.value
            )
          }
        />
      </label>
    );
  }

  function checkbox(label, key) {
    return (
      <label className="checkbox-field">
        <input
          type="checkbox"
          checked={Boolean(data[key])}
          onChange={(e) =>
            update(key, e.target.checked)
          }
        />

        <span>{label}</span>
      </label>
    );
  }

  function arrayField(label, key, placeholder) {
    return (
      <label className="edit-field full-width">
        <span>{label}</span>

        <input
          type="text"
          placeholder={placeholder}
          defaultValue={(data[key] || []).join(", ")}
          onChange={(e) =>
            update(
              key,
              e.target.value
                .split(",")
                .map((v) => v.trim())
                .filter(Boolean)
            )
          }
        />

        <small>
          Separate multiple values using commas.
        </small>
      </label>
    );
  }

  return { update, updateName, field, checkbox, arrayField };
}
