# QA Studio VIP: monthly release checklist

Approved offer: the entire QA Studio VIP package for CZK 100 per calendar month until cancelled, with external AI excluded and three photo templates kept free. The earlier one-time plan is not a new offer. Existing prepaid access is kept. The production price is configured; do not activate public checkout on the strength of a code test.

## Deployment prerequisites

- Use the existing Stripe account and price. Keep the Supabase live flags and catalog checkout gate off until the sandbox journey is complete. Do not select or reuse a live payment to test.
- Configure the Stripe customer portal in the same Stripe account and environment, with end-of-period cancellation, billing history and payment method management. Do not offer upgrades or unrelated products. Set the portal configuration ID using the server-only environment variable named in the checkout code. Verify the app's return URL, merchant identity, support and current terms in Stripe. Live Checkout requires terms acceptance and a valid Terms URL; confirm the tax treatment separately before sales.
- Configure the restricted Stripe key and endpoint signing secret securely on Supabase. Preserve the existing webhook and events. Add customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.paid, invoice.payment_failed, invoice.voided, invoice.marked_uncollectible and charge.dispute.closed. Keep signature verification before writes and retry failures. Ensure every billing event reaches the handler using actual Stripe test deliveries before changing live routing.
- Deploy qa-photo-template-access, the checkout, and the webhook from the same reviewed revision. Set ADMIN_USER_ID from the authorized account before switching the checkout helper; this revision does not embed an owner identifier. Do not publish private recipes, service keys or any customer data. Verify anonymous and free accounts cannot read or cache VIP photos.

## Release gate

Before publishing, apply and verify the pending fallback copy change in `scripts/patches/qa-vip-monthly-fallback.patch` with `git apply --unidiff-zero`. Update the fallback assertion in the same commit.

Use an isolated Stripe sandbox and Supabase test environment with an ordinary confirmed user (not the owner). The branch's existing owner-only one-time test is **not** a subscription test. Use the dedicated `sandbox_buy` and `sandbox_status` checkout actions with a confirmed local user's bearer token. They are intentionally unavailable against any hosted database. A test key or test Stripe event never authorizes access in production.

### Local setup (do not link or seed production)

- Start a local Supabase stack and serve the functions. Use a disposable user and test data, not a copy of customer accounts or private designs.
- Set `QA_VIP_MODE=sandbox`, `QA_VIP_SUBSCRIPTION_ENABLED=true`, `QA_PHOTO_VIP_ENABLED=true`, `QA_VIP_STRIPE_TEST_KEY`, `QA_VIP_STRIPE_TEST_PRICE`, `QA_VIP_TEST_PORTAL_CONFIGURATION` and `QA_VIP_TEST_WEBHOOK_SECRET` in the local functions environment. Use the same separate Stripe sandbox for all settings; its 100 CZK price must be monthly and distinct from live. Configure a local return URL and a Terms URL for the sandbox Checkout. Never commit the environment file.
- Forward signed sandbox events to the local webhook, using the signing secret from the forwarding session. Ensure the local webhook gateway accepts Stripe requests without a Supabase JWT; the handler verifies the Stripe signature itself. Use the event set above.
- The automated suite invokes the real webhook handler with signed local fixtures and verifies renewals, refund, cancellation, isolation and replay. This checks our implementation, not Stripe's actual delivery. Complete the following acceptance checks with a real Stripe sandbox event stream.

1. Complete test Checkout, verify the displayed recurring amount and authenticated return. A signed event must unlock the editor, a protected library item and a private photo recipe for that user only.
2. Advance the test clock through renewal; verify continued access and no duplicate subscriptions. Run a failed renewal and verify access ends when applicable. Repeat a delivery and reorder selected test events; an old event must not restore revoked access.
3. Cancel from the portal, verify access through the paid period and denial after expiry. Verify undo-cancellation, refund and dispute behavior and that an older/prepaid entitlement is neither overwritten nor revoked.
4. Verify the production endpoint rejects an unsigned request rather than returning a configuration error. Only enable the public checkout once all prior conditions are satisfied and the deployed code is verified.
