FROM node:22-alpine

WORKDIR /app

# Docker CLI for container management
RUN apk add --no-cache docker-cli

# Enable pnpm
RUN corepack enable

# Install dependencies
COPY package.json pnpm-lock.yaml ./

RUN pnpm install

# Copy source
COPY . .

EXPOSE 3000

CMD ["pnpm", "dev"]