# loveee.lol

An online photobooth for long-distance couples. One partner takes five poses, the other matches them from somewhere else, and both get a finished photobooth strip by email.

**Live site:** https://loveee.lol

## How it works

1. Partner 1 verifies their email, takes 5 poses and writes a private note.
2. They share a link or a 12-character code.
3. Partner 2 verifies their email. Partner 1's poses appear beside their camera so they can match each one.
4. Partner 2 picks a filter, frame and caption. Both partners receive the strip and both notes by email.

## Tech

| Part | Tool |
|---|---|
| Frontend | Plain HTML, CSS and JavaScript (no build step) |
| Hosting and API | Vercel (static files and one serverless function) |
| Database | Supabase (Postgres) |
| Email | Resend |

## Project structure

```
index.html        Public site
admin.html        Admin portal (unlisted, noindex)
privacy.html      Privacy policy
og.png            Link preview image (1200x630)
icon-192.png, icon-512.png, manifest.webmanifest, sw.js   Install-as-app (PWA) files
music.mp3         Background music (see Credits)
api/[action].js   Backend: every /api/<action> route
supabase.sql      Database tables
vercel.json       Function settings and daily cleanup cron
package.json      Backend dependencies
```

## Features

- Strip layouts (classic 5, short 4, wide), filters, frames, stickers, optional "days apart" counter
- Occasion frames: Valentine's, Christmas, Anniversary, New Year
- Download and share the finished strip (native share sheet on phones)
- One reminder email to Partner 1 if their partner hasn't joined after about a day
- Vercel Web Analytics (cookieless page-view stats; enable it in the Vercel dashboard)
- Installable as a phone app (PWA, network-first so updates show immediately)
- Keep-or-delete choice, "My data" page, opt-in updates, admin portal with email log

## Setup

1. **Supabase:** create a project, then run `supabase.sql` in the SQL Editor. Copy the Project URL and the `service_role` key (Project Settings, API).
2. **Resend:** add and verify your domain (DNS records), then create an API key.
3. **Vercel:** import this repo and add these environment variables:

| Name | Value |
|---|---|
| `SUPABASE_URL` | Supabase Project URL |
| `SUPABASE_SERVICE_KEY` | Supabase `service_role` key (secret) |
| `RESEND_API_KEY` | Resend API key |
| `APP_SECRET` | Long random string (40+ characters) |
| `CRON_SECRET` | A different long random string |
| `ADMIN_EMAIL` | The only email allowed into `/admin.html` |
| `MAIL_FROM` | `loveee.lol <hello@loveee.lol>` |
| `SITE_URL` | `https://loveee.lol` |

4. Deploy (or redeploy after adding variables).

Never commit keys or secrets. They belong only in Vercel's environment variables.

## Privacy and security

- After a strip is made, the user chooses whether we keep a copy. If not, photos, notes and the strip are deleted right after the email is sent. If yes (or if a partner never joins), they are deleted automatically after 30 days (daily cron).
- Emails are saved for marketing only if the user opts in, and they can opt out or delete all their data from "My data" on the home page.
- One-time codes expire in 10 minutes, allow 5 attempts, and are rate limited per email and IP.
- Session codes are 12 random characters, and database tables are locked with row level security (only the server key can access them).
- User text is HTML-escaped in emails, and the admin page builds its lists without `innerHTML`.

## Admin

Open `/admin.html` and log in with the email code sent to `ADMIN_EMAIL`. You can see counts, resend a strip, and email opted-in subscribers.

## Credits

- Music: "Piano Beauty" by Vitalii Iegorov from [Pixabay](https://pixabay.com/music/classical-piano-piano-beauty-645793/), used under the Pixabay Content License.
- Fonts: Fraunces and DM Sans via Google Fonts.

## License

All rights reserved unless you add a license file. If you want others to reuse the code, add an open-source license such as MIT. Third-party assets (the music) keep their own licenses.
