import "server-only";

import { cache } from "react";
import { found, required } from "../api/answers";
import { publicApi, serverApi } from "../api/server";
import { applyDraft } from "../storefront-draft";
import { getPreviewDraft } from "./preview";
import type { Category, FilterChoices, Product, ProductDetail, ProductSort, StoreSettings } from "../api/types";

// The public catalog for Server Components, from the API or as it was kept (lib/api/server.ts). What every page's
// frame needs (the categories, whether there's a sale, the store's settings) is read once per request and shared by
// the layouts, the page and its metadata.

export const getCategories = cache(async (): Promise<Category[]> => {
  return required(publicApi.GET("/api/categories"));
});

export async function getDeals(): Promise<Product[]> {
  return (await required(publicApi.GET("/api/products", { params: { query: { onDeal: true, pageSize: 12 } } }))).items;
}

// Whether anything is on a deal right now, so the store only offers a Sale link that leads somewhere
export const hasDeals = cache(async (): Promise<boolean> => {
  return (await required(publicApi.GET("/api/products", { params: { query: { onDeal: true, pageSize: 1 } } }))).items.length > 0;
});

export type ProductQuery = {
  categoryIds?: number[];
  options?: string[];
  facts?: string[];
  search?: string;
  onDeal?: boolean;
  inStock?: boolean;
  minPriceCents?: number | null;
  maxPriceCents?: number | null;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
};

// Every answer that's kept is a file on this server, so what a visitor can put together themselves shouldn't be
type Keeping = { kept?: boolean };

export async function getProducts(
  { categoryIds, options, facts, search, onDeal, inStock, minPriceCents, maxPriceCents, sort, page = 1, pageSize = 20 }: ProductQuery,
  { kept = true }: Keeping = {},
) {
  return required((kept ? publicApi : serverApi()).GET("/api/products", {
    params: {
      query: {
        categoryId: categoryIds,
        option: options,
        fact: facts,
        search: search || undefined,
        onDeal: onDeal || undefined,
        inStock: inStock || undefined,
        minPriceCents: minPriceCents ?? undefined,
        maxPriceCents: maxPriceCents ?? undefined,
        sort,
        page,
        pageSize,
      },
    },
  }));
}

// The options and facts a list of these categories can be narrowed down to, each with its number of products
export async function getFilterChoices(categoryIds: number[], { kept = true }: Keeping = {}): Promise<FilterChoices> {
  return required((kept ? publicApi : serverApi()).GET("/api/products/filters", { params: { query: { categoryId: categoryIds } } }));
}

// Null when there's no such product (or it's no longer sold)
export const getProduct = cache(async (id: number): Promise<ProductDetail | null> => {
  return found(publicApi.GET("/api/products/{id}", { params: { path: { id } } }));
});

export async function getRelatedProducts(id: number): Promise<Product[]> {
  return required(publicApi.GET("/api/products/{id}/related", { params: { path: { id } } }));
}

// The store's policies and storefront as customers see them. In an admin's Theme and brand preview, the
// form's unsaved values are laid over them.
export const getStoreSettings = cache(async (): Promise<StoreSettings> => {
  const [settings, draft] = await Promise.all([required(publicApi.GET("/api/store")), getPreviewDraft()]);
  return draft ? applyDraft(settings, draft) : settings;
});
