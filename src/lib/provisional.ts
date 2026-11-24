// Buque provisional: sirve para poner "en el agua" y en el mapa vehículos que todavía no tienen BL ni booking.
// Se reconoce por el booking "PROV-xxxxxxxx" y la naviera "Provisional". No se rastrea en ninguna naviera.
import { TRACK_EVENTS } from "@/lib/tracking";

export const PROV_PREFIX = "PROV-";
export const PROV_CARRIER = "Provisional";
export const isProvBooking = (b?: string | null) => !!b && b.startsWith(PROV_PREFIX);

/* eslint-disable @typescript-eslint/no-explicit-any */
export async function placeInWater(sb: any, o: {
  carIds: string[]; voyageId?: string; vesselName?: string; event: string; pct: number; eta?: string; mode: "container" | "roro"; originPlace: string | null;
}): Promise<string | null> {
  const ev = TRACK_EVENTS.find((e) => e.code === o.event);
  if (!ev || !o.carIds.length) return "Falta el estado o el vehículo";
  let voyageId = o.voyageId ?? "";
  let fresh = false;
  let ports = { loading: o.originPlace, discharge: "Caucedo, República Dominicana" };
  if (!voyageId) {
    const name = (o.vesselName ?? "").trim().replace(/\s+/g, " ");
    if (name.length < 2) return "Escribe el nombre del buque provisional";
    const f = await sb.from("vessels").select("id").ilike("name", name.replace(/[%_]/g, "")).limit(1);
    let vesselId: string | undefined = f.data?.[0]?.id;
    if (!vesselId) {
      const ins = await sb.from("vessels").insert({ name }).select("id").single();
      if (ins.error) return ins.error.message;
      vesselId = ins.data.id;
    }
    const v = await sb.from("voyages").select("id").eq("vessel_id", vesselId).eq("voyage_no", "PROVISIONAL").limit(1);
    voyageId = v.data?.[0]?.id ?? "";
    if (!voyageId) {
      const ins = await sb.from("voyages").insert({ vessel_id: vesselId, voyage_no: "PROVISIONAL", carrier: PROV_CARRIER, port_loading: ports.loading, port_discharge: ports.discharge }).select("id").single();
      if (ins.error) return ins.error.message;
      voyageId = ins.data.id; fresh = true;
    }
  } else {
    const v = await sb.from("voyages").select("port_loading, port_discharge").eq("id", voyageId).single();
    if (v.data) ports = { loading: v.data.port_loading, discharge: v.data.port_discharge };
  }
  const s = await sb.from("shipments").select("id").eq("voyage_id", voyageId).like("booking_no", `${PROV_PREFIX}%`).limit(1);
  let shipmentId: string | undefined = s.data?.[0]?.id;
  if (!shipmentId) {
    const ins = await sb.from("shipments").insert({ mode: o.mode, voyage_id: voyageId, booking_no: PROV_PREFIX + voyageId.slice(0, 8), bl_status: "none", port_loading: ports.loading, port_discharge: ports.discharge }).select("id").single();
    if (ins.error) return ins.error.message;
    shipmentId = ins.data.id;
  }
  const hasEv = await sb.from("tracking_events").select("id").eq("voyage_id", voyageId).limit(1);
  if (fresh || !hasEv.data?.length) {
    const e = await sb.from("tracking_events").insert({ voyage_id: voyageId, event_type: o.event, source: "manual", route_progress: o.pct / 100 });
    if (e.error) return e.error.message;
    if (o.eta) { const b = await sb.from("eta_observations").insert({ voyage_id: voyageId, eta: o.eta, source: "manual" }); if (b.error) return b.error.message; }
  }
  const u = await sb.from("vehicles").update({ shipment_id: shipmentId, stage: ev.stage }).in("id", o.carIds);
  return u.error ? u.error.message : null;
}

export async function removeFromWater(sb: any, carId: string): Promise<string | null> {
  const u = await sb.from("vehicles").update({ shipment_id: null, stage: "compra_confirmada" }).eq("id", carId);
  return u.error ? u.error.message : null;
}
