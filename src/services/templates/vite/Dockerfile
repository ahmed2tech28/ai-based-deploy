# =========================
# Builder Stage
# =========================
FROM node:22-alpine AS builder

RUN apk add --no-cache git

WORKDIR /app

ARG REPO_URL

# Clone repo (fail fast if invalid)
RUN git clone ${REPO_URL} . || (echo "Git clone failed" && exit 1)

# Install pnpm (pin version to avoid lockfile mismatch issues)
RUN npm install -g pnpm@8

# =========================
# Install Dependencies
# =========================
RUN if [ -f pnpm-lock.yaml ]; then \
      pnpm install --no-frozen-lockfile; \
    elif [ -f yarn.lock ]; then \
      corepack enable && yarn install; \
    elif [ -f package-lock.json ]; then \
      npm ci || npm install; \
    else \
      npm install; \
    fi

# =========================
# Build Project
# =========================
RUN if [ -f pnpm-lock.yaml ]; then \
      pnpm run build; \
    elif [ -f yarn.lock ]; then \
      yarn build; \
    else \
      npm run build; \
    fi

# =========================
# Production Stage
# =========================
FROM nginx:alpine

RUN rm -rf /usr/share/nginx/html/*

# Copy build output safely (Vite default)
COPY --from=builder /app/${OUT_DIR} /usr/share/nginx/html

# SPA routing support
RUN echo $'server {\n\
  listen 80;\n\
  server_name _;\n\
  root /usr/share/nginx/html;\n\
  index index.html;\n\
\n\
  location / {\n\
    try_files $uri /index.html;\n\
  }\n\
}' > /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]