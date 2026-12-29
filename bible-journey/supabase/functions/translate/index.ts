// Administrators only: drafts a translation of one lesson, examination or book guide with Claude.
// The result is always saved as a DRAFT. A person who speaks the language reviews and publishes it.
// Secret needed: ANTHROPIC_API_KEY. Optional: CLAUDE_MODEL.
import Anthropic from "npm:@anthropic-ai/sdk@1.25.0";
import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const LANGUAGES: Record<string, string> = {
  fr: "French. Use the names and terms of the Louis Segond Bible, and address the reader as « vous »",
  rn: "Kirundi (Ikirundi, as written in Burundi). Use Kirundi vocabulary, spelling and grammar only, never Kinyarwanda forms. Use the book names, personal names and terms of the Kirundi Bible (Bibiliya Yera)",
  rw: "Kinyarwanda (as written in Rwanda). Use Kinyarwanda vocabulary, spelling and grammar only, never Kirundi forms. Use the book names, personal names and terms of the Kinyarwanda Bible (Bibiliya Yera)",
  sw: "standard Swahili (Kiswahili sanifu). Use the names and terms of the Swahili Union Version",
  de: "German. Use the names and terms of the Luther Bible, and address the reader politely as „Sie“",
  ar: "Modern Standard Arabic. Use the names and terms of the Van Dyck Bible",
};
const TABLES = { lesson: ["lesson_content", "day"], exam: ["exam_content", "book_id"], book: ["book_content", "book_id"] } as const;
const SKIP = new Set(["id", "type", "cat", "lang", "status", "source", "updated_at", "book_id", "day", "ref"]);

type J = null | string | number | boolean | J[] | { [k: string]: J };
type Item = { n: number; text: string; keywords?: true };

/** Lists every piece of text in the record; answers, ids and structure are never sent, so they cannot be changed. */
function collect(v: J, out: Item[], key = ""): void {
  if (typeof v === "string") { if (v && !SKIP.has(key)) out.push({ n: out.length, text: v }); }
  else if (key === "keywords") (v as string[][]).forEach((g) => out.push({ n: out.length, text: g.join(" | "), keywords: true }));
  else if (Array.isArray(v)) v.forEach((x) => collect(x, out, key));
  else if (v && typeof v === "object") for (const k of Object.keys(v)) if (!SKIP.has(k)) collect(v[k], out, k);
}
function rebuild(v: J, next: () => string, key = ""): J {
  if (typeof v === "string") return v && !SKIP.has(key) ? next() : v;
  if (key === "keywords") return (v as string[][]).map(() => next().split("|").map((s) => s.trim()).filter(Boolean));
  if (Array.isArray(v)) return v.map((x) => rebuild(x, next, key));
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).map((k) => [k, SKIP.has(k) ? v[k] : rebuild(v[k], next, k)]));
  return v;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: { user } } = await db.auth.getUser(req.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "");
  if (!user) return json({ error: "not_signed_in" }, 401);
  const { data: admin } = await db.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
  const { data: prof } = await db.from("profiles").select("blocked").eq("id", user.id).single();
  if (!admin || prof?.blocked) return json({ error: "not_admin" }, 403);

  const input = await req.json().catch(() => ({})) as { kind?: keyof typeof TABLES; id?: string | number; lang?: string };
  const target = input.kind && TABLES[input.kind];
  if (!target || !input.lang || !LANGUAGES[input.lang] || input.id == null) return json({ error: "bad_request" }, 400);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ error: "ai_not_configured" }, 503);

  const [table, idColumn] = target;
  const { data: source } = await db.from(table).select("*").eq(idColumn, input.id).eq("lang", "en").maybeSingle();
  if (!source) return json({ error: "not_found" }, 404);
  const { data: existing } = await db.from(table).select("status").eq(idColumn, input.id).eq("lang", input.lang).maybeSingle();
  if (existing?.status === "published") return json({ error: "already_published" }, 409);

  const items: Item[] = [];
  collect(source as J, items);
  const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY")! });
  try {
    const stream = client.beta.messages.stream({
      model: Deno.env.get("CLAUDE_MODEL") ?? "claude-opus-5-6",
      max_tokens: 64000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "medium",
        format: {
          type: "json_schema",
          schema: {
            type: "object", additionalProperties: false, required: ["items"],
            properties: { items: { type: "array", items: { type: "object", additionalProperties: false, required: ["n", "text"], properties: { n: { type: "integer" }, text: { type: "string" } } } } },
          },
        },
      },
      system: `You translate Bible lessons for ordinary readers, many of whom have little schooling. Translate from English into ${LANGUAGES[input.lang]}.
Keep the meaning exactly, in simple, natural, reverent language; never add or remove teaching. Keep each item's number and return one item for every item given.
Bible references inside the text keep their chapter and verse numbers; write the book name as the target Bible does.
Items marked "keywords" are used to mark a learner's short written answer: do not translate them word for word. Give 3 to 6 word beginnings, separated by " | ", that a learner answering in the target language would most likely write for that idea.
A native speaker will review your work.`,
      messages: [{ role: "user", content: JSON.stringify(items) }],
    });
    const final = await stream.finalMessage();
    if (final.stop_reason !== "end_turn") return json({ error: `ai_${final.stop_reason}` }, 502);
    const text = final.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const got = new Map((JSON.parse(text).items as Item[]).map((i) => [i.n, i.text]));
    if (items.some((i) => !got.get(i.n)?.trim())) return json({ error: "ai_incomplete" }, 502);
    let n = 0;
    const row = rebuild(source as J, () => got.get(n++)!) as Record<string, J>;
    delete row.updated_at;
    const { error } = await db.from(table).upsert({ ...row, lang: input.lang, status: "draft", source: "ai" });
    if (error) throw new Error(error.message);
    return json({ ok: true });
  } catch (e) {
    const code = e instanceof Anthropic.AuthenticationError ? "ai_not_configured" : e instanceof Anthropic.RateLimitError ? "ai_busy" : "ai_error";
    await db.from("issues").insert({ kind: "system", message: `Translation ${input.kind} ${input.id} ${input.lang}: ${code}`, detail: String(e instanceof Error ? e.message : e).slice(0, 1000) });
    return json({ error: code }, 502);
  }
});
