"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

export default function Login() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");

  // El enlace del correo es de un solo uso: si un filtro del correo lo abrió antes, llega aquí como "vencido"
  useEffect(() => {
    if (location.hash.includes("otp_expired")) setMsg("Ese enlace ya se usó o venció. Escribe tu correo y pide uno nuevo; en el correo llega también un código de 6 dígitos que puedes escribir aquí.");
  }, []);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setMsg("Enviando…");
    try {
      const { error } = await createClient().auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${location.origin}/auth/callback`, shouldCreateUser: false },
      });
      if (error) setMsg(`No se pudo enviar el enlace: ${error.message}`);
      else { setSent(true); setMsg("Revisa tu correo: te enviamos un enlace de acceso. Si el enlace falla, escribe aquí el código de 6 dígitos que viene en el mismo correo."); }
    } catch (err) {
      setMsg(`Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setMsg("Verificando…");
    const { error } = await createClient().auth.verifyOtp({ email: email.trim(), token: code.replace(/\s+/g, ""), type: "email" });
    if (error) return setMsg(`Código inválido o vencido: ${error.message}`);
    location.href = "/mapa";
  }

  return (
    <main className="min-h-screen grid place-items-center">
      <div className="w-80 space-y-4">
        <h1 className="text-xs tracking-[0.3em] text-white/60">DOMINGO CONTROL</h1>
        <form onSubmit={send} className="space-y-4">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo"
            className="w-full bg-transparent border border-white/20 px-3 py-2 outline-none focus:border-white" />
          <button type="submit" className="w-full border border-white px-3 py-2 hover:bg-white hover:text-black">{sent ? "Enviar otro enlace" : "Entrar"}</button>
        </form>
        {sent && (
          <form onSubmit={verify} className="space-y-3 pt-2 border-t border-white/15">
            <input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="código de 6 dígitos"
              className="w-full bg-transparent border border-white/20 px-3 py-2 outline-none focus:border-white tracking-widest" />
            <button type="submit" disabled={code.replace(/\s+/g, "").length < 6} className="w-full border border-white/50 px-3 py-2 hover:bg-white hover:text-black disabled:opacity-40">Entrar con el código</button>
          </form>
        )}
        {msg && <p className="text-sm text-white/60">{msg}</p>}
      </div>
    </main>
  );
}
