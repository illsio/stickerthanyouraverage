FROM node:22-alpine

WORKDIR /app

# Prisma needs OpenSSL at runtime in Alpine.
# sharp needs vips for image processing.
RUN apk add --no-cache openssl vips

# Install dependencies (prisma generate runs via postinstall-less explicit step).
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

# Copy source and prisma schema.
COPY prisma ./prisma
COPY src ./src
COPY seed-images ./seed-images
COPY docker-entrypoint.sh ./docker-entrypoint.sh

# Ensure Unix line endings and executable bit inside the image.
RUN sed -i 's/\r$//' ./docker-entrypoint.sh && chmod +x ./docker-entrypoint.sh

# Generate the Prisma client against the schema.
RUN npx prisma generate

EXPOSE 4000

ENTRYPOINT ["/bin/sh", "./docker-entrypoint.sh"]
