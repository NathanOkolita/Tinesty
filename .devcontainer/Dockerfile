FROM node:22-bookworm

# Keep the container toolchain identical to package.json. Pinning this in the
# image avoids an npx download and npm-version drift during every clean setup.
RUN npm install --global npm@11.12.1 \
    && npm cache clean --force
