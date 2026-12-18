FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
ARG APP_IMAGE=
ARG APP_COMMIT=
RUN printf '{"image":"%s","commit":"%s"}\n' "$APP_IMAGE" "$APP_COMMIT" > dist/version.json

FROM nginxinc/nginx-unprivileged:stable-alpine-slim
LABEL org.opencontainers.image.source=https://github.com/aldn-io/Beach
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 3000
