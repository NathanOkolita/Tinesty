# Build from repository root: docker build -f apps/web/Dockerfile \
#   --build-arg NEXT_PUBLIC_API_URL=http://localhost:3001 .
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json ./
COPY package-lock.json ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
RUN npm ci

FROM node:20-alpine AS build
WORKDIR /app
COPY package.json ./
COPY apps/web ./apps/web
COPY apps/api/package.json ./apps/api/
COPY --from=deps /app/node_modules ./node_modules
WORKDIR /app/apps/web
ARG NEXT_PUBLIC_API_URL=http://localhost:3001
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY apps/web/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/out /usr/share/nginx/html
EXPOSE 80
