// loveee.lol backend: one Vercel serverless function that handles every /api/<action> route.
const crypto = require("crypto");
const { createClient } = require("@supabase/supabase-js");
const { Resend } = require("resend");

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
const resend = new Resend(process.env.RESEND_API_KEY);
const SECRET = process.env.APP_SECRET;
const ADMIN = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const FROM = process.env.MAIL_FROM || "loveee.lol <hello@loveee.lol>";
const SITE = process.env.SITE_URL || "https://loveee.lol";
const RETENTION_DAYS = 30;

/* ---------- helpers ---------- */
const mac = s => crypto.createHmac("sha256", SECRET).update(s).digest("base64url");
function sign(p, ttlSec) {
  const body = Buffer.from(JSON.stringify({ ...p, iat: Date.now(), exp: Date.now() + ttlSec * 1000 })).toString("base64url");
  return body + "." + mac(body);
}
function verify(t, purpose) {
  try {
    const [body, sig] = String(t || "").split(".");
    if (!body || !sig) return null;
    const a = Buffer.from(sig), b = Buffer.from(mac(body));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const p = JSON.parse(Buffer.from(body, "base64url").toString());
    return p.exp > Date.now() && p.purpose === purpose ? p : null;
  } catch { return null; }
}
const bearer = req => (req.headers.authorization || "").replace(/^Bearer /, "");
const asUser = req => verify(bearer(req), "user");
const asAdmin = req => verify(bearer(req), "admin");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = e => String(e || "").trim().toLowerCase();
const okEmail = e => /^[^\s@,()<>]+@[^\s@,()<>]+\.[^\s@,()<>]{2,}$/.test(e) && e.length <= 254;
const cut = (s, n) => String(s || "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);
const fail = (res, code, message) => res.status(code).json({ success: false, message });
const hash = (code, email) => crypto.createHash("sha256").update(code + ":" + email + ":" + SECRET).digest("hex");
const norm = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const fmt = id => id.match(/.{4}/g).join("-");
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const newId = () => Array.from({ length: 12 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join("");
const isJpeg = (s, max) => typeof s === "string" && s.startsWith("data:image/jpeg;base64,") && s.length < max;
const validPhotos = p => Array.isArray(p) && p.length === 5 && p.every(x => isJpeg(x, 300000));
const shell = inner => `<div style="background:#f4e9de;padding:28px 12px;font-family:Georgia,serif;color:#2a1a1c"><div style="max-width:480px;margin:0 auto;background:#fbf5ee;border:1px solid #dfcdbd;border-radius:14px;padding:28px">${inner}<p style="font-size:12px;color:#8a7274;margin-top:24px">loveee.lol</p></div></div>`;

async function limit(key, max, sec) {
  const now = Date.now();
  const { data } = await sb.from("rate").select("*").eq("key", key).maybeSingle();
  if (!data || new Date(data.reset_at).getTime() < now) {
    await sb.from("rate").upsert({ key, count: 1, reset_at: new Date(now + sec * 1000).toISOString() });
    return true;
  }
  if (data.count >= max) return false;
  await sb.from("rate").update({ count: data.count + 1 }).eq("key", key);
  return true;
}

async function logMail(kind, to, subject, status, session_id, error) {
  const { error: e } = await sb.from("email_log").insert({ kind, to_email: to, subject, status, session_id: session_id || null, error: error ? String(error).slice(0, 300) : null });
  if (e) console.error("email_log insert failed", e);
}

async function sendStrip(s, to, keepLine = "") {
  const html = shell(`<h2 style="font-weight:normal">Your strip is ready</h2>
<p>${esc(s.p1_city)} &amp; ${esc(s.p2_city)}</p>
<p><b>${esc(s.p1_city)} wrote:</b><br><i>${esc(s.p1_note || "(no note)")}</i></p>
<p><b>${esc(s.p2_city)} wrote:</b><br><i>${esc(s.p2_note || "(no note)")}</i></p>
<p>Your strip is attached to this email as a JPG.</p>${keepLine}`);
  const rcpts = [...new Set(to)], subject = `Your strip: ${s.p1_city} & ${s.p2_city}`;
  const { error } = await resend.emails.send({
    from: FROM, to: rcpts, subject, html,
    attachments: [{ filename: "loveee-strip.jpg", content: s.final_strip.split(",")[1] }]
  });
  for (const r of rcpts) await logMail("strip", r, subject, error ? "failed" : "sent", s.id, error && JSON.stringify(error));
  if (error) throw new Error(JSON.stringify(error));
}

/* ---------- routes ---------- */
const H = {
  "send-otp": async ({ body, res, ip }) => {
    const email = clean(body.email);
    if (!okEmail(email)) return fail(res, 400, "Enter a valid email address.");
    if (!(await limit("ip-otp:" + ip, 15, 3600)) || !(await limit("em-otp:" + email, 5, 3600)))
      return fail(res, 429, "Too many codes requested. Try again in an hour.");
    const code = String(crypto.randomInt(100000, 1000000));
    const { error: dbErr } = await sb.from("otps").upsert({ email, code_hash: hash(code, email), expires_at: new Date(Date.now() + 600000).toISOString(), attempts: 0 });
    if (dbErr) {
      console.error("otps upsert failed (check SUPABASE_URL / SUPABASE_SERVICE_KEY):", dbErr);
      return fail(res, 500, "Server setup problem: we couldn't save your code. Please try again later.");
    }
    const { error } = await resend.emails.send({
      from: FROM, to: [email], subject: "Your loveee.lol code: " + code,
      html: shell(`<p>Your one-time code is</p><p style="font-size:32px;letter-spacing:6px;font-weight:bold;color:#7a2e3a">${code}</p><p>It expires in 10 minutes. If you didn't ask for it, you can ignore this email.</p>`)
    });
    await logMail("otp", email, "Login code", error ? "failed" : "sent", null, error && JSON.stringify(error));
    if (error) { console.error(error); return fail(res, 502, "Couldn't send the email. Please try again shortly."); }
    res.json({ success: true, message: "Code sent. Check your inbox and spam folder." });
  },

  "verify-otp": async ({ body, res, ip }) => {
    const email = clean(body.email), code = String(body.otp || "").trim();
    if (!(await limit("ip-ver:" + ip, 30, 3600))) return fail(res, 429, "Too many attempts. Try again later.");
    const { data: row, error: selErr } = await sb.from("otps").select("*").eq("email", email).maybeSingle();
    if (selErr) console.error("otps select failed (check SUPABASE_SERVICE_KEY):", selErr);
    if (!row || new Date(row.expires_at) < new Date() || row.attempts >= 5) {
      console.error("verify rejected:", !row ? "no code saved for this email" : row.attempts >= 5 ? "too many attempts" : "expired");
      return fail(res, 400, "That code is invalid or expired. Request a new one.");
    }
    if (!crypto.timingSafeEqual(Buffer.from(hash(code, email)), Buffer.from(row.code_hash))) {
      await sb.from("otps").update({ attempts: row.attempts + 1 }).eq("email", email);
      return fail(res, 400, "Incorrect code.");
    }
    await sb.from("otps").delete().eq("email", email);
    if (body.admin) {
      if (!ADMIN || email !== ADMIN) return fail(res, 403, "Not authorised.");
      return res.json({ success: true, token: sign({ purpose: "admin", email }, 3600) });
    }
    if (body.marketing === true) await sb.from("subscribers").upsert({ email });
    const { data: sub } = await sb.from("subscribers").select("email").eq("email", email).maybeSingle();
    res.json({ success: true, email, token: sign({ purpose: "user", email }, 7200), subscribed: !!sub });
  },

  "create-session": async ({ body, req, res }) => {
    const u = asUser(req);
    if (!u) return fail(res, 401, "Please verify your email again.");
    if (!validPhotos(body.photos)) return fail(res, 400, "We need exactly 5 photos.");
    const id = newId();
    const { error } = await sb.from("sessions").insert({ id, p1_email: u.email, p1_city: cut(body.city, 20) || "HERE", p1_note: cut(body.secretNote, 280), p1_photos: body.photos });
    if (error) throw error;
    res.json({ success: true, secretCode: fmt(id) });
  },

  "get-session": async ({ body, req, res, ip }) => {
    const u = asUser(req);
    if (!u) return fail(res, 401, "Please verify your email again.");
    if (!(await limit("ip-get:" + ip, 20, 3600))) return fail(res, 429, "Too many tries. Try again later.");
    const { data: s } = await sb.from("sessions").select("status,p1_city,p1_photos").eq("id", norm(body.secretCode)).maybeSingle();
    if (!s) return fail(res, 404, "We couldn't find that code. Check it and try again.");
    if (s.status !== "waiting") return fail(res, 409, "This strip has already been completed.");
    res.json({ success: true, partner1Photos: s.p1_photos, partner1City: s.p1_city });
  },

  "complete-session": async ({ body, req, res }) => {
    const u = asUser(req);
    if (!u) return fail(res, 401, "Please verify your email again.");
    if (!isJpeg(body.finalStripBase64, 3000000)) return fail(res, 400, "The strip image is invalid or too large.");
    const { data: s, error } = await sb.from("sessions").update({
      status: "completed", completed_at: new Date().toISOString(), p2_email: u.email,
      p2_city: cut(body.city, 20) || "THERE", p2_note: cut(body.secretNote, 280),
      caption: cut(body.customCaption, 55), filter: cut(body.filterUsed, 20), final_strip: body.finalStripBase64
    }).eq("id", norm(body.secretCode)).eq("status", "waiting").select().maybeSingle();
    if (error || !s) return fail(res, 409, "This session isn't available any more.");
    const keep = body.keep === true;
    const keepLine = keep
      ? `<p style="font-size:13px;color:#6b5456">We're keeping a copy for 30 days. You can delete it any time with "My data" on loveee.lol.</p>`
      : `<p style="font-size:13px;color:#6b5456">We've deleted your photos, notes and strip from our servers, so please keep this email.</p>`;
    try { await sendStrip(s, [s.p1_email, s.p2_email], keepLine); }
    catch (e) { console.error(e); return res.json({ success: true, message: "Saved, but the email failed. We've kept your strip so you can resend it from 'My data'." }); }
    if (!keep) await sb.from("sessions").delete().eq("id", s.id);
    res.json({ success: true, message: "Sent." });
  },

  "set-prefs": async ({ body, req, res }) => {
    const u = asUser(req);
    if (!u) return fail(res, 401, "Please verify your email again.");
    if (body.marketing === true) await sb.from("subscribers").upsert({ email: u.email });
    else await sb.from("subscribers").delete().eq("email", u.email);
    res.json({ success: true, subscribed: body.marketing === true, message: body.marketing === true ? "You're subscribed to updates." : "You're unsubscribed and your email was removed from the list." });
  },

  "resend-mine": async ({ req, res }) => {
    const u = asUser(req);
    if (!u) return fail(res, 401, "Please verify your email again.");
    if (!(await limit("resend:" + u.email, 3, 3600))) return fail(res, 429, "Too many requests. Try again later.");
    const [a, b] = await Promise.all([
      sb.from("sessions").select("*").eq("status", "completed").eq("p1_email", u.email),
      sb.from("sessions").select("*").eq("status", "completed").eq("p2_email", u.email)
    ]);
    const all = [...(a.data || []), ...(b.data || [])].filter((s, i, arr) => arr.findIndex(x => x.id === s.id) === i).slice(0, 5);
    for (const s of all) await sendStrip(s, [u.email]);
    res.json({ success: true, message: all.length ? `Sent ${all.length} strip(s) to ${u.email}.` : "No finished strips found for this email (they're deleted after 30 days)." });
  },

  "delete-data": async ({ req, res }) => {
    const u = asUser(req);
    if (!u || Date.now() - u.iat > 900000) return fail(res, 401, "Please verify your email again, then delete.");
    await sb.from("sessions").delete().eq("p1_email", u.email);
    await sb.from("sessions").delete().eq("p2_email", u.email);
    await sb.from("subscribers").delete().eq("email", u.email);
    await sb.from("otps").delete().eq("email", u.email);
    await sb.from("email_log").delete().eq("to_email", u.email);
    res.json({ success: true, message: "Done. Everything linked to this email was deleted. Copies already in inboxes can't be recalled." });
  },

  "admin-data": async ({ req, res }) => {
    if (!asAdmin(req)) return fail(res, 401, "Admin session expired. Log in again.");
    const count = async q => (await q).count || 0;
    const total = await count(sb.from("sessions").select("id", { count: "exact", head: true }));
    const done = await count(sb.from("sessions").select("id", { count: "exact", head: true }).eq("status", "completed"));
    const subs = await count(sb.from("subscribers").select("email", { count: "exact", head: true }));
    const { data: recent } = await sb.from("sessions").select("id,status,created_at,p1_email,p2_email").order("created_at", { ascending: false }).limit(50);
    res.json({ success: true, total, done, subs, recent: recent || [] });
  },

  "admin-resend": async ({ body, req, res }) => {
    if (!asAdmin(req)) return fail(res, 401, "Admin session expired. Log in again.");
    const { data: s } = await sb.from("sessions").select("*").eq("id", norm(body.id)).eq("status", "completed").maybeSingle();
    if (!s) return fail(res, 404, "Completed session not found.");
    await sendStrip(s, [s.p1_email, s.p2_email]);
    res.json({ success: true, message: "Strip re-sent to both partners." });
  },

  "admin-broadcast": async ({ body, req, res }) => {
    if (!asAdmin(req)) return fail(res, 401, "Admin session expired. Log in again.");
    const subject = cut(body.subject, 150), msg = String(body.message || "").slice(0, 5000);
    if (!subject || !msg.trim()) return fail(res, 400, "Add a subject and a message.");
    const { data: subs } = await sb.from("subscribers").select("email");
    const mails = (subs || []).map(({ email }) => ({
      from: FROM, to: [email], subject,
      html: shell(`<div style="line-height:1.6">${esc(msg).replace(/\n/g, "<br>")}</div><p style="font-size:12px;color:#8a7274;margin-top:20px">You're getting this because you opted in. <a href="${SITE}/api/unsubscribe?t=${sign({ purpose: "unsub", email }, 31536000)}">Unsubscribe</a></p>`)
    }));
    for (let i = 0; i < mails.length; i += 100) {
      const chunk = mails.slice(i, i + 100);
      const { error } = await resend.batch.send(chunk);
      for (const m of chunk) await logMail("broadcast", m.to[0], subject, error ? "failed" : "sent", null, error && JSON.stringify(error));
      if (error) { console.error(error); return fail(res, 502, `Stopped after ${i} emails: ${error.message || "send error"}`); }
    }
    res.json({ success: true, message: `Sent to ${mails.length} subscriber(s).` });
  },

  "admin-emails": async ({ body, req, res }) => {
    if (!asAdmin(req)) return fail(res, 401, "Admin session expired. Log in again.");
    let q = sb.from("email_log").select("*").order("created_at", { ascending: false }).limit(200);
    const term = cut(body.q, 100).replace(/[%_,()]/g, "");
    if (term) q = q.ilike("to_email", `%${term}%`);
    const { data } = await q;
    res.json({ success: true, emails: data || [] });
  },

  "admin-session": async ({ body, req, res }) => {
    if (!asAdmin(req)) return fail(res, 401, "Admin session expired. Log in again.");
    const { data: s } = await sb.from("sessions").select("id,status,created_at,p1_email,p2_email,p1_city,p2_city,p1_note,p2_note,caption,final_strip").eq("id", norm(body.id)).maybeSingle();
    if (!s) return fail(res, 404, "Session not found (it may have been deleted after 30 days).");
    res.json({ success: true, session: s });
  }
};

/* ---------- entry point ---------- */
module.exports = async (req, res) => {
  const action = req.query.action;
  try {
    if (action === "unsubscribe") {
      const p = verify(req.query.t, "unsub");
      if (p) await sb.from("subscribers").delete().eq("email", p.email);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.send(shell(p ? "<h2 style='font-weight:normal'>You're unsubscribed</h2><p>We removed your email from our updates list.</p>" : "<p>This link is invalid or has expired.</p>"));
    }
    if (action === "cleanup") {
      if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return fail(res, 401, "No.");
      const cutoff = new Date(Date.now() - RETENTION_DAYS * 86400000).toISOString(), now = new Date().toISOString();
      await sb.from("sessions").delete().lt("created_at", cutoff);
      await sb.from("otps").delete().lt("expires_at", now);
      await sb.from("rate").delete().lt("reset_at", now);
      await sb.from("email_log").delete().lt("created_at", cutoff);
      // One reminder email to Partner 1 if nobody has joined after ~24 hours.
      const { data: waiting } = await sb.from("sessions").select("id,p1_email,p1_city").eq("status", "waiting").is("nudged_at", null)
        .lt("created_at", new Date(Date.now() - 86400000).toISOString()).gt("created_at", cutoff).limit(40);
      let nudged = 0;
      for (const w of waiting || []) {
        const link = `${SITE}/?code=${fmt(w.id)}`, subject = "Your partner hasn't joined your strip yet";
        const { error } = await resend.emails.send({
          from: FROM, to: [w.p1_email], subject,
          html: shell(`<h2 style="font-weight:normal">Still waiting on your partner</h2><p>Your poses from ${esc(w.p1_city)} are saved. Send this link to your partner so they can match them:</p><p><a href="${link}">${link}</a></p><p>Your code: <b>${fmt(w.id)}</b></p><p style="font-size:13px;color:#6b5456">This is a one-time reminder. Your poses are deleted automatically 30 days after you made them.</p>`)
        });
        await logMail("nudge", w.p1_email, subject, error ? "failed" : "sent", w.id, error && JSON.stringify(error));
        if (!error) { await sb.from("sessions").update({ nudged_at: new Date().toISOString() }).eq("id", w.id); nudged++; }
        await new Promise(r => setTimeout(r, 600));
      }
      return res.json({ success: true, nudged });
    }
    const h = H[action];
    if (!h || req.method !== "POST") return fail(res, h ? 405 : 404, "Not found");
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
    await h({ body, req, res, ip });
  } catch (e) {
    console.error(e);
    fail(res, 500, "Something went wrong. Please try again.");
  }
};
