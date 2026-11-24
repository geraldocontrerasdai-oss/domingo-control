"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import type { VehicleCard } from "@/lib/map-data";
import { TRACK_EVENTS } from "@/lib/tracking";
import { isProvBooking, PROV_CARRIER, placeInWater, removeFromWater } from "@/lib/provisional";

/* eslint-disable @typescript-eslint/no-explicit-any */
// Ponerlo en el agua sin BL ni factura: se elige un buque provisional (o se crea) y el estado del viaje.
export default function WaterPanel({ car, onDone }: { car: VehicleCard; onDone: () => void }) {
  const router = useRouter();
  const options = TRACK_EVENTS.filter((e) => e.code !== "booked");
  const [ships, setShips] = useState<{ id: string; name: string }[]>([]);
  const [pick, setPick] = useState("__new");
  const [name, setName] = useState("");
  const [code, setCode] = useState("departed");
  const [pct, setPct] = useState(8);
  const [eta, setEta] = useState("");
  const [mode, setMode] = useState<"container" | "roro">("container");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const prov = isProvBooking(car.booking);
  const free = code === "in_transit" || code === "departed";

  useEffect(() => {
    createClient().from("voyages").select("id, vessel:vessels(name)").eq("carrier", PROV_CARRIER).then(({ data }) => {
      const list = ((data as any[]) ?? []).map((v) => ({ id: v.id, name: (Array.isArray(v.vessel) ? v.vessel[0] : v.vessel)?.name ?? "Buque provisional" }));
      setShips(list); if (list.length) setPick(list[0].id);
    });
  }, []);

  async function go() {
    setBusy(true); setMsg("");
    const err = await placeInWater(createClient(), { carIds: [car.id], voyageId: pick === "__new" ? undefined : pick, vesselName: name, event: code, pct, eta, mode, originPlace: car.origin });
    setBusy(false);
    if (err) return setMsg(err);
    router.refresh(); onDone();
  }
  async function out() {
    setBusy(true);
    const err = await removeFromWater(createClient(), car.id);
    setBusy(false);
    if (err) return setMsg(err);
    router.refresh(); onDone();
  }

  if (prov) {
    return (
      <div className="border border-white/15 p-3 text-xs space-y-2">
        <div className="text-[10px] tracking-[0.2em] text-white/40">BUQUE PROVISIONAL</div>
        <p className="text-white/70">Este vehículo está en el mapa en un buque provisional, sin BL ni booking. Cuando llegue el BL, súbelo en la Bandeja y pasa al buque real.</p>
        <button disabled={busy} onClick={out} className="border border-white/30 px-2 py-1 hover:bg-white hover:text-black disabled:opacity-40">Quitar del buque</button>
        {msg && <p className="text-white/70">{msg}</p>}
      </div>
    );
  }
  if (car.shipmentId) return null;
  const field = "mt-1 w-full bg-black border border-white/30 px-2 py-1.5";
  return (
    <div className="border border-white/15 p-3 text-xs space-y-2">
      <div className="text-[10px] tracking-[0.2em] text-white/40">PONERLO EN EL AGUA (SIN BL NI FACTURA)</div>
      <label className="block"><span className="text-white/50">Buque</span>
        <select value={pick} onChange={(e) => setPick(e.target.value)} className={field}>
          {ships.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          <option value="__new">+ Nuevo buque provisional…</option>
        </select></label>
      {pick === "__new" && (<>
        <label className="block"><span className="text-white/50">Nombre del buque provisional</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Buque provisional · Miguel Iglesias" className={field} /></label>
        <label className="block"><span className="text-white/50">Tipo de carga</span>
          <select value={mode} onChange={(e) => setMode(e.target.value as any)} className={field}><option value="container">Contenedor</option><option value="roro">RORO</option></select></label>
        <label className="block"><span className="text-white/50">Estado del viaje</span>
          <select value={code} onChange={(e) => { setCode(e.target.value); setPct(Math.round(TRACK_EVENTS.find((x) => x.code === e.target.value)!.progress * 100)); }} className={field}>
            {options.filter((o) => mode === "container" || o.roro).map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}</select></label>
        <label className="block"><span className="text-white/50">Posición en la ruta: {pct}%{free ? "" : " (automática)"}</span>
          <input type="range" min={0} max={100} value={pct} disabled={!free} onChange={(e) => setPct(+e.target.value)} className="w-full" /></label>
        <label className="block"><span className="text-white/50">ETA a destino (opcional)</span>
          <input type="date" value={eta} onChange={(e) => setEta(e.target.value)} className={field + " [color-scheme:dark]"} /></label>
      </>)}
      <button disabled={busy} onClick={go} className="border border-white px-3 py-1.5 hover:bg-white hover:text-black disabled:opacity-40">{busy ? "Guardando…" : "Poner en el mapa"}</button>
      <p className="text-white/35">Los demás vehículos que elijas en este mismo buque se agrupan juntos. El estado se cambia después con "Actualizar estado del buque" en el mapa.</p>
      {msg && <p className="text-white/70">{msg}</p>}
    </div>
  );
}
