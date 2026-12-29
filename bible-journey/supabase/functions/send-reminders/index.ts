// Study reminders by web push.
//  GET              → the public push key the browser needs (created on first use and kept in the database)
//  POST + secret    → sends every reminder that is due; called by the database timer (pg_cron)
//  POST + user token → sends one test notification to that person's own devices
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const url = Deno.env.get("SUPABASE_URL")!;
const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

async function keys() {
  let { data, error } = await db.rpc("push_config");
  if (error) throw new Error(error.message);
  const here = `${Deno.env.get("PUBLIC_FUNCTIONS_URL") ?? `${url}/functions/v1`}`;
  if (!data.vapid_public || data.functions_url !== here) {
    const k = webpush.generateVAPIDKeys();
    ({ data, error } = await db.rpc("push_config", { p_public: k.publicKey, p_private: k.privateKey, p_url: here }));
    if (error) throw new Error(error.message);
  }
  return data as { vapid_public: string; vapid_private: string };
}

type Note = { user_id: string; kind: string; title: string; body: string; lang: string };

async function deliver(notes: Note[]) {
  if (!notes.length) return { sent: 0, removed: 0, failed: 0 };
  const k = await keys();
  // Push services want a contact address; a local test server has only an http address.
  const subject = Deno.env.get("PUSH_CONTACT") ?? (url.startsWith("https:") ? url : "https://localhost");
  const { data: subs } = await db.from("push_subscriptions").select("*").in("user_id", [...new Set(notes.map((n) => n.user_id))]);
  const jobs = notes.flatMap((n) => (subs ?? []).filter((s) => s.user_id === n.user_id).map((s) => ({ n, s })));
  let sent = 0, removed = 0, failed = 0;
  const problems = new Set<string>();
  for (let i = 0; i < jobs.length; i += 50) {
    await Promise.all(jobs.slice(i, i + 50).map(async ({ n, s }) => {
      const payload = JSON.stringify({ title: n.title, body: n.body, lang: n.lang, dir: n.lang === "ar" ? "rtl" : "ltr", tag: `study-${n.kind}`, url: "/" });
      try {
        // A reminder is only useful around its time, so the push service drops it after an hour.
        // The library encrypts and signs; the platform's own fetch sends (Node's https module is restricted here).
        const r = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
          { vapidDetails: { subject, publicKey: k.vapid_public, privateKey: k.vapid_private }, TTL: n.kind === "missed" ? 14400 : Math.max(Number(n.kind) * 60, 300), urgency: "high" });
        const res = await fetch(r.endpoint, { method: "POST", headers: r.headers as Record<string, string>, body: new Uint8Array(r.body as Uint8Array), signal: AbortSignal.timeout(10000) });
        if (!res.ok) throw Object.assign(new Error((await res.text()).slice(0, 150)), { statusCode: res.status });
        await res.body?.cancel();
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) { removed++; await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint); }
        else { failed++; problems.add(`${status ?? ""} ${(e as Error).message}`.slice(0, 200)); }
      }
    }));
  }
  if (failed) await db.from("issues").insert({ kind: "system", message: `Reminders: ${failed} could not be delivered`, detail: [...problems].join("\n").slice(0, 4000) });
  return { sent, removed, failed };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    if (req.method === "GET") return json({ key: (await keys()).vapid_public });
    const secret = req.headers.get("x-cron-secret");
    if (secret) {
      const { data: ok } = await db.rpc("check_cron_secret", { p: secret });
      if (!ok) return json({ error: "forbidden" }, 403);
      const { data, error } = await db.rpc("claim_due_reminders");
      if (error) throw new Error(error.message);
      return json(await deliver(data as Note[]));
    }
    const { data: { user } } = await db.auth.getUser(req.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "");
    if (!user) return json({ error: "not_signed_in" }, 401);
    const { data: p } = await db.from("profiles").select("language, blocked").eq("id", user.id).single();
    if (!p || p.blocked) return json({ error: "account_blocked" }, 403);
    const { data: t } = await db.from("notification_templates").select("*").eq("kind", "5").in("lang", [p.language, "en"]);
    const pick = t?.find((x) => x.lang === p.language) ?? t?.[0];
    return json(await deliver([{ user_id: user.id, kind: "5", title: pick?.title ?? "Bible Journey", body: pick?.body ?? "", lang: pick?.lang ?? "en" }]));
  } catch (e) {
    await db.from("issues").insert({ kind: "system", message: "Reminders function failed", detail: String((e as Error).message).slice(0, 1000) });
    return json({ error: "server" }, 500);
  }
});
