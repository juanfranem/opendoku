# syntax=docker/dockerfile:1

# Build stage runs on the build machine's native platform: the output is static
# files, identical for every target architecture, so no emulation is needed.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1-alpine
ARG VERSION=dev
LABEL org.opencontainers.image.title="Opendoku" \
      org.opencontainers.image.description="A calm, minimal, self-hostable Sudoku PWA" \
      org.opencontainers.image.source="https://github.com/juanfranem/opendoku" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.version="${VERSION}"
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q --spider http://127.0.0.1:8080/healthz || exit 1
