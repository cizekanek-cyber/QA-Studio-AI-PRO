// Server-only payment policy. No customer-controlled input can grant VIP.
export const VIP_PRICE_ID = "price_1UkhJGBqpgdO6kHXr5ETNyYt";
export function vipSubscriptionState(sub, invoice, charge, expectedPrice, now = Date.now(), livemode = true) {
  const validId = v => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
  if (!sub || sub.livemode !== livemode || sub.metadata?.kind !== "vip_subscription" ||
      sub.metadata?.plan !== "vip_month" || !validId(sub.metadata?.user_id) ||
      typeof sub.id !== "string" || !/^sub_[A-Za-z0-9]+$/.test(sub.id)) return null;
  const items = sub.items?.data;
  const item = Array.isArray(items) && items.length === 1 && !sub.items.has_more ? items[0] : null;
  const price = item?.price;
  const row = {stripe_subscription_id:sub.id,user_id:sub.metadata.user_id,plan:"vip_month",
    stripe_customer_id:typeof sub.customer==="string"?sub.customer:null,
    status:"unpaid",period_end:null};
  if (sub.status === "canceled" || sub.status === "incomplete_expired" || sub.status === "unpaid") {
    row.status = sub.status;
    return row;
  }
  if (!price || price.id !== expectedPrice || price.currency !== "czk" || price.unit_amount !== 10000 ||
      price.recurring?.interval !== "month" || price.recurring?.interval_count !== 1 || item.quantity !== 1 ||
      sub.status !== "active" || !row.stripe_customer_id) return row;
  const sid = typeof invoice?.subscription === "string" ? invoice.subscription : invoice?.parent?.subscription_details?.subscription;
  const line = invoice?.lines?.data?.find(x => (x.price?.id || x.pricing?.price_details?.price) === expectedPrice &&
    (x.type === "subscription" || x.parent?.type === "subscription_item_details") &&
    !x.proration && !x.parent?.subscription_item_details?.proration);
  const end = Number(line?.period?.end);
  const subEnd = Number(item.current_period_end || sub.current_period_end);
  if (invoice?.livemode !== livemode || invoice.id !== sub.latest_invoice || sid !== sub.id ||
      invoice.customer !== row.stripe_customer_id || invoice.status !== "paid" ||
      invoice.currency !== "czk" || invoice.amount_paid !== 10000 || invoice.paid_out_of_band === true ||
      !line || invoice.lines.has_more || !Number.isSafeInteger(end) || end*1000 <= now ||
      !Number.isSafeInteger(subEnd) || end !== subEnd ||
      charge?.livemode !== livemode || charge.id !== invoice.charge || charge.customer !== row.stripe_customer_id ||
      charge.paid !== true || charge.status !== "succeeded" || charge.currency !== "czk" ||
      charge.amount !== 10000 || charge.refunded || Number(charge.amount_refunded) !== 0 || charge.disputed) return row;
  row.status="active";
  row.period_end=new Date(end*1000).toISOString();
  return row;
}
