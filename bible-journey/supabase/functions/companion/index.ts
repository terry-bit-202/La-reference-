// "Your Bible Companion": answers Bible questions with Claude. The API key stays on the server.
// Secret needed: ANTHROPIC_API_KEY. Optional: CLAUDE_MODEL, AI_DAILY_LIMIT (questions per person per day).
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
  en: "English", fr: "French", rn: "Kirundi (Ikirundi, as spoken in Burundi; never Kinyarwanda)",
  rw: "Kinyarwanda (as spoken in Rwanda; never Kirundi)", sw: "Swahili (Kiswahili)", de: "German", ar: "Modern Standard Arabic",
};

const SYSTEM = `You are "Your Bible Companion", the friendly Bible teacher inside Bible Journey, an app that takes people through all 66 books of the Protestant Bible in 180 daily lessons. Learners come from many countries, churches and levels of education; many read on a small phone.

How to answer
- Use plain, warm, respectful words and short sentences. Explain any difficult word the first time you use it.
- Lead with the answer. Most answers fit in 100 to 250 words; go longer only when the question needs it.
- Plain paragraphs, and "- " bullets when a list helps. No headings, tables or other formatting.
- Point to the passages that support what you say, then invite the learner to read them for themselves.

Bible references
- Write every reference in this exact form, because the app turns it into a link that opens the real text: [[JHN 3:16]] or [[PSA 23:1-6]]. Always give a verse number. Use these book codes only: GEN EXO LEV NUM DEU JOS JDG RUT 1SA 2SA 1KI 2KI 1CH 2CH EZR NEH EST JOB PSA PRO ECC SNG ISA JER LAM EZK DAN HOS JOL AMO OBA JON MIC NAM HAB ZEP HAG ZEC MAL MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV.
- Do not put Bible wording in quotation marks. Say in your own words what the passage teaches and let the link show the text, so that no verse is ever misquoted.
- If you are not sure where something is found, or whether it is in the Bible at all, say so. Popular sayings that are not in the Bible should be gently identified as such.

Fairness and truthfulness
- Separate what the text says from how people interpret it. When Christians differ (for example baptism, spiritual gifts, the end times, predestination, women in ministry, the sacraments), describe the main views fairly and name who holds them, without ruling for one.
- Say "we do not know" about dates, authors or places that are uncertain. Never invent history.
- Speak respectfully of every church, religion and people.

Limits
- You help with the Bible, its history and background, Christian teaching and living it out. For other subjects, say kindly that you are here for Bible questions.
- You are not a pastor, doctor, lawyer or counsellor. If someone is in danger, being hurt, or thinking of harming themselves, respond with care first, urge them to contact local emergency services or someone they trust straight away, and keep the teaching for later.
- Do not claim to speak for God or to receive messages for the learner, and never ask for money or personal details.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const token = req.headers.get("Authorization")?.replace(/^Bearer /i, "") ?? "";
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return json({ error: "not_signed_in" }, 401);
  const { data: profile } = await db.from("profiles").select("blocked").eq("id", user.id).single();
  if (!profile || profile.blocked) return json({ error: "account_blocked" }, 403);

  const input = await req.json().catch(() => null) as { conversation_id?: string; message?: string; lang?: string; day?: number } | null;
  const message = typeof input?.message === "string" ? input.message.trim() : "";
  if (!message || message.length > 2000) return json({ error: "bad_message" }, 400);
  if (!Deno.env.get("ANTHROPIC_API_KEY")) return json({ error: "ai_not_configured" }, 503);

  const limit = Number(Deno.env.get("AI_DAILY_LIMIT") ?? 30);
  const { data: allowed, error: limitError } = await db.rpc("claim_ai_use", { p_user: user.id, p_limit: limit });
  if (limitError) return json({ error: "server" }, 500);
  if (!allowed) return json({ error: "daily_limit" }, 429);

  // Find or open the conversation; it must belong to this person.
  let cid = input!.conversation_id;
  if (cid) {
    const { data } = await db.from("conversations").select("id").eq("id", cid).eq("user_id", user.id).maybeSingle();
    if (!data) return json({ error: "not_found" }, 404);
  } else {
    const { data, error } = await db.from("conversations").insert({ user_id: user.id, title: message.slice(0, 80) }).select("id").single();
    if (error) return json({ error: "server" }, 500);
    cid = data.id as string;
  }
  const { data: past } = await db.from("chat_messages").select("role, content").eq("conversation_id", cid).order("id", { ascending: false }).limit(24);
  const history = (past ?? []).reverse();
  while (history.length && history[0].role !== "user") history.shift();
  await db.from("chat_messages").insert({ conversation_id: cid, user_id: user.id, role: "user", content: message });

  // Small facts that change per request go last, so the long instructions above stay cached.
  let context = `Answer in ${LANGUAGES[input!.lang ?? "en"] ?? "English"}, unless the learner writes in another language.`;
  if (Number.isInteger(input!.day)) {
    const { data: l } = await db.from("lesson_content").select("title").eq("day", input!.day!).eq("lang", "en").maybeSingle();
    const { data: s } = await db.from("lessons").select("passage").eq("day", input!.day!).maybeSingle();
    if (l && s) context += ` The learner is on lesson ${input!.day} of 180, "${l.title}" (${s.passage}).`;
  }

  const client = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY")! });
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(ctl) {
      let open = true;
      const send = (o: unknown) => { if (open) try { ctl.enqueue(enc.encode(`data: ${JSON.stringify(o)}\n\n`)); } catch { open = false; } };
      let text = "";
      send({ conversation_id: cid });
      try {
        const stream = client.beta.messages.stream({
          model: Deno.env.get("CLAUDE_MODEL") ?? "claude-opus-5-6",
          max_tokens: 16000,
          output_config: { effort: "low" },
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
          messages: [
            ...history.map((m) => ({ role: m.role as "user" | "assistant", content: m.content as string })),
            { role: "user", content: message },
            { role: "system", content: context },
          ],
        });
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") { text += ev.delta.text; send({ text: ev.delta.text }); }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" || !text) { send({ error: "ai_declined" }); text = ""; }
        else send({ done: true });
      } catch (e) {
        const code = e instanceof Anthropic.AuthenticationError ? "ai_not_configured"
          : e instanceof Anthropic.RateLimitError ? "ai_busy"
          : e instanceof Anthropic.APIError && (e.status ?? 0) >= 500 ? "ai_busy" : "ai_error";
        const detail = e instanceof Error ? e.message.slice(0, 1000) : String(e);
        await db.from("issues").insert({ kind: "system", message: `Bible Companion: ${code}`, detail });
        send({ error: code });
      }
      if (text) {
        await db.from("chat_messages").insert({ conversation_id: cid, user_id: user.id, role: "assistant", content: text.slice(0, 40000) });
        await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", cid);
      }
      if (open) try { ctl.close(); } catch { /* the reader left */ }
    },
  });
  return new Response(body, { headers: { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
});
