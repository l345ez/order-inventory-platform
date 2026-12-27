import React, { useEffect, useState } from "react";
import { fetchProductDetail } from "../api/products";
import type { Product } from "../types";
import { CartIcon, CloseIcon, StarIcon } from "./Icons";
import { renderStockBadge } from "./ProductCard";

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToCart,
}) => {
  const [detailed, setDetailed] = useState<Product | null>(product);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!product) {
      setDetailed(null);
      return;
    }
    let active = true;
    setDetailed(product);
    setLoading(true);
    fetchProductDetail(product.id)
      .then((res) => {
        if (active) setDetailed(res.product);
      })
      .catch(() => {
        /* fallback to summary */
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [product]);

  if (!product || !detailed) return null;
  const isOut = detailed.stock_quantity <= 0;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className="label-outline mono">{detailed.sku}</span>
            <span style={{ color: "var(--fg-muted)", fontSize: "12px" }}>{detailed.category}</span>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label="Close modal">
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="modal-body">
          <div className="detail-grid">
            <div className="detail-img-frame">
              <img src={detailed.image_url} alt={detailed.name} />
            </div>

            <div className="detail-info">
              {renderStockBadge(detailed)}
              <h3>{detailed.name}</h3>
              <p className="detail-desc">{detailed.description}</p>

              <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "14px" }}>
                <span className="mono" style={{ fontSize: "22px", fontWeight: 700 }}>
                  ${detailed.price.toFixed(2)}
                </span>
                {detailed.avg_rating !== null && (
                  <span className="product-rating-inline">
                    <StarIcon size={14} filled />
                    {detailed.avg_rating.toFixed(1)} ({detailed.review_count} reviews)
                  </span>
                )}
              </div>

              <button
                type="button"
                className={`btn btn-lg ${isOut ? "" : "btn-primary"}`}
                disabled={isOut}
                onClick={() => {
                  onAddToCart(detailed);
                  onClose();
                }}
              >
                <CartIcon size={15} />
                {isOut ? "Currently Out of Stock" : "Add to Cart"}
              </button>
            </div>
          </div>

          <div className="detail-reviews-section">
            <h4>
              Verified Customer Reviews ({detailed.reviews?.length ?? detailed.review_count})
            </h4>

            {loading && !detailed.reviews ? (
              <p style={{ color: "var(--fg-muted)", fontSize: "13px" }}>Loading reviews...</p>
            ) : detailed.reviews && detailed.reviews.length > 0 ? (
              detailed.reviews.map((rev) => (
                <div key={rev.id} className="review-card">
                  <div className="review-card-top">
                    <strong className="mono">{rev.username}</strong>
                    <span className="product-rating-inline">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <StarIcon key={idx} size={12} filled={idx < rev.rating} />
                      ))}
                    </span>
                  </div>
                  <p>{rev.comment}</p>
                </div>
              ))
            ) : (
              <p style={{ color: "var(--fg-muted)", fontSize: "13px", margin: 0 }}>
                No reviews yet. Order this item to leave the first verified review.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
