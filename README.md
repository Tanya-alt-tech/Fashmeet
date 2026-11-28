# Fashmeet

Find your style tribe, then meet them at real Style Circles.

Plain HTML + JavaScript (no build step), **Supabase** for accounts, photos, chat and data, hosted on **Cloudflare** from a **GitHub** repo. Same setup as Vazuva.

---

## What's in the box

| Page | What it does |
|---|---|
| `index.html` | Landing page: 3D hero ring, How it works, zoomable 3D constellation, live Style Circles, Studio, live founding-spots counter |
| `quiz.html` | 1-minute Style DNA quiz. Result is saved to the profile at sign-up, and can be shared |
| `signup.html` | Sign up (3 steps), log in, forgot / reset password, finish profile (for Google sign-ins) |
| `app.html` | Member home: 3D Fit Wall (post, react, Steal the look, report), this week's games, style twins, next Circle, tribe rooms |
| `compete.html` | Fit of the Day (daily crown + voting coverflow), Twin Fits Challenge (custom team names, head-to-head votes, weekly leaderboard), Campus vs Campus (3D podium, rep your campus, Campus MVP) |
| `connect.html` | Connect: request, accept / not now, private 1-on-1 live chat, block, report |
| `profile.html` | Profiles: closet, Style DNA, badges (founding, Fit of the Day, Twin Fits, Campus MVP, weekly streaks), Connect button, edit your profile |
| `rooms.html` | Live group chat for each tribe |
| `circles.html` | Style Circles: RSVP with capacity limits, add to calendar, share my plans |
| `studio.html` | Studio packages (₹249 / ₹399 / ₹499) and booking requests, then WhatsApp |
| `admin.html` | For you and your partner: approve fits, handle reports, ban, bookings, create Circles, member list |
| `manifest.webmanifest`, `sw.js`, `offline.html` | Makes Fashmeet installable on the home screen (full screen, own icon, offline page) |
| `terms.html`, `privacy.html` | Plain-language starting points. Fill in the `[BRACKETS]` |
| `supabase/schema.sql` | The whole database, security rules and photo storage in one file |
| `supabase/schema_v2_features.sql` | Games + Connect tables. Run after `schema.sql` (already applied to the live project) |

Safety built in: 18+ checkbox, every fit reviewed before it goes public, report buttons on fits/messages/profiles, bans, Circles only in public places, photo location data stripped on the phone before upload, security rules on every table, and security headers (`public/_headers`).

---

## Setup (about 30 minutes)

### 1. Create the Supabase project
1. Go to supabase.com → **New project**. Name it `fashmeet`. For region, pick **Mumbai (ap-south-1)** so it's fast in India.
2. Save the database password somewhere safe.

### 2. Create the database
1. In Supabase: **SQL Editor → New query**.
2. Open `supabase/schema.sql`, copy everything, paste, and click **Run**. You should see "Success".

This creates all tables, security rules, the founding-member counter, photo storage buckets and live chat.
3. Then do the same with `supabase/schema_v2_features.sql` (Fit of the Day, Twin Fits, Campus vs Campus, Connect).

### 3. Connect the website to Supabase
1. In Supabase: **Project Settings → API**. Copy the **Project URL** and the **anon public** key.
2. Open `public/assets/js/config.js` and paste them in.
3. Put your business WhatsApp number in `WHATSAPP_NUMBER` (country code + number, no `+`, for example `919876543210`).

The anon key is meant to be public. The security rules in the database protect the data. **Never** put the `service_role` key in the website.

### 4. Set up login emails
In Supabase: **Authentication → URL Configuration**
- **Site URL**: your live address, for example `https://fashmeet.yourdomain.com`
- **Redirect URLs**: add `https://YOUR-SITE/**` (and `http://localhost:3000/**` for testing)

Optional: **Authentication → Emails** to make the confirmation email say "Welcome to Fashmeet".

### 5. (Optional) Google login
1. Google Cloud Console → create an OAuth client (Web). Authorised redirect URI: the one Supabase shows under **Authentication → Providers → Google**.
2. Paste the Client ID and Secret into Supabase and enable Google.
3. In `config.js` set `GOOGLE_LOGIN = true`.

### 6. Test it on your laptop
The pages use modern JavaScript modules, so they need a tiny local server. Double-clicking `index.html` won't work. From the `fashmeet` folder:
```
npx serve public -l 3000
```
Then open http://localhost:3000. (Or use the VS Code "Live Server" extension on the `public` folder.)

### 7. Put it on GitHub
Create a new repository (for example `fashmeet`) on your GitHub account and upload the **whole `fashmeet` folder** (including `wrangler.jsonc`).

### 8. Go live on Cloudflare
1. Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → pick `fashmeet`.
2. It reads `wrangler.jsonc` and serves the `public` folder. Click **Deploy**.
3. **Settings → Domains** → add your domain (for example `fashmeet.yourdomain.com`).
4. Go back to step 4 and make sure your live address is in the Supabase Redirect URLs.

### 9. Make yourself (and your partner) admin
Sign up on your live site, then in Supabase **SQL Editor** run:
```sql
update public.profiles set is_admin = true where handle in ('your.handle', 'partner.handle');
```
Log out and back in. You'll see **Admin** in the menu.

---

## Before launch day
- [ ] In **Admin → Circles**, publish the **Fashmeet Launch Circle** (date, public venue, capacity). It shows on the landing page straight away.
- [ ] Replace the placeholder photos in `public/assets/img/` with photos you have the rights to (your own shoots, AI-generated looks, or members who said yes). Keep the same file names, or update them in `core.js`, `landing.js`, `quiz.js` and `studio.js`.
- [ ] Fill in `[BRACKETS]` in `terms.html` and `privacy.html`.
- [ ] Ask 10 well-dressed friends to sign up and post a fit **before** you announce. Approve their fits so the Fit Wall looks alive.
- [ ] Test the full path on your phone: quiz → sign up → confirm email → post a fit → approve it in Admin → RSVP to the launch Circle → book a Studio shoot.

## Daily routine (10 minutes)
1. **Admin → Fits to review**: approve or reject. Tick "Shot by Fashmeet Studio" for your shoots (gold badge).
2. **Admin → Twin Fits**: approve teams so they join the matchups. On Monday, message last week's top team about their free Twin shoot.
3. **Admin → Reports**: remove content or ban if needed, then close. Admins only see a private message if someone reported that exact message.
4. **Admin → Studio bookings**: confirm on WhatsApp, collect UPI, then mark confirmed / done.

## Things to know
- **The founding badge** goes automatically to the first 100 accounts, numbered #1 to #100. That includes your own and your partner's accounts.
- **Free Supabase plan** is plenty for launch. Check the current limits on supabase.com. Free projects can pause after a period of no activity, so open the site now and then before launch, or upgrade once you're live.
- **Fit photos** are stored in a public bucket at long random links. Pending fits aren't shown anywhere on the site, but someone who had the exact link could open the file.
- **Not built yet (on purpose, see the ideas backlog):** 1-on-1 chats, Twin Fits Challenge, Campus vs Campus, Fit of the Day voting, paid Circle tickets, Fashmeet Plus, QR check-in. Add them once you have a few hundred active members.
