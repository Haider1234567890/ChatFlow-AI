# ChatFlow AI

ChatFlow AI is a React, TypeScript, Tailwind CSS, and Supabase SaaS starter for business customer-support assistants. It includes a responsive marketing site, Supabase email/password authentication, a tenant-scoped dashboard, chatbot and FAQ creation, private PDF upload storage, a floating website widget, a server-side OpenAI chat function, Stripe Checkout/Portal and subscription webhooks, conversation management, and an admin console.

## Run locally

Requirements: Node.js 20.19+ and npm.

1. Install dependencies:

   ```powershell
   npm install
   ```

2. Create a Supabase project. In **Authentication → Providers**, enable email/password; configure the confirmation and password-reset email templates and your local/deployed redirect URLs.

3. Copy `.env.example` to `.env.local` and add the project's **Project URL** and **publishable/anon key**:

   ```powershell
   Copy-Item .env.example .env.local
   ```

   These two `VITE_` values are intentionally public client configuration. Never put a Supabase service-role key, an OpenAI key, or a Stripe secret in `.env.local` or any `VITE_` variable.

4. Install the Supabase CLI, authenticate, link the project, and apply the database migration:

   ```powershell
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

5. Start the frontend:

   ```powershell
   npm run dev
   ```

   Then open the local URL printed by Vite. Verify production compilation with `npm run build`.

## Server-side secrets and deploy

Set secrets in Supabase, not in frontend environment variables. A production `RATE_LIMIT_SALT` should be a private random value; generate one locally with `openssl rand -hex 32`.

```powershell
npx supabase secrets set OPENAI_API_KEY=YOUR_OPENAI_KEY RATE_LIMIT_SALT=YOUR_PRIVATE_RANDOM_VALUE
```

For Stripe billing, create three monthly recurring GBP prices and set their Stripe Price IDs, plus your public app URL:

```powershell
npx supabase secrets set STRIPE_SECRET_KEY=YOUR_STRIPE_SECRET STRIPE_WEBHOOK_SECRET=YOUR_WEBHOOK_SIGNING_SECRET STRIPE_PRICE_STARTER=price_... STRIPE_PRICE_PRO=price_... STRIPE_PRICE_BUSINESS=price_... APP_URL=https://YOUR_APP_HOST
```

Deploy the Edge Functions:

```powershell
npx supabase functions deploy chat
npx supabase functions deploy billing
npx supabase functions deploy stripe-webhook
```

The chat and Stripe webhook functions intentionally disable Supabase JWT verification in `supabase/config.toml`: chat requests are public widget traffic and Stripe signs its webhook payloads. The chat function performs input checks, validates published assistants, enforces configured origin allowlists, rate-limits requests, reserves monthly plan usage, and calls OpenAI only from the server. Billing requests still require a valid authenticated user and owner/admin membership.

In Stripe, add a webhook endpoint at:

```text
https://YOUR_PROJECT_REF.supabase.co/functions/v1/stripe-webhook
```

Subscribe it to `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, and `invoice.payment_failed`. Copy the endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`. Enable plan changes in the Stripe Customer Portal if customers should change plans there.

## Database, tenants, and admin access

`supabase/migrations/202612230001_initial_schema.sql` creates the business, membership, chatbot, knowledge-source, FAQ, conversation, message, enquiry, subscription, and usage tables; tenant-scoped RLS; private PDF storage; plan caps; message reservations; and the retention cleanup function.

The auth trigger creates one business, owner membership, profile, and starter subscription row when a user signs up. To grant the first platform administrator, identify the account's Supabase Auth user UUID, then run this once in the Supabase SQL Editor:

```sql
update public.profiles
set is_platform_admin = true
where id = 'AUTH_USER_UUID';
```

Do not grant admin access through frontend metadata. Admins can view platform business/subscription/usage data and suspend or restore business owners. The revenue card is an estimate based on active plan prices, not an accounting ledger.

### Conversation retention

Workspace owners can choose a 30, 90, 180, or 365 day retention period in Settings. Expired conversations and their messages and enquiries are removed by `public.purge_expired_conversations()`. To run it daily, enable the `pg_cron` extension for the Supabase project and schedule it from the SQL Editor:

```sql
select cron.schedule(
  'chatflow-daily-conversation-retention',
  '0 3 * * *',
  $$select public.purge_expired_conversations();$$
);
```

The cleanup function deletes personal conversation data; keep any separate legal/accounting retention obligations in mind before selecting a shorter period.

## Current implementation boundaries

- Website URLs and PDFs are securely recorded as pending sources; PDF text extraction and website crawling/indexing are **not implemented yet**. They are not included in the AI context. The assistant does use business information and FAQs added during creation.
- The widget collects optional name/email details and saves enquiries, but it does not send human-handoff email/CRM notifications.
- Stripe Checkout, Customer Portal sessions, signed webhooks, and backend message/chatbot caps are implemented, but real billing only works after valid Stripe products, secrets, and webhook configuration are supplied.
- The chat model is OpenAI `gpt-4o-mini`; OpenAI API and Supabase account costs are paid by the project owner. Business owners remain responsible for their privacy notices, lawful basis, data processing agreements, and any provider-specific retention settings.
- The displayed anonymous review, hero conversation, and social proof are illustrative placeholders, not actual customers or verified results.

## Useful checks

```powershell
npm run typecheck
npm run build
```
