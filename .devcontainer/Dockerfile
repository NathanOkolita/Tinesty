FROM node:22-bookworm

# Infrastructure tooling is Python/Boto3 by product decision. Install it once
# in the cached devcontainer image rather than downloading it during each run.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends python3-venv \
    && rm -rf /var/lib/apt/lists/* \
    && python3 -m venv /opt/tinesty-infra \
    && /opt/tinesty-infra/bin/pip install --no-cache-dir boto3==1.35.99

ENV PATH="/opt/tinesty-infra/bin:${PATH}"

# Keep the container toolchain identical to package.json. Pinning this in the
# image avoids an npx download and npm-version drift during every clean setup.
RUN npm install --global npm@11.12.1 \
    && npm cache clean --force
