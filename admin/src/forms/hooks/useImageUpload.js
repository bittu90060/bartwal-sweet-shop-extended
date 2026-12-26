import { useRef, useState } from "react";
import { api, errorText } from "../../api";

export default function useImageUpload(update, saving) {
  const uploadLock = useRef(false);

  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [imageSuccess, setImageSuccess] = useState("");
  const [dragging, setDragging] = useState(false);

  const busy = saving || uploading;

  async function uploadImage(file) {
    if (!file || busy || uploadLock.current) return;

    setImageError("");
    setImageSuccess("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setImageError(
        "Only JPG, PNG and WEBP images are allowed."
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError(
        "Image size must not exceed 5 MB."
      );
      return;
    }

    if (file.size === 0) {
      setImageError("The selected image is empty.");
      return;
    }

    try {
      uploadLock.current = true;
      setUploading(true);

      const formData = new FormData();

      formData.append("image", file);

      const response = await api.post(
        "/admin/upload-image",
        formData
      );

      const imageUrl =
        response?.url ||
        response?.data?.url ||
        response?.data?.data?.url;

      if (!imageUrl) {
        throw new Error(
          "Image URL not received from Cloudinary."
        );
      }

      update("image", imageUrl);

      setImageSuccess(
        "Image uploaded successfully to Cloudinary."
      );
    } catch (e) {
      setImageError(
        errorText(e) || e.message || "Image upload failed."
      );
    } finally {
      uploadLock.current = false;
      setUploading(false);
      setDragging(false);
    }
  }

  function removeImage() {
    if (busy) return;

    update("image", "");
    setImageError("");
    setImageSuccess("");
  }
  return {
    uploadLock, uploading, imageError, imageSuccess, dragging,
    setDragging, busy, uploadImage, removeImage,
  };
}
