import { query } from './index.js';

export async function attachOrderItems(orders) {
  if (orders.length === 0) return [];
  const orderIds = orders.map((o) => o.id);
  const { rows: items } = await query(
    `SELECT id, order_id, product_id, product_name, unit_price_cents, quantity
     FROM order_items
     WHERE order_id = ANY($1::int[])
     ORDER BY id ASC`,
    [orderIds]
  );

  const byOrder = new Map();
  for (const item of items) {
    if (!byOrder.has(item.order_id)) {
      byOrder.set(item.order_id, []);
    }
    byOrder.get(item.order_id).push(item);
  }

  return orders.map((order) => ({
    ...order,
    items: byOrder.get(order.id) ?? []
  }));
}

export async function restoreStockForOrder(client, orderId) {
  const { rows: items } = await client.query(
    `SELECT product_id, quantity
     FROM order_items
     WHERE order_id = $1
     ORDER BY product_id ASC`,
    [orderId]
  );

  for (const item of items) {
    await client.query(
      `UPDATE products
       SET stock = stock + $1, updated_at = NOW()
       WHERE id = $2`,
      [item.quantity, item.product_id]
    );
  }
}
