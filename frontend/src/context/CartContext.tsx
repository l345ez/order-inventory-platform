import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { CartItem, Product } from "../types";
import { useToast } from "./ToastContext";

interface CartContextValue {
  items: CartItem[];
  drawerOpen: boolean;
  totalCount: number;
  totalPrice: number;
  catalogRevision: number;
  openDrawer: () => void;
  closeDrawer: () => void;
  addToCart: (product: Product, openAfter?: boolean) => void;
  updateQuantity: (productId: number, delta: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
  syncProductsStock: (freshProducts: Product[]) => void;
  bumpCatalogRevision: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const { pushToast } = useToast();

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const bumpCatalogRevision = useCallback(() => setCatalogRevision((v) => v + 1), []);

  const addToCart = useCallback(
    (product: Product, openAfter = true) => {
      if (product.stock_quantity <= 0) {
        pushToast(`${product.name} is currently out of stock.`, "warning");
        return;
      }

      const existing = items.find((line) => line.product.id === product.id);
      if (existing && existing.quantity >= product.stock_quantity) {
        pushToast(
          `Stock limit reached: only ${product.stock_quantity} unit(s) available for ${product.name}.`,
          "warning"
        );
        if (openAfter) setDrawerOpen(true);
        return;
      }

      setItems((prev) => {
        const found = prev.find((line) => line.product.id === product.id);
        if (found) {
          if (found.quantity >= product.stock_quantity) return prev;
          return prev.map((line) =>
            line.product.id === product.id
              ? { product, quantity: line.quantity + 1 }
              : line
          );
        }
        return [...prev, { product, quantity: 1 }];
      });

      pushToast(`Added ${product.name} to cart.`, "success");
      if (openAfter) {
        setDrawerOpen(true);
      }
    },
    [items, pushToast]
  );

  const updateQuantity = useCallback(
    (productId: number, delta: number) => {
      const target = items.find((line) => line.product.id === productId);
      if (!target) return;

      const nextQty = target.quantity + delta;
      if (nextQty > target.product.stock_quantity) {
        pushToast(
          `Cannot exceed available stock: only ${target.product.stock_quantity} unit(s) left for ${target.product.name}.`,
          "warning"
        );
        return;
      }

      setItems((prev) =>
        prev
          .map((line) => {
            if (line.product.id !== productId) return line;
            const computed = line.quantity + delta;
            if (computed <= 0) return null;
            if (computed > line.product.stock_quantity) return line;
            return { ...line, quantity: computed };
          })
          .filter((item): item is CartItem => item !== null)
      );
    },
    [items, pushToast]
  );

  const removeItem = useCallback((productId: number) => {
    setItems((prev) => prev.filter((line) => line.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const syncProductsStock = useCallback((freshProducts: Product[]) => {
    const byId = new Map(freshProducts.map((p) => [p.id, p]));
    setItems((prev) =>
      prev.map((line) => {
        const latest = byId.get(line.product.id);
        return latest ? { ...line, product: latest } : line;
      })
    );
  }, []);

  const totalCount = useMemo(
    () => items.reduce((acc, line) => acc + line.quantity, 0),
    [items]
  );

  const totalPrice = useMemo(
    () => items.reduce((acc, line) => acc + line.product.price * line.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        drawerOpen,
        totalCount,
        totalPrice,
        catalogRevision,
        openDrawer,
        closeDrawer,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        syncProductsStock,
        bumpCatalogRevision,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
