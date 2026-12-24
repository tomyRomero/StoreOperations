import "server-only";

import { cache } from "react";
import { found, required } from "../api/answers";
import { serverApi } from "../api/server";
import type { AdminOrder, AdminOrderSort, OrderCounts, OrderStatus } from "../api/types";

// Admin reads for Server Components. The API refuses them to anyone who isn't an admin.

export type AdminOrderFilter = { search?: string; status?: OrderStatus; customerId?: number; sort?: AdminOrderSort; page?: number; pageSize?: number };

export const adminOrdersPageSize = 20;

// One page of orders (newest first unless sorted otherwise)
export async function getAdminOrders({ search, status, customerId, sort, page = 1, pageSize = adminOrdersPageSize }: AdminOrderFilter) {
  return required(serverApi().GET("/api/admin/orders", {
    params: { query: { search: search || undefined, status, customerId, sort, page, pageSize } },
  }));
}

export async function getAdminOrder(orderNumber: string): Promise<AdminOrder | null> {
  return found(serverApi().GET("/api/admin/orders/{orderNumber}", { params: { path: { orderNumber } } }));
}

// How many orders each status has, for the same search and customer as a list
export async function countOrders({ search, customerId }: AdminOrderFilter): Promise<OrderCounts> {
  const counts = await required(serverApi().GET("/api/admin/orders/counts", { params: { query: { search: search || undefined, customerId } } }));
  const none: OrderCounts = { pending: 0, shipped: 0, delivered: 0, cancelled: 0, refunded: 0 };
  return counts.reduce((all, { status, count }) => ({ ...all, [status]: count }), none);
}

// The whole store's, asked once per request for the sidebar and the page beside it
export const countAllOrders = cache(() => countOrders({}));
