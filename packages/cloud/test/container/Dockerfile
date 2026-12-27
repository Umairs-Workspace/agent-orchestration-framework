# A stand-in for a pool VM: Node 20, git, build tools, sshd, an ordinary `ubuntu` user and `runner-hold`.
FROM node:20-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssh-server openssh-client git build-essential python3 sudo procps curl xz-utils ca-certificates && rm -rf /var/lib/apt/lists/*
RUN useradd -m -u 1500 -s /bin/bash ubuntu && echo 'ubuntu ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/ubuntu \
 && mkdir -p /run/sshd /var/lib/runner && chown ubuntu /var/lib/runner
COPY runner-hold claude start.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/runner-hold /usr/local/bin/claude /usr/local/bin/start.sh
CMD ["/usr/local/bin/start.sh"]
