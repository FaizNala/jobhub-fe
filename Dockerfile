FROM oven/bun:1-alpine AS bun

FROM node:22-alpine AS builder

COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun
COPY --from=bun /usr/local/bin/bunx /usr/local/bin/bunx

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

ARG EXPO_PUBLIC_API_URL=http://localhost:8000
ARG EXPO_PUBLIC_MOCK_AUTH=false
ARG EXPO_PUBLIC_MOCK_MODE=false
ARG EXPO_PUBLIC_MOCK_HUNTER=false
ARG EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=""
ARG EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=""
ARG EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=""

ENV NODE_OPTIONS="--max-old-space-size=4096" \
    EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL}" \
    EXPO_PUBLIC_MOCK_AUTH="${EXPO_PUBLIC_MOCK_AUTH}" \
    EXPO_PUBLIC_MOCK_MODE="${EXPO_PUBLIC_MOCK_MODE}" \
    EXPO_PUBLIC_MOCK_HUNTER="${EXPO_PUBLIC_MOCK_HUNTER}" \
    EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID}" \
    EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID}" \
    EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID}"

RUN bunx expo export --platform web --output-dir dist

FROM nginx:1.27-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80/healthz >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
