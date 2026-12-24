import "server-only";

import { found, required } from "../api/answers";
import { serverApi } from "../api/server";
import type { Address, Order } from "../api/types";

// The signed-in customer's own data, for Server Components. The API limits every call to the session's
// account, so another customer's order simply isn't found.

export async function getAddresses(): Promise<Address[]> {
  return required(serverApi().GET("/api/account/addresses"));
}

// One page of orders, newest first
export async function getOrders(page: number, pageSize = 10) {
  return required(serverApi().GET("/api/account/orders", { params: { query: { page, pageSize } } }));
}

export async function getOrder(orderNumber: string): Promise<Order | null> {
  return found(serverApi().GET("/api/account/orders/{orderNumber}", { params: { path: { orderNumber } } }));
}
