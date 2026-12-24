import "server-only";

import { found, required } from "../api/answers";
import { serverApi } from "../api/server";
import type { AdminCategory, AdminProduct, AdminProductSort, ProductStatus, StockLevel } from "../api/types";

// The catalog as admins manage it, archived products included. The API refuses these to anyone who
// isn't an admin.

export type AdminProductFilter = {
  search?: string;
  status?: ProductStatus;
  categoryId?: number;
  stock?: StockLevel;
  onDeal?: boolean;
  sort?: AdminProductSort;
  page?: number;
  pageSize?: number;
};

export const adminProductsPageSize = 20;

// One page of products (newest first unless sorted otherwise)
export async function getAdminProducts({ search, status, categoryId, stock, onDeal, sort, page = 1, pageSize = adminProductsPageSize }: AdminProductFilter) {
  return required(serverApi().GET("/api/admin/products", {
    params: {
      query: { search: search || undefined, status, categoryId, stock, onDeal: onDeal || undefined, sort, page, pageSize },
    },
  }));
}

// How many products fit a search and its filters: in the store, archived, and of those in the store running low or sold out
export async function countProducts({ search, categoryId, stock, onDeal }: AdminProductFilter = {}) {
  return required(serverApi().GET("/api/admin/products/counts", {
    params: { query: { search: search || undefined, categoryId, stock, onDeal: onDeal || undefined } },
  }));
}

export async function getAdminProduct(id: number): Promise<AdminProduct | null> {
  return found(serverApi().GET("/api/admin/products/{id}", { params: { path: { id } } }));
}

// Every category, with how many products each has and whether it can be deleted
export async function getAdminCategories(): Promise<AdminCategory[]> {
  return required(serverApi().GET("/api/admin/categories"));
}

export async function getAdminCategory(id: number): Promise<AdminCategory | null> {
  return found(serverApi().GET("/api/admin/categories/{id}", { params: { path: { id } } }));
}
