# Supabase backend recovery status

The checked out repository and its GitHub `main` branch do not contain a `supabase/` directory, Edge Function source, SQL migrations, database schema, RLS policies, or a Supabase CLI config. The existing browser code calls `create-order`, `create-pix`, and `melhor-envio-calculate`, and reads/writes the `orders`, `inventory`, `inventory_movements`, and `admin_users` tables. Those names and payloads are not enough to safely reconstruct the deployed database contract.

No backend code or migration has been invented here. Applying a guessed schema or deploying replacement functions could break existing orders or weaken access controls. To continue backend recovery, export the current database schema and policies (without data), and provide the deployed function source or a read-only Supabase project export. Never include API keys or customer rows in that export.

## Required before production

- Restore and review the existing Edge Function implementations and their deployment settings.
- Confirm the authoritative database schema, constraints, triggers, RLS policies, and admin membership model.
- Validate product price, integer quantity, available stock, and a server-issued shipping quote before creating an order.
- Make order, payment, and webhook updates idempotent in the database.
- Keep Asaas and Melhor Envio credentials in Edge Function secrets only.
- Authenticate Asaas webhooks with the configured `asaas-access-token`, persist event IDs, and update orders only from verified provider events.
- Use the Asaas hosted checkout response as a redirect only; confirm payment from webhook events, not callback URLs.
- Keep public tracking scoped to an unguessable, revocable token and return only the fields needed by the buyer.
- Confirm actual parcel dimensions, weight, dispatch address, inventory receipt, terms of sale, privacy notice, and production account settings.

The local frontend reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Those values are public client configuration; never put a Supabase secret/service role key, Asaas API key, webhook token, or Melhor Envio OAuth token in a `VITE_` variable.
