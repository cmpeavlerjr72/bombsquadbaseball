-- ---------------------------------------------------------------------------
-- 0004 — Store checkout via Stripe Payment Links.
--
-- The client keeps their Stripe account to themselves: instead of API-key
-- Checkout, each product carries a Payment Link the admin creates in their own
-- Stripe dashboard (Products → Payment links) and pastes into /admin/store.
-- Links can be swapped in and out at any time without touching code or keys.
-- ---------------------------------------------------------------------------

alter table public.store_products
  add column payment_link_url text;

comment on column public.store_products.payment_link_url is
  'Stripe Payment Link (https://buy.stripe.com/…) created by the organization in their own Stripe dashboard. The storefront sends buyers here; no Stripe API keys are involved. Swappable at any time from /admin/store.';
