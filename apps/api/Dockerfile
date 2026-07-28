FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat
COPY package*.json ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci

FROM deps AS build
COPY . .
RUN npm run build -w @cleanops/shared && npm run prisma:generate -w @cleanops/api && npm run build -w @cleanops/api

FROM node:22-alpine
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat
COPY --from=build /app .
COPY apps/api/docker-entrypoint.sh /usr/local/bin/cleanops-api-entrypoint
RUN chmod +x /usr/local/bin/cleanops-api-entrypoint
EXPOSE 3001
ENTRYPOINT ["cleanops-api-entrypoint"]
CMD ["npm", "run", "start", "-w", "@cleanops/api"]
