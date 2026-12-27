#!/bin/bash
# The same image is a VM, or (GIT_HOST=1) the host that keeps the work repository.
home=/home/ubuntu
mkdir -p "$home/.ssh"
echo "$AUTHORIZED_KEY" > "$home/.ssh/authorized_keys"
[ -n "$STAND_IN_CLAUDE_VERSION" ] && echo "STAND_IN_CLAUDE_VERSION=$STAND_IN_CLAUDE_VERSION" >> /etc/environment
# The tests reach the work repository at 127.0.0.1; from in here that is the machine Docker runs on.
[ -n "$GIT_HOST_PORT" ] && git config --system "url.ssh://ubuntu@host.docker.internal:$GIT_HOST_PORT/.insteadOf" "ssh://ubuntu@127.0.0.1:$GIT_HOST_PORT/"
[ -n "$GIT_HOST" ] && git init -q --bare "$home/work.git"
# Not the whole home: on a prepared image that would copy every file in it.
for owned in "$home/.ssh" "$home/work.git"; do [ -e "$owned" ] && chown -R ubuntu:ubuntu "$owned"; done
chmod 700 "$home/.ssh"; chmod 600 "$home/.ssh/authorized_keys"
exec /usr/sbin/sshd -D -e
