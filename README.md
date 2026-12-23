# USPH Padala

Website preview for a pasabuy shop (US goods, pickup in the Philippines). Shop: `index.html`. Seller dashboard: `seller/`. Server code: `functions/`.

## Not ready for customers
- Payments are simulated.
- Orders are saved only in the visitor's own browser.

## Cloudflare
Static site: framework preset None, no build command, output directory `/`.

Never add passwords, payment keys or customer details to this repository.

## Settings in Cloudflare Pages
D1 binding `DB`; variables `TEAM_DOMAIN`, `ACCESS_AUD`, `SELLER_EMAIL`. `/seller` refuses everyone until all are set.
