# Deployment

Opendoku is a static web app packaged in a small Docker image. There is no database and nothing to configure: all player data stays on each player's device.

## 1. Quick start

```bash
docker run -d --name opendoku -p 8080:8080 --restart unless-stopped \
  ghcr.io/juanfranem/opendoku:latest
```

Open `http://localhost:8080`.

Images are available for `linux/amd64` and `linux/arm64` (e.g. Raspberry Pi 4/5).

### Docker Compose

The repository root has a ready-to-use [`compose.yaml`](../compose.yaml) (`docker compose up -d`; set `OPENDOKU_PORT` to change the port). Equivalent service definition:

```yaml
services:
  opendoku:
    image: ghcr.io/juanfranem/opendoku:latest
    container_name: opendoku
    ports:
      - '8080:8080'
    read_only: true
    tmpfs:
      - /tmp
    security_opt:
      - no-new-privileges:true
    restart: unless-stopped
```

## 2. HTTPS is required to install the app

Browsers only allow installing a web app and using it offline in a **secure context**: HTTPS, or `localhost`.

| Access                              | Playable | Installable / offline |
| ----------------------------------- | -------- | --------------------- |
| `http://localhost:8080`             | ✅       | ✅                    |
| `http://192.168.1.20:8080` (LAN IP) | ✅       | ❌                    |
| `https://sudoku.example.com`        | ✅       | ✅                    |

Put the container behind a reverse proxy that terminates TLS. Serve it at the root of a domain or subdomain, or under a sub-path (see [below](#serving-under-a-sub-path)).

### Caddy (automatic certificates)

```caddyfile
sudoku.example.com {
    reverse_proxy opendoku:8080
}
```

### Traefik (labels)

```yaml
labels:
  - traefik.enable=true
  - traefik.http.routers.opendoku.rule=Host(`sudoku.example.com`)
  - traefik.http.routers.opendoku.entrypoints=websecure
  - traefik.http.routers.opendoku.tls.certresolver=letsencrypt
  - traefik.http.services.opendoku.loadbalancer.server.port=8080
```

### Serving under a sub-path

The app only uses relative URLs, so the same image also works under a path such as `https://example.com/sudoku/`. The proxy must:

1. **Strip the prefix** before forwarding (the container always serves from `/`).
2. **Redirect `/sudoku` to `/sudoku/`**: the trailing slash is required, or the browser resolves the app's files against the parent path.

Caddy:

```caddyfile
example.com {
    redir /sudoku /sudoku/ 308
    handle_path /sudoku/* {
        reverse_proxy opendoku:8080
    }
}
```

nginx (`location` with a trailing slash also answers `/sudoku` with a redirect to `/sudoku/`):

```nginx
location /sudoku/ {
    proxy_pass http://opendoku:8080/;
}
```

Traefik (labels):

```yaml
labels:
  - traefik.enable=true
  - traefik.http.routers.opendoku.rule=Host(`example.com`) && PathPrefix(`/sudoku`)
  - traefik.http.routers.opendoku.entrypoints=websecure
  - traefik.http.routers.opendoku.tls.certresolver=letsencrypt
  - traefik.http.routers.opendoku.middlewares=opendoku-slash,opendoku-strip
  - traefik.http.middlewares.opendoku-slash.redirectregex.regex=^(https?://[^/]+/sudoku)$$
  - traefik.http.middlewares.opendoku-slash.redirectregex.replacement=$${1}/
  - traefik.http.middlewares.opendoku-strip.stripprefix.prefixes=/sudoku
  - traefik.http.services.opendoku.loadbalancer.server.port=8080
```

The installed app, its offline cache and its data belong to that path: each path (and domain) is a separate app with separate data.

### Home network without a public domain

Options that provide a valid certificate inside a LAN:

- Tailscale: `tailscale serve --bg 8080` gives an HTTPS `*.ts.net` address.
- A domain with DNS-challenge certificates (Caddy, Traefik, Nginx Proxy Manager) pointing to a private IP.

Self-signed certificates generally do **not** work for installation unless the certificate is trusted by each device.

## 3. Installing on devices

- **Android (Chrome/Edge):** an _Install app_ prompt appears, or use the menu → _Install app_.
- **iOS/iPadOS (Safari):** _Share_ → _Add to Home Screen_.
- **Desktop (Chrome/Edge):** install icon in the address bar.

## 4. Player data

- Stored in the browser (IndexedDB) on each device; nothing is sent to the server.
- Different browsers, devices or domains have separate data.
- Changing the domain/URL of your instance means players start fresh on the new address (they can move data with _Settings → Data → Export/Import backup_).
- Browsers may delete data of sites that are not installed and not used for a while (Safari: 7 days). Installing the app and exporting backups prevents loss.

## 5. Updating

```bash
docker pull ghcr.io/juanfranem/opendoku:latest
docker rm -f opendoku && docker run ...   # or: docker compose up -d
```

Players get an "Update available" prompt the next time they open the app; a running game is never interrupted.

Pin a version (`ghcr.io/juanfranem/opendoku:1.2.0`) for reproducible deployments.

## 6. Container details

| Item                  | Value                                   |
| --------------------- | --------------------------------------- |
| Port                  | `8080`                                  |
| User                  | non-root (`nginx`, uid 101)             |
| Health check          | `GET /healthz` → `200`                  |
| Filesystem            | works read-only (needs writable `/tmp`) |
| Environment variables | none                                    |
| Volumes               | none                                    |

## 7. Static hosting (without Docker)

Opendoku is a set of static files: any web server or static host can serve it, at the root of a domain or in any folder. No server-side rewrites are needed (the address does not change between screens).

1. Download `opendoku-vX.Y.Z.zip` from the [latest release](https://github.com/juanfranem/opendoku/releases/latest), or build it yourself (`npm ci && npm run build`, output in `dist/`).
2. Unzip it into the folder your server publishes.
3. Open it over HTTPS (or `localhost`): browsers only allow offline use and installing on secure origins.

Recommended headers (what the Docker image sends, see `docker/nginx.conf` and `docker/security-headers.conf`):

- `assets/*`: `Cache-Control: public, max-age=31536000, immutable` (file names change on every release).
- Everything else, above all `index.html`, `sw.js` and `manifest.webmanifest`: `Cache-Control: no-cache`, so players get updates.
- `manifest.webmanifest` as `application/manifest+json`.
- Optionally the security headers (Content-Security-Policy and others) from `docker/security-headers.conf`.

To update, replace the files with the new release; players see "Update available" as with Docker. Data stays in each player's browser and belongs to the address, so keep the same URL (§4).

### GitHub Pages

Either commit the unzipped release to a repository and enable _Settings → Pages → Deploy from a branch_, or build with the workflow in `.github/workflows/pages.yml` (this repository publishes [juanfranem.github.io/opendoku](https://juanfranem.github.io/opendoku/) with it; in a fork, set _Settings → Pages → Source: GitHub Actions_). Its core is:

```yaml
name: Pages
on:
  push:
    branches: [main]
permissions:
  contents: read
  pages: write
  id-token: write
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci && npm run build
      - uses: actions/upload-pages-artifact@v5
        with:
          path: dist
      - id: deployment
        uses: actions/deploy-pages@v5
```

GitHub Pages serves over HTTPS and from a sub-path (`https://<user>.github.io/opendoku/`), which works as is. It does not let you set headers; caching still works because the service worker manages updates.

### Netlify, Cloudflare Pages and similar

Build command `npm run build`, output directory `dist`. Add the headers above in the host's headers file if it supports one.

## 8. Building the image yourself

```bash
git clone https://github.com/juanfranem/opendoku.git
cd opendoku
docker build -t opendoku .
# multi-arch
docker buildx build --platform linux/amd64,linux/arm64 -t opendoku .
```
