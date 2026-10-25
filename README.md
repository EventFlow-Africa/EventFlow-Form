# EventFlow Forms

A form builder with AI for event conveners, schools, churches and small businesses, mainly in Nigeria and across Africa. People sign up, create a form (from a template, from scratch, with AI, or by importing one), publish a link, and collect responses. Prices are in naira (₦).

> **Status:** active development. See [Project status](#project-status) for what is finished, what needs testing, and what is still to build.

---

## Contents
1. [What it does](#what-it-does)
2. [Plans](#plans)
3. [Tech stack](#tech-stack)
4. [Getting started](#getting-started)
5. [Environment variables](#environment-variables)
6. [Firebase setup](#firebase-setup)
7. [Resend (email) setup](#resend-email-setup)
8. [Scheduled jobs](#scheduled-jobs)
9. [Project structure](#project-structure)
10. [How the app works](#how-the-app-works)
11. [Database (Firestore)](#database-firestore)
12. [API routes](#api-routes)
13. [Roles and permissions](#roles-and-permissions)
14. [Rules every developer must follow](#rules-every-developer-must-follow)
15. [Custom domains and embedding](#custom-domains-and-embedding)
16. [Email system](#email-system)
17. [Testing guide](#testing-guide)
18. [Deployment](#deployment)
19. [Troubleshooting](#troubleshooting)
20. [Project status](#project-status)

---

## What it does

**For form creators**
- Sign up with email and password or Google, finish a short onboarding, and land in a workspace dashboard.
- Create a form from **30 built-in templates**, from a blank form, with an **AI builder** (describe it in plain language), or by **importing** from a screenshot, PDF or pasted text.
- Edit with a visual builder: 14 question types, including **Name** (first, middle, last) and **Address** (street, city, state, LGA, postal code, country), with Country → State → LGA lists for Nigeria.
- Strict input checks as people type (phone numbers accept only digits and `+ ( ) - .`, names accept only letters, and so on), repeated on the server.
- Design controls: theme colour, font, uploaded logo, header and background images (2 MB maximum, upload only), template designs, question icons.
- Choose what happens after submission: thank-you message, redirect to a link, or redirect based on an answer.
- Publish with a public link (`/f/{slug}`), copy and share it, open it, embed it, or put it on a custom domain.
- Review **responses** (table, summary, CSV export), **contacts** (people found in responses) and usage.
- Team workspaces: invite people with roles, shared forms and plan.
- Email sequences: a confirmation email plus timed follow-ups, sent through Resend.

**For people filling forms**
- A fast, accessible public form, no account needed, with a hidden spam trap and server-side validation.

---

## Plans

Defined once in `lib/plans.ts`. Everything else reads from there.

| | Free | Builder | Creator | Influencer |
|---|---|---|---|---|
| Price per month (₦) | 0 | 3,800 | 8,000 | 15,000 |
| Annual price | n/a | 12% off | 12% off | 12% off |
| Forms | 2 | 5 | 15 | 30 |
| Submissions per month | 100 | 5,000 | 12,000 | 30,000 |
| Workspace seats | 1 | 1 | 5 | 12 |

**What each plan unlocks** (enforced on the server, not only in the interface)

| Feature | Free | Builder | Creator+ |
|---|---|---|---|
| Open, copy and share the form link, QR code | yes | yes | yes |
| Custom theme, fonts, images, template designs | no | yes | yes |
| Redirect after submit, form confirmation email | no | yes | yes |
| Answer-based redirects | no | no | yes |
| Embed on another website | no | no | yes |
| Email sequences (automations) | no | no | yes |
| Team access (more than one seat) | no | no | yes |
| Custom domains | no | no | yes |

Capabilities come from `capabilitiesFor(planId)` and `hasAutomations(planId)` in `lib/plans.ts`.

> **Payments are not connected yet.** A workspace's plan is the text value `users/{workspaceId}.plan`. Until payments are built, change it by hand in the Firestore console (`free`, `builder`, `creator` or `influencer`).

---

## Tech stack

| Area | Technology |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React, TypeScript |
| Rendering mode | **`cacheComponents` is enabled** (see [the rules](#rules-every-developer-must-follow)) |
| Styling | Tailwind CSS with inline hex colours, `lucide-react` icons, `framer-motion` on the landing page |
| Fonts | Dela Gothic One (headings, class `font-dela`) and Inter with `latin` + `latin-ext` (needed for the ₦ sign) |
| Authentication | Firebase Authentication in the browser, httpOnly session cookie (`__session`) from the Firebase Admin SDK |
| Database | Cloud Firestore, **server access only** (Admin SDK). Security rules deny all client access |
| AI | Google Gemini through `@google/genai` (function calling) |
| Email | Resend (REST API, no SDK) |
| File storage | Images are stored as bytes in Firestore (no Firebase Storage, which needs a paid plan) |
| Geography data | `country-state-city` and `naija-state-local-government`, served through `/api/geo` |
| Payments | Not implemented yet |

Requires **Node.js 20.9 or newer** (a Next.js 16 requirement).

---

## Getting started

```bash
# 1. Install
npm install

# 2. Create .env.local (copy the names from the table below and fill in your own values)

# 3. Run
npm run dev          # http://localhost:3000

# 4. Check a production build before deploying
npm run build
```

If you ever need to reinstall packages from scratch:

```bash
npm install firebase firebase-admin @google/genai country-state-city naija-state-local-government lucide-react framer-motion
```

Restart the dev server after changing `.env.local`.

---

## Environment variables

Never commit real values. Put them in `.env.local` (git-ignored) and in your host's dashboard.

| Name | Where used | Notes |
|---|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | browser | From Firebase web app config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | browser | |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | browser | |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | browser | |
| `FIREBASE_PROJECT_ID` | server | From the service account file |
| `FIREBASE_CLIENT_EMAIL` | server | From the service account file |
| `FIREBASE_PRIVATE_KEY` | server | Keep the quotes and the `\n` characters exactly as in the file |
| `NEXT_PUBLIC_APP_URL` | both | Your real address in production (used in form links, unsubscribe links and emails). Locally `http://localhost:3000` |
| `GEMINI_API_KEY` | server | From Google AI Studio |
| `GEMINI_MODEL` | server | Optional. Default `gemini-3-flash-preview`. Use any current model name from AI Studio |
| `RESEND_API_KEY` | server | |
| `EMAIL_FROM` | server | An address on your **verified** Resend domain, e.g. `EventFlow Forms <no-reply@yourdomain.com>` |
| `CRON_SECRET` | server | Long random string protecting `/api/cron/emails` |

Optional or feature-specific (check the code for the exact names your version uses):

| Name | Purpose |
|---|---|
| `SUPPORT_EMAIL` | Reply-to address for account emails |
| `EMAIL_LOGO_URL` | Public PNG logo for emails (default `${NEXT_PUBLIC_APP_URL}/brand/email-logo.png`) |
| `EMAIL_DEV_TO` | Development only: send every email to this one address |
| `EMAIL_VERIFICATION_ENFORCED_FROM` | Only require email verification for accounts created after this date |
| `RESEND_WEBHOOK_SECRET` | Bounce and complaint handling |
| Hosting-provider keys for custom domains | e.g. an API token and project id. See [Custom domains](#custom-domains-and-embedding) |

`ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` are **obsolete** (the AI builder moved to Gemini). Remove them.

---

## Firebase setup

1. **Authentication → Sign-in method:** enable **Email/Password** and **Google**. Add your production domain under **Settings → Authorized domains**.
2. **Firestore Database:** create the database (production mode). The database must be called `(default)`.
3. **Firestore rules:** paste this and publish. The app only talks to Firestore through the server (the Admin SDK ignores these rules):
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /{document=**} {
         allow read, write: if false;
       }
     }
   }
   ```
4. **Service account:** Project settings → Service accounts → Generate new private key. Copy the three values into `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`. **Never commit the downloaded file.**
5. **Web app config:** Project settings → General → Your apps → copy the four `NEXT_PUBLIC_FIREBASE_*` values.
6. Indexes: the app is written to avoid composite indexes. If Firestore ever reports a missing index, open the link in the error message and create it.

---

## Resend (email) setup

1. Create an account at resend.com, add your sending domain and add the DNS records it gives you (SPF and DKIM). Add a DMARC record too.
2. Create an API key and set `RESEND_API_KEY`. Set `EMAIL_FROM` to an address on that domain.
3. Until the domain is verified, Resend only allows limited test sending.
4. Put a PNG logo at `public/brand/email-logo.png` (email apps ignore SVG).

---

## Scheduled jobs

Follow-up emails and retries are sent when `/api/cron/emails` is called. Call it about **every 5 minutes**:

```bash
curl -H "Authorization: Bearer YOUR_CRON_SECRET" https://yourdomain.com/api/cron/emails
```

Options: an external scheduler (cron-job.org, a GitHub Actions schedule), or your host's cron feature. As far as I know, Vercel's free Hobby plan only allows daily cron jobs, so check the current limits. Confirmation emails are sent right after a submission and do not wait for the scheduler.

---

## Project structure

Paths as delivered during development. Verify against your repository.

```
app/
  page.tsx                      landing page
  templates/                    public template gallery
  pricing/                      public pricing page
  signup/  login/  forgot-password/  onboarding/
  f/[slug]/                     the public form
  unsubscribe/[token]/          email unsubscribe page
  dashboard/                    workspace (guarded by layout.tsx)
    page.tsx                    overview
    forms/ (list, new, blank, import, [id] editor)
    templates/  build/ (AI)  contacts/  automations/  team/  domains/  billing/  settings/
  api/
    auth/session  onboarding  account(+photo)  forms(+[id] actions)  builder
    team/*  automations/*  cron/emails  unsubscribe/[token]
    geo  media/[id]/[kind]  public/forms/[slug]/responses
components/
  Logo.tsx  Navbar.tsx
  auth/  onboarding/  ui/ (Modal, Listbox)
  templates/  forms/ (FormRenderer, PublicForm, field-icons)
  workspace/ (shell, sidebar, pages' client parts)  workspace/form-editor/
lib/
  plans.ts                      plans, limits, capabilities (single source of truth)
  brand.ts                      logo files and sizes
  form-types.ts                 form model, validation, input filters
  form-validate.ts              server-side cleaning of everything the browser sends
  form-designs.ts               template looks (colours, backgrounds, headers)
  templates.ts                  the 30 built-in templates
  firebase.ts / firebase-admin.ts   browser and server Firebase
  session.ts  api-auth.ts  workspace.ts  workspace-session.ts  user-profile.ts
  workspace-data.ts             server reads for pages
  workspace-client.ts  auth-client.ts   browser calls to the API
  forms-store.ts                all form logic (create, publish, responses, contacts, media)
  team-store.ts  automations-store.ts  email.ts  email-queue.ts  builder-store.ts
  ai-builder.ts  ai-import.ts   Gemini calls
  geo.ts  image-resize.ts  sniff.ts  csv.ts
public/brand/                   logo PNG files
types/                          type declarations for packages without types
```

---

## How the app works

**Sign-up to a published form**
```
/signup → Firebase creates the account → browser sends an ID token to POST /api/auth/session
→ server verifies it, creates users/{uid}, sets the httpOnly "__session" cookie
→ /onboarding (name and use) → /dashboard
→ create a form → editor (autosaves) → Publish (validated) → /f/{slug} is live
→ visitors submit → response saved, usage counted, emails queued → owner sees responses and contacts
```

**Two kinds of code**
- **Server pages** read data through `lib/workspace-data.ts` and pass it to client components as props.
- **Client components** change data by calling `/api/*` routes through `lib/workspace-client.ts` and `lib/auth-client.ts`. Those routes check the signed-in person, the role and the plan on the server.

**Workspaces.** Data belongs to a **workspace**, identified by the owner's user id. Team members work in the owner's workspace (their `users` document points at it). Use the workspace id for forms, usage, automations and team data, and the user id for the person's own profile, photo and AI conversation.

**Answers.** Stored as `{ [questionId]: text | text[] }`. Name and Address parts use `"<questionId>:<part>"` keys (for example `abc:first`, `abc:lga`).

**AI.** `lib/ai-builder.ts` (build a form from a description) and `lib/ai-import.ts` (read a screenshot, PDF or text) are the only files that talk to Gemini. Everything the AI returns is cleaned by `lib/form-validate.ts` before anyone sees it. Each person gets 40 AI messages per day.

---

## Database (Firestore)

No migrations. Collections are created when first written.

```
users/{uid}                     name, email, plan, onboarded, useCase, photoVersion, createdAt,
                                workspaceId?, role?   (only for team members)
user_photos/{uid}               profile photo bytes
forms/{formId}                  ownerId (= workspace id), title, status, slug, fields[], design settings,
                                afterSubmit, confirmationEmail, responseCount, timestamps
  responses/{id}                answers, submittedAt         (private customer data)
  media/{logo|header|background}  image bytes
usage/{workspaceId}_{YYYY-MM}        monthly submission count
usage_daily/{workspaceId}_{YYYY-MM-DD}   daily count ("last 7 days")
invitations/{token}             team invitations (7 days, bound to an email)
automations/{workspaceId}       email sequence and on/off switch
builder_conversations/{uid}     AI chat history
ai_usage/{uid}_{YYYY-MM-DD}     daily AI message count
email_queue / email_log / email_unsub / email_suppressions   email delivery
domains/{hostname}              custom domains (if built, see the section below)
```

Months and days are counted in **UTC**.

---

## API routes

| Route | Purpose |
|---|---|
| `POST/DELETE /api/auth/session` | start and end a session |
| `POST /api/onboarding` | save name and use |
| `PUT /api/account`, `PUT/DELETE /api/account/photo` | profile |
| `POST /api/forms` | create from template, blank or AI draft (checks the plan's form limit) |
| `PUT/DELETE /api/forms/[id]` | autosave (cleaned and plan-gated), delete |
| `/api/forms/[id]/duplicate`, `publish`, `slug`, `responses`, `media/[kind]` | form actions |
| `POST /api/forms/import` | AI import |
| `POST/DELETE /api/builder` | AI builder |
| `/api/team/*` | invitations, members, accept, leave |
| `PUT /api/automations`, `/api/automations/active` | email sequences |
| `GET/POST /api/cron/emails` | send due emails (needs `CRON_SECRET`) |
| `POST /api/unsubscribe/[token]` | one-click unsubscribe |
| **Public:** `POST /api/public/forms/[slug]/responses`, `GET /api/geo`, `GET /api/media/[id]/[kind]` | used by the public form |

---

## Roles and permissions

Customer roles inside a workspace: **owner > admin > editor > viewer**.

| Action | Minimum role |
|---|---|
| Create, edit, publish, delete forms; AI builder; import | editor |
| Team invitations and members; automations | admin |
| Own profile, password, photo | any signed-in user |

Plan limits are checked on the server in every route that creates or changes things (form count, monthly responses, team seats, branding, redirects, embedding, automations).

---

## Rules every developer must follow

1. **`cacheComponents` is on.** Never write `export const runtime`, `dynamic` or `revalidate` in route files. Every server page or layout that reads the session or the database must be a thin exported component that renders an inner `async` component inside `<Suspense>`. Server helpers that read time or the database call `await connection()` first.
2. **Keep Firestore closed.** The browser never touches Firestore. All reads and writes go through server code.
3. **Client components may only `import type`** from `lib/workspace-data.ts` and other server modules.
4. **API route pattern:**
   ```ts
   const auth = await authorize(request, "editor");   // same-site check + session + minimum role
   if ("error" in auth) return auth.error;
   try { /* use auth.workspaceId or auth.userId */ } catch (err) { return failure(err, "Friendly fallback."); }
   ```
   Throw `HttpError(status, message)` for messages that are safe to show people.
5. **Never trust the browser.** Everything from a form editor goes through `sanitizeFormInput`; everything a visitor submits is validated again in `saveResponse`.
6. **Plans live in one place** (`lib/plans.ts`). Do not copy prices or limits elsewhere.
7. **Never log or commit** keys, session cookies, email links or codes, or response contents.
8. Next.js 16 uses `proxy.ts` (not `middleware.ts`) for request-level logic.
9. Heading font is Dela Gothic One, but it has no ₦ glyph, so prices use Inter.

---

## Custom domains and embedding

> The dashboard page and server code for these exist in the repository (`lib/domains.ts`, `lib/domain-host.ts`, `lib/plan-guard.ts` and the public form page checks). Confirm the details against those files.

**Adding a DNS record alone does not make a domain work.** Three things are needed:
1. The hosting platform must accept the domain and issue an HTTPS certificate.
2. The customer's DNS must point at your host.
3. The app must serve the right form for requests arriving on that domain.

Notes from our research (Vercel as the host; confirm against current docs):
- Add a domain to the project with `POST /v10/projects/{project}/domains`. The response says whether it is `verified` and may include a TXT record the customer must add.
- Check DNS with `GET /v6/domains/{domain}/config`: `misconfigured: false` plus `verified: true` means ready, and HTTPS is automatic.
- Customer domains must only serve public form pages and the routes those pages need. The dashboard, login and admin routes must return 404 on customer domains.
- A form opens on a domain only if that domain is active, belongs to the form's workspace, and the workspace is still on a plan that includes custom domains.

**Embedding** is a Creator-and-up feature. The public form page checks whether it is loaded inside a frame on another site and shows "This form can't be shown here" when the owner's plan doesn't include embedding.

---

## Email system

- **Respondent emails** (form confirmations and follow-up sequences) go through a queue (`email_queue`) with retries, an unsubscribe link and header on every message, and a per-workspace suppression list.
- **Account emails** (verification, welcome, password reset, invitations, usage notices, and later payment and referral emails) are sent through Resend with shared templates, without unsubscribe links.
- Messages support `{{name}}` (first name) and `{{form}}` (form title).
- A form's own confirmation email replaces step 1 of the sequence for that form, so nobody gets two.
- **Reminder:** anyone can submit a public form with any email address. Quotas, the 6-email cap and unsubscribe limit abuse, but add CAPTCHA or Firebase App Check before promoting forms widely.

---

## Testing guide

There is no automated test suite yet. Manual checks:

**Plans.** In Firestore set `users/{your id}.plan` to each plan and check: form-count refusal, monthly response cap, branding and template designs reset on Free, redirect and confirmation email gating, team seats, embed, automations and domains locked. Also call the API directly to confirm the **server** refuses what the interface hides.

**Forms.** Publish with and without questions; slug collisions; an unpublished form shows its closed message; `/f/not-real` is a 404; invalid phone, number and email values are refused; Nigeria Country → State → LGA; a wrong LGA sent straight to the API is refused.

**Team (two accounts).** Invite, accept with the right and wrong email, role changes, removing a member, seat limits.

**Email.** Submit a form with your own address (use `EMAIL_DEV_TO` while testing), run the cron URL, click unsubscribe, pause the sequence.

**Before every deploy.** Run `npm run build`. With `cacheComponents`, some mistakes only show up in a production build.

---

## Deployment

1. Set every variable from [Environment variables](#environment-variables) in your host's dashboard, with `NEXT_PUBLIC_APP_URL` set to the production address.
2. Add the production domain to Firebase **Authorized domains**.
3. Verify the sending domain in Resend.
4. Set up the scheduler for `/api/cron/emails`.
5. For custom domains: provide the hosting API credentials and keep customer domains from reaching dashboard routes.
6. If Google profile photos use `next/image`, add `lh3.googleusercontent.com` under `images.remotePatterns` in `next.config.ts`. Consider `serverExternalPackages: ["firebase-admin", "@google-cloud/firestore"]`.
7. Mention AI processing (Google Gemini), email sending (Resend) and contact data in your privacy policy.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Cannot find module 'firebase-admin/...'` | `npm install firebase-admin`, restart the TypeScript server in your editor |
| `Route segment config "runtime" is not compatible with cacheComponents` | Delete the `export const runtime = ...` line |
| "Blocking route" or "uncached data accessed outside Suspense" | Wrap the page body in `<Suspense>` (see the rules above) and call `await connection()` in server helpers |
| Require stack mentioning `@google-cloud/firestore` and `telemetry` | `npm install @opentelemetry/api`, or delete `node_modules` and `package-lock.json` and run `npm install` |
| `5 NOT_FOUND` from Firestore | Create the Firestore database in the Firebase console |
| `... is not a function` after pasting new code | Check the file really exports it, then delete the `.next` folder and restart |
| Server error with `[forms]`, `[builder]`, `[email]` or `[auth/session]` in the terminal | That line names the real cause; in development the session route also shows the failing step on the page |
| Two pages resolve to the same path | A folder name clashes with another (for example a route group). Keep workspace pages under `/dashboard` |
| AI says "isn't set up" | `GEMINI_API_KEY` missing, or `GEMINI_MODEL` names a retired model |
| Emails don't send | Check `RESEND_API_KEY`, `EMAIL_FROM` (verified domain), and that the scheduler is calling the cron route |
| Google or email sign-in errors | Provider not enabled, or the domain isn't in Firebase Authorized domains |

---

## Project status

Everything below was delivered during development. **Nothing is automatically tested.** Run the testing guide before relying on a feature.

**Delivered (test before relying on it)**
- Landing, templates, pricing, sign-up, login, forgot password, onboarding, dashboard shell, collapsible sidebar.
- Forms: create (template, blank, AI, import), editor with autosave, publish, public page, responses, summary, CSV, contacts, duplicate, delete.
- Name and Address elements, Nigeria geography lists, input filtering, question icons, image uploads, template designs (Builder and up).
- Team workspaces and roles; settings (profile, photo, password); AI builder (Gemini); AI import (screenshot, PDF, text).
- Email sequences with Resend, queue, retries and unsubscribe.
- Plan limits enforced on the server.

**Partial or needs confirming**
- Billing page: interface only (no payments).
- Custom domains and embed gating: confirm they are complete and tested end to end.
- Account emails (verification, welcome, password reset) and the admin area: written as build scripts for separate sessions. Confirm whether they are in the repository.

**Not built**
- Payments and subscriptions (a provider has not been chosen; Paystack and Flutterwave were suggested).
- Referral rewards (invite four friends who publish forms, then 40% off the next plan).
- Import from other platforms (Google Forms, Zoho Forms, Cognito Forms, Microsoft Forms, Jotform, Typeform, Tally, Wufoo, Fillout). The screenshot import stays. Research so far: Typeform, Tally, Jotform, Fillout, Cognito and Google Forms have APIs that can read forms. Zoho Forms' endpoints, Microsoft Forms and Wufoo were not verified.
- AI Chat mode, voice input, and a "new conversation" button in the AI composer.
- QR code for published forms.
- Phone and address in the profile menu.
- Rate limiting or CAPTCHA on public forms, and read-only screens for viewers.

**Known limits**
- Stored images are limited to about 0.9 MB each (Firestore document limit).
- The Nigerian LGA list depends on the `naija-state-local-government` package. Check `/api/geo?type=lgas&country=Nigeria&state=Lagos` after installing.
- Usage months and days are in UTC.
- Plan changes are manual until payments exist.