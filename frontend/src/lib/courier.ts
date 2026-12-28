import type { CourierBookingResponse } from "@/types/zellpro";

/** One readable line summarising a booking response for the merchant. */
export function describeBookingResponse(res: CourierBookingResponse): string {
  const parts: string[] = [];
  if (res.booked_count > 0) {
    parts.push(
      `Booked ${res.booked_count} shipment(s)${res.test_mode ? " in TEST mode (fake AWB, courier not contacted)" : ""}.`
    );
  }
  if (res.already_booked_count > 0) parts.push(`${res.already_booked_count} already had a shipment.`);
  const failed = res.results.filter((r) => r.status === "failed" || r.status === "order_not_found");
  if (failed.length > 0) {
    const details = failed
      .slice(0, 3)
      .map((r) => `${r.order_number || `#${r.order_id}`}: ${r.error || "Unknown error"}`)
      .join(" | ");
    parts.push(`${failed.length} failed: ${details}${failed.length > 3 ? " …" : ""}`);
  }
  return parts.join(" ") || "No orders were booked.";
}
