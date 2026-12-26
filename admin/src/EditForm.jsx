import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import createFormFields from "./forms/createFormFields";
import useImageUpload from "./forms/hooks/useImageUpload";
import CategoryForm from "./forms/CategoryForm";
import BranchForm from "./forms/BranchForm";
import ProductForm from "./forms/ProductForm";
import InventoryForm from "./forms/InventoryForm";
import PageForm from "./forms/PageForm";
import "./EditForm.css";
import "./forms/FormFields.css";

const titles = {
  categories: "Category",
  branches: "Branch",
  products: "Product",
  inventory: "Inventory",
  pages: "Page",
};

export default function EditForm({
  tab,
  draft: data,
  D,
  id,
  branches = [],
  categories = [],
  products = [],
  saving = false,
  error = "",
  onSave,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const fields = createFormFields(data, D, id);
  const upload = useImageUpload(fields.update, saving);
  const { busy, uploading, uploadLock } = upload;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;

    document.body.style.overflow = "hidden";

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog?.open) {
        dialog.close();
      }

      document.body.style.overflow = previousOverflow;

      previousFocus?.focus?.({
        preventScroll: true,
      });
    };
  }, []);

  function handleSubmit(e) {
    e.preventDefault();

    if (busy || uploadLock.current) return;

    onSave(e);
  }
  function handleCancel() {
    if (!busy && !uploadLock.current) onCancel();
  }

  return createPortal(
    <dialog
      ref={dialogRef}
      className="admin-modal"
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();

        if (!busy && !uploadLock.current) {
          onCancel();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy && !uploadLock.current) {
          onCancel();
        }
      }}
    >
      <form className="admin-edit-form" onSubmit={handleSubmit}>
        {/* POPUP HEADER */}

        <div className="form-heading">
          <div>
            <h2 id="modal-title">
              {id ? "Edit" : "Create New"} {titles[tab]}
            </h2>

            <p>
              {id
                ? "Update the information below."
                : "Fill in the details to create a new record."}
            </p>
          </div>

          <button
            type="button"
            className="close-form"
            disabled={busy}
            onClick={handleCancel}
            aria-label="Close popup"
          >
            ×
          </button>
        </div>

        {/* POPUP BODY */}

        <div className="modal-body">
          {error && (
            <div className="modal-error" role="alert">
              {error}
            </div>
          )}

          <fieldset disabled={busy} className="form-fieldset">
            {tab === "categories" && (
              <CategoryForm data={data} fields={fields} />
            )}
            {tab === "branches" && (
              <BranchForm data={data} D={D} fields={fields} disabled={busy} />
            )}
            {tab === "products" && (
              <ProductForm
                data={data}
                D={D}
                categories={categories}
                fields={fields}
                upload={upload}
              />
            )}
            {tab === "inventory" && (
              <InventoryForm
                data={data}
                D={D}
                id={id}
                products={products}
                branches={branches}
                fields={fields}
              />
            )}
            {tab === "pages" && <PageForm data={data} fields={fields} />}
          </fieldset>
        </div>

        {/* ========================================
            POPUP FOOTER
        ======================================== */}

        <div className="form-actions">
          <button
            type="button"
            className="cancel-btn"
            disabled={busy}
            onClick={handleCancel}
          >
            Cancel
          </button>

          <button type="submit" className="save-btn" disabled={busy}>
            {uploading
              ? "Uploading Image..."
              : saving
                ? "Saving..."
                : id
                  ? "Save Changes"
                  : `+ Create ${titles[tab]}`}
          </button>
        </div>
      </form>
    </dialog>,

    document.body,
  );
}
