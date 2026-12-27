import React, { useState } from "react";
import { createAdminProduct } from "../api/admin";
import type { Product } from "../types";
import { CloseIcon } from "./Icons";

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (product: Product) => void;
}

const IMAGE_PRESETS = [
  { label: "K75 Mechanical Keyboard", url: "/images/products/k75-keyboard.jpg" },
  { label: "K65 Wireless Keyboard", url: "/images/products/k65-wireless.jpg" },
  { label: "Split-60 Ergonomic Keyboard", url: "/images/products/split60-keyboard.svg" },
  { label: "AeroLite Wireless Mouse", url: "/images/products/aerolite-mouse.jpg" },
  { label: "StudioBar Condenser Mic", url: "/images/products/studiobar-mic.jpg" },
  { label: "LumiBar Monitor Light", url: "/images/products/lumibar-light.jpg" },
  { label: "DockCore Thunderbolt Hub", url: "/images/products/dockcore-hub.svg" },
  { label: "Coiled Aviator Cable", url: "/images/products/aviator-cable.svg" },
];

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  open,
  onClose,
  onCreated,
}) => {
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Keyboards");
  const [price, setPrice] = useState("89.00");
  const [stockQuantity, setStockQuantity] = useState("15");
  const [imageUrl, setImageUrl] = useState(IMAGE_PRESETS[0].url);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await createAdminProduct({
        sku,
        name,
        category,
        description: description || `${name} — precision desktop workstation peripheral.`,
        price: Number(price),
        stock_quantity: Number(stockQuantity),
        image_url: imageUrl,
        is_active: true,
      });
      onCreated(res.product);
      setSku("");
      setName("");
      setDescription("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create product.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" style={{ maxWidth: "560px" }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="gh-box-title">Add New Peripheral SKU</h3>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {error && <div className="auth-error-banner">{error}</div>}

            <div className="form-grid-2">
              <div className="form-field">
                <label className="form-label" htmlFor="new-sku">SKU Code</label>
                <input
                  id="new-sku"
                  className="input mono"
                  placeholder="SKU-KB-090"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="new-category">Category</label>
                <select
                  id="new-category"
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="Keyboards">Keyboards</option>
                  <option value="Mice & Audio">Mice &amp; Audio</option>
                  <option value="Desk & Lighting">Desk &amp; Lighting</option>
                  <option value="Cables & Hubs">Cables &amp; Hubs</option>
                </select>
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="new-name">Product Name</label>
              <input
                id="new-name"
                className="input"
                placeholder="e.g., KeyDesk TKL Pro Mechanical Keyboard"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label className="form-label" htmlFor="new-price">Unit Price (USD)</label>
                <input
                  id="new-price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input mono"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="new-stock">Initial Stock Qty</label>
                <input
                  id="new-stock"
                  type="number"
                  min="0"
                  step="1"
                  className="input mono"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="new-img">Minimalist Line-Art Preset</label>
              <select
                id="new-img"
                className="select"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              >
                {IMAGE_PRESETS.map((preset) => (
                  <option key={preset.url} value={preset.url}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="new-desc">Description</label>
              <textarea
                id="new-desc"
                rows={3}
                className="textarea"
                placeholder="Concise technical specifications and build details..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Creating..." : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
