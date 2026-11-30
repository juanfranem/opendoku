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

Put the container behind a reverse proxy that terminates TLS. Serve it at the **root** of a domain or subdomain (sub-paths are not supported yet).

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

## 7. Building the image yourself

```bash
git clone https://github.com/juanfranem/opendoku.git
cd opendoku
docker build -t opendoku .
# multi-arch
docker buildx build --platform linux/amd64,linux/arm64 -t opendoku .
```
