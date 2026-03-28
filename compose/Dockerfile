# Dev container for local development shell
# Uses the same base image as the runtime stage
FROM node:22-alpine

# update npm to latest
RUN npm -g update

# Create a non-root user for running commands
RUN addgroup -S app && adduser -S app -G app

WORKDIR /app

# Run all commands as non-root user
USER app

# Default to an interactive shell; compose will override as needed
CMD ["sh"]
