# This fork on gunzaai

Chris's instance runs at **https://reply.gunzaai.com** on the gunzaai droplet (45.55.57.97), with Instagram connected through Zernio.

## Layout

| Piece | Where |
| --- | --- |
| Stack | `/opt/openreply/compose.yml` (copied from `deploy/gunzaai/compose.yml`): web, worker, cron, Postgres 16, Redis 7 |
| Secrets | `/opt/openreply/.env`, mode 600, never committed |
| Web app | `127.0.0.1:3170`, behind nginx `/etc/nginx/sites-available/reply.gunzaai.com` with a certbot certificate |
| DNS | A `reply` on gunzaai.com to 45.55.57.97 (Namecheap, `/opt/namecheap/gunzaai-reply.json`) |
| Image builds | Attendee VPS (`ssh attendee-vps`), shipped with `docker save \| docker load` |

## Deploy

```bash
bash deploy/gunzaai/deploy.sh
```

It builds `origin/main`, ships the image, restarts the stack and waits for `/api/health`.

## Fork changes

- `lib/login-email.ts`: when `SENDGRID_API_KEY` is set, magic links go out from chris@ngunza.com as a plain transactional letter that passes the ngunza.com inbox lint (`lib/inbox-rules.js` in ngunza-deploy).
- `deploy/gunzaai/`: compose file without public database ports, nginx site, deploy script.

## .env keys

`NEXTAUTH_URL=https://reply.gunzaai.com`, `NEXTAUTH_SECRET`, `CRON_SECRET`, `ENCRYPTION_KEY` (64 hex chars, shared by web and worker), `POSTGRES_PASSWORD`, `SENDGRID_API_KEY`, `ALLOWED_EMAILS` (only these addresses can sign in), `OPENREPLY_TAG` (set by the deploy script). The Zernio API key is saved encrypted in the database from Settings, not in `.env`.

## Pull upstream

```bash
git fetch upstream && git merge upstream/main
```

Then run the tests and the deploy script.
