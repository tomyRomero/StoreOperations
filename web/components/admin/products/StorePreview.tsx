"use client";

import { useWatch } from "react-hook-form";
import { Panel } from "@/components/admin/Panel";
import { CurrentUserProvider } from "@/components/CurrentUserProvider";
import { CartProvider } from "@/components/cart/CartProvider";
import { ProductCard } from "@/components/products/ProductCard";
import { asInStore, type ProductValues } from "./product-form";

// The product's card as the store's lists will show it, in the store's own look. Only a picture: nothing in it can
// be pressed.
export function StorePreview({ id, lowStockThreshold, className }: { id: number; lowStockThreshold: number; className?: string }) {
  const values = useWatch<ProductValues>() as ProductValues;

  return (
    <Panel title="In the store" className={className}>
      <div className="px-5 pb-5 phone:px-4">
        {values.photos.length > 0 ? (
          // As a visitor's: an admin's card has no button to buy with
          <CurrentUserProvider user={null}>
            <CartProvider>
              <div inert data-store-look className="mx-auto max-w-65">
                <ProductCard product={asInStore(values, id)} lowStockThreshold={lowStockThreshold} />
              </div>
            </CartProvider>
          </CurrentUserProvider>
        ) : (
          <p className="text-muted-foreground">Add a photo to see it as shoppers will.</p>
        )}
      </div>
    </Panel>
  );
}
