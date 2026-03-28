### Build stage: compile TypeScript and generate artifacts
FROM node:22-alpine AS build

RUN mkdir -p /app

WORKDIR /app

# update npm to latest
RUN npm -g update

# Install all dependencies (including dev) for building
COPY package.json package-lock.json ./
RUN npm ci

# Copy source and build
COPY . .

# Build the application
RUN npm run build


### Runtime stage: minimal image with only what is needed to run
FROM node:22-alpine AS runtime

RUN addgroup -S app && adduser -S app -G app

WORKDIR /app

# Preload env-bootstrap and Datadog tracer (can be overridden by ops)
ENV NODE_OPTIONS="--import ./env-bootstrap.mjs --import dd-trace/initialize.mjs"

# Install only production dependencies
COPY package.json package-lock.json ./
COPY env-bootstrap.mjs ./
RUN npm ci --omit=dev

# Copy built artifacts and bootstrap script from the build stage
COPY --from=build /app/dist ./dist

RUN chown -R app:app /app

USER app

# Expose the default listen port (can be overridden via LISTEN_PORT env)
ARG LISTEN_PORT=3000
ENV EXPRESS__LISTEN_PORT=${LISTEN_PORT}
EXPOSE ${LISTEN_PORT}

# Preload env-bootstrap and Datadog tracer (can be overridden by ops)
ENV NODE_OPTIONS="--import /app/env-bootstrap.mjs --import dd-trace/initialize.mjs"

# Start the compiled NestJS application
CMD ["node", "dist/src/run.js"]

