FROM node:22-bookworm

# Infrastructure tooling is Python/Boto3 by product decision. Install it once
# in the cached devcontainer image rather than downloading it during each run.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
        fonts-freefont-ttf \
        fonts-ipafont-gothic \
        fonts-liberation \
        fonts-noto-color-emoji \
        fonts-tlwg-loma-otf \
        fonts-unifont \
        fonts-wqy-zenhei \
        libasound2 \
        libatk-bridge2.0-0 \
        libatk1.0-0 \
        libatspi2.0-0 \
        libcups2 \
        libdbus-1-3 \
        libdrm2 \
        libgbm1 \
        libnspr4 \
        libnss3 \
        libxcomposite1 \
        libxdamage1 \
        libxfixes3 \
        libxkbcommon0 \
        libxrandr2 \
        python3-venv \
        xfonts-scalable \
        xvfb \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/tinesty-infra \
    && /opt/tinesty-infra/bin/pip install --no-cache-dir boto3==1.35.99

ENV PATH="/opt/tinesty-infra/bin:${PATH}"

# Keep the container toolchain identical to package.json. Pinning this in the
# image avoids an npx download and npm-version drift during every clean setup.
RUN npm install --global npm@11.12.1 \
    && npm cache clean --force
