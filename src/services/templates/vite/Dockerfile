# =========================
# Builder Stage
# =========================
FROM node:22-alpine AS builder

RUN apk add --no-cache git
WORKDIR /app

ARG REPO_URL
ARG OUT_DIR=dist

RUN git clone ${REPO_URL} .

RUN npm install -g pnpm@8

RUN if [ -f pnpm-lock.yaml ]; then \
      pnpm install --no-frozen-lockfile; \
    elif [ -f yarn.lock ]; then \
      corepack enable && yarn install; \
    elif [ -f package-lock.json ]; then \
      npm ci || npm install; \
    else \
      npm install; \
    fi

RUN if [ -f pnpm-lock.yaml ]; then \
      pnpm run build; \
    elif [ -f yarn.lock ]; then \
      yarn build; \
    else \
      npm run build; \
    fi

# 🔥 IMPORTANT: normalize output into a fixed folder
RUN mkdir -p /output && cp -r /app/${OUT_DIR}/* /output


# =========================
# Production Stage
# =========================
FROM nginx:alpine

RUN rm -rf /usr/share/nginx/html/*

# ✔ always fixed path
COPY --from=builder /output /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]