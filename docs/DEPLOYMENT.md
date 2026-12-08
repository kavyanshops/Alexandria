# Deploy Alexandria

Alexandria runs the built website and account API on the same Node process. Use Node 24 LTS and deploy at the root of one HTTPS origin. The built frontend by itself serves the catalogue, while account operations require the Node service.

## Start the production build locally

```sh
npm ci
npm test
npm run lint
npm run build
npm start
```

The default listen address is `127.0.0.1:4173`. Open `/catalogue`, `/library` and `/profile` to verify refresh and direct navigation. `GET /healthz` returns `ok` when the process responds.

## Configure a host

| Setting | Example | Purpose |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Address to bind when the host provides a private network or container boundary |
| `PORT` | `8080` | Internal HTTP port forwarded by the HTTPS proxy |
| `ALEXANDRIA_PUBLIC_ORIGIN` | `https://library.example.org` | Exact browser origin, without a trailing slash. Enables secure cookies and HTTPS-only account origin checks. |
| `ALEXANDRIA_DB` | `/data/accounts.sqlite` | SQLite file on a persistent volume writable by the app user |

Keep the internal HTTP port private and put it behind the host's TLS endpoint. Run one instance against its own persistent volume. Credential throttling is per connecting IP, so a reverse proxy that shares a single upstream address should enforce per-client throttling at the edge as well. Back up the database with SQLite's backup mechanism and test restoration.

The included Dockerfile builds the site and starts the same Node server. For a local container without TLS:

```sh
docker build -t alexandria .
docker run --rm -p 127.0.0.1:8080:8080 -v alexandria-data:/data alexandria
```

For a hosted container, configure the public origin and mount a persistent volume at `/data`. Managed HTTPS and routing come from the hosting provider.

## Launch scope

The server persists usernames, password hashes, sessions, display names, bios and reading goals. Profile details are visible only to their signed-in owner. Reading activity, EPUBs, and preferences still belong to the current browser. Cross-device reading-data sync and self-service account recovery are future features.

Before public launch, confirm distribution rights for the bundled catalogue in the intended territories and establish a recovery process for lost passwords. A hosting domain and volume are supplied by the deployment environment.


## Vercel

Import `kavyanshops/Alexandria` with the Vite preset and `main` as the production branch. The checked-in `vercel.json` builds and serves `dist`, including refreshes on the library and catalogue routes. This static deployment runs in guest mode. The catalogue, 3D library, reader, personal uploads and annotations use the browser. Account registration and sign-in require the Node service described above or an equivalent API with durable account storage. The local SQLite database should stay outside the repository and deployment.
