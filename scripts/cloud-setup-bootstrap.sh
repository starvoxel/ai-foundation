#!/bin/bash
# rev: 2
set -euo pipefail
# export AIF_AGENT=reviewer   # optional: start repos as this agent (see "Primary agent")
# ai-git signs commits with ssh-keygen.
{ apt-get update -q && apt-get install -y -q openssh-client; } || echo 'openssh-client not installed: ai-git cannot sign commits' >&2
npm install -g https://codeload.github.com/starvoxel/ai-foundation/tar.gz/refs/heads/main --ignore-scripts
bash "$(npm root -g)/ai-foundation/scripts/cloud-setup.sh"
