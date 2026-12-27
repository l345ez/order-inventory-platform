import React from "react";
import type { Product } from "../types";
import { CartIcon, StarIcon } from "./Icons";

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product) => void;
  onInspect: (product: Product) => void;
}

export function renderStockBadge(product: Product) {
  if (product.stock_quantity <= 0) {
    return (
      <span className="status-pill pill-gray">
        <span className="status-pill-dot" />
        Out of Stock
      </span>
    );
  }
  if (product.stock_status === "low_stock") {
    return (
      <span className="status-pill pill-amber">
        <span className="status-pill-dot" />
        Low Stock: {product.stock_quantity}
      </span>
    );
  }
  return (
    <span className="status-pill pill-green">
      <span className="status-pill-dot" />
      In Stock: {product.stock_quantity}
    </span>
  );
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart,
  onInspect,
}) => {
  const isOut = product.stock_quantity <= 0;

  return (
    <article className={`product-card ${isOut ? "is-out-of-stock" : ""}`}>
      <div
        className="product-card-media"
        onClick={() => onInspect(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onInspect(product);
          }
        }}
      >
        <img src={product.image_url} alt={product.name} loading="lazy" />
        <span className="product-card-sku">{product.sku}</span>
      </div>

      <div className="product-card-body">
        <div className="product-card-meta">
          <span>{product.category}</span>
          {product.avg_rating !== null && (
            <span className="product-rating-inline" title={`${product.review_count} verified review(s)`}>
              <StarIcon size={12} filled />
              {product.avg_rating.toFixed(1)} ({product.review_count})
            </span>
          )}
        </div>

        <h3 className="product-card-title" onClick={() => onInspect(product)}>
          {product.name}
        </h3>

        <p className="product-card-desc">{product.description}</p>

        <div className="product-card-footer">
          <div className="product-price-row">
            <span className="product-price">${product.price.toFixed(2)}</span>
            {renderStockBadge(product)}
          </div>

          <button
            type="button"
            className={`btn btn-block ${isOut ? "" : "btn-primary"}`}
            disabled={isOut}
            onClick={() => onAddToCart(product)}
          >
            <CartIcon size={14} />
            {isOut ? "Out of Stock" : "Add to Cart"}
          </button>
        </div>
      </div>
    </article>
  );
};
