import React, { useEffect, useState } from "react";
import { fetchProducts } from "../api/products";
import { ProductCard } from "../components/ProductCard";
import { ProductDetailModal } from "../components/ProductDetailModal";
import { useCart } from "../context/CartContext";
import type { CategoryCount, Pagination, Product } from "../types";

interface StorefrontPageProps {
  searchQuery: string;
  onTotalCountChange: (count: number) => void;
}

export const StorefrontPage: React.FC<StorefrontPageProps> = ({
  searchQuery,
  onTotalCountChange,
}) => {
  const { addToCart, syncProductsStock, catalogRevision } = useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryCount[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    per_page: 12,
    total: 0,
    total_pages: 1,
  });

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sort, setSort] = useState("featured");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedCategory, sort]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetchProducts({
          search: searchQuery,
          category: selectedCategory,
          sort,
          page,
          per_page: 12,
        });
        if (!active) return;
        setProducts(res.items);
        setCategories(res.categories);
        setPagination(res.pagination);
        syncProductsStock(res.items);

        const allTotal = res.categories.reduce((acc, item) => acc + item.count, 0);
        onTotalCountChange(allTotal || res.pagination.total);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load catalog.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 120);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery, selectedCategory, sort, page, catalogRevision, syncProductsStock, onTotalCountChange]);

  const totalAcrossCategories = categories.reduce((acc, c) => acc + c.count, 0);
  const lowOrOutCount = products.filter((p) => p.stock_quantity <= 5).length;

  return (
    <main className="page-shell">
      <section className="store-banner">
        <div>
          <h1 className="store-banner-title">
            KeyDesk Desktop Peripherals
            <span className="status-pill pill-green">Live Inventory</span>
          </h1>
          <p className="store-banner-sub">
            Minimalist workstation hardware backed by PostgreSQL transactional stock control. Try adding low-stock items to test oversell protection.
          </p>
        </div>

        <div className="store-banner-stats">
          <div className="banner-stat">
            <span className="banner-stat-val">{totalAcrossCategories}</span>
            <span className="banner-stat-lbl">Active SKUs</span>
          </div>
          <div className="banner-stat">
            <span className="banner-stat-val" style={{ color: "var(--attention-fg)" }}>
              {lowOrOutCount}
            </span>
            <span className="banner-stat-lbl">Low / OOS on page</span>
          </div>
        </div>
      </section>

      <div className="catalog-toolbar">
        <div className="category-tabs" role="tablist" aria-label="Filter by category">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === "All"}
            className={`cat-tab ${selectedCategory === "All" ? "active" : ""}`}
            onClick={() => setSelectedCategory("All")}
          >
            All
            <span className="counter-pill">{totalAcrossCategories}</span>
          </button>

          {categories.map((cat) => (
            <button
              key={cat.name}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat.name}
              className={`cat-tab ${selectedCategory === cat.name ? "active" : ""}`}
              onClick={() => setSelectedCategory(cat.name)}
            >
              {cat.name}
              <span className="counter-pill">{cat.count}</span>
            </button>
          ))}
        </div>

        <div className="toolbar-controls">
          <label htmlFor="catalog-sort" style={{ fontSize: "12px", color: "var(--fg-muted)" }}>
            Sort:
          </label>
          <select
            id="catalog-sort"
            className="select"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="stock_asc">Stock: Low to High</option>
            <option value="stock_desc">Stock: High to Low</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="gh-box" style={{ marginBottom: "16px", padding: "16px", borderColor: "var(--danger-border)" }}>
          <span style={{ color: "var(--danger-fg)" }}>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="gh-box">
          <div className="empty-state">
            <p>Loading live inventory from PostgreSQL...</p>
          </div>
        </div>
      ) : products.length === 0 ? (
        <div className="gh-box">
          <div className="empty-state">
            <h3>No matching peripherals found</h3>
            <p>Try clearing your search filter or switching to another category.</p>
            <button
              type="button"
              className="btn"
              onClick={() => setSelectedCategory("All")}
            >
              Show All Categories
            </button>
          </div>
        </div>
      ) : (
        <>
          <section className="catalog-grid" aria-label="Product catalog">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={(item) => addToCart(item, true)}
                onInspect={(item) => setInspectedProduct(item)}
              />
            ))}
          </section>

          <div className="pagination-bar">
            <span>
              Showing <strong className="mono">{products.length}</strong> of{" "}
              <strong className="mono">{pagination.total}</strong> products
            </span>

            <div className="pagination-buttons">
              <button
                type="button"
                className="btn btn-sm"
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="mono" style={{ fontSize: "12px", padding: "0 6px" }}>
                Page {pagination.page} / {pagination.total_pages}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                disabled={pagination.page >= pagination.total_pages}
                onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      <ProductDetailModal
        product={inspectedProduct}
        onClose={() => setInspectedProduct(null)}
        onAddToCart={(item) => addToCart(item, true)}
      />
    </main>
  );
};
