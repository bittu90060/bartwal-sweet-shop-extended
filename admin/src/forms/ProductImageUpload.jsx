import React from "react";
import "./ProductImageUpload.css";

export default function ProductImageUpload({ data, upload }) {
  const { uploading, imageError, imageSuccess, dragging, setDragging,
    busy, uploadImage, removeImage } = upload;
    return (
      <div className="product-image-section full-width">
        <h3>Product Image</h3>

        <div
          className={`image-upload-box ${
            dragging ? "dragging" : ""
          }`}
          onDragOver={(e) => {
            e.preventDefault();

            if (!busy) {
              setDragging(true);
            }
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);

            if (!busy) {
              uploadImage(e.dataTransfer.files[0]);
            }
          }}
        >
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 16V4" />
            <path d="m7 9 5-5 5 5" />
            <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
          </svg>

          <h4>
            {uploading
              ? "Uploading Image..."
              : "Drag & Drop Product Image"}
          </h4>

          <p>Or select an image from your computer</p>

          <label className="choose-image-btn">
            {uploading
              ? "Uploading..."
              : data.image
              ? "Replace Image"
              : "Choose Image"}

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];

                uploadImage(file);

                e.target.value = "";
              }}
            />
          </label>

          <small>
            JPG, PNG, WEBP — Maximum 5 MB
          </small>
        </div>

        {/* Upload progress */}

        {uploading && (
          <div
            className="upload-progress"
            role="progressbar"
            aria-label="Uploading product image"
          >
            <div className="upload-progress-bar" />
          </div>
        )}

        {/* Upload error */}

        {imageError && (
          <div className="image-error" role="alert">
            {imageError}
          </div>
        )}

        {/* Upload success */}

        {imageSuccess && (
          <div className="image-success" role="status">
            {imageSuccess}
          </div>
        )}

        {/* Image preview */}

        {data.image && (
          <div className="image-preview">
            <img
              src={data.image}
              alt={data.name || "Product preview"}
            />

            <div className="image-preview-info">
              <strong>Product Image</strong>

              <p>
                {imageSuccess
                  ? "Stored in Cloudinary"
                  : "Current product image"}
              </p>

              <button
                type="button"
                className="remove-image-btn"
                disabled={busy}
                onClick={removeImage}
              >
                Remove Image
              </button>
            </div>
          </div>
        )}

        {/* Image URL */}

        <label className="edit-field full-width">
          <span>Image URL</span>

          <input
            type="url"
            value={data.image || ""}
            placeholder="Cloudinary image URL"
            readOnly
          />

          <small>
            Image URL is generated automatically after upload.
          </small>
        </label>
      </div>
    );
}
