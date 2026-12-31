// The first message of a session in Claude's cloud (ADR-009). Plain words: the session runs aof's command itself.
export function firstMessage({ ref, branch, commit }) {
  return `Complete the work item ${ref} of this repository. Nobody is watching, so go on until it is accepted, or until it can go no further without the operator.

A tool that asks the operator for consent stops everything until somebody answers. The tools of \`claude-code-remote\`, such as \`get_environment\` and \`add_repo\`, do that, so do not call them. When something needs the operator, say so in a commit message and go on with what does not. Nobody reads the questions you ask in this session.

1. The branch. Work on \`${branch}\` only. It is on GitHub already and starts at ${commit.slice(0, 10)}. Whatever branch this session was started on, first run \`git fetch origin ${branch}\` and \`git switch -C ${branch} FETCH_HEAD\`. Push to no other branch, and open no pull request.

2. The machine. Before the work, find out with shell commands what this machine is missing: the tools this project's own instructions ask for, and \`aof --version\`. Then make a first commit that says so, even when nothing is missing, and push it: \`git commit --allow-empty\`, with the subject "${ref}: machine checked", and what is missing below it.

3. The work. Run aof's start command on the item: \`/aof:start ${ref}\`. If this session does not know that command, read \`.claude/commands/aof/start.md\` on the branch and do what it says for ${ref}.

4. After every commit, push: \`git push origin HEAD:refs/heads/${branch}\`. Commit and push at least every 30 minutes, also when the work is only half done. This machine can be taken away at any time, and what is not pushed goes with it. Do not rewrite what you have pushed: no amend, no rebase and no forced push.

5. When only the operator can go on, make a last commit, with \`git commit --allow-empty\` if there is nothing to add. Its message has your question, with all that is needed to answer it, and below that the line \`Aof-Cloud: needs-you\`. Push it and wait. The answer comes as a message in this session. Then go on: your next commit, without that line, says that you are at work again.

End every commit message with the line \`Claude-Session: \` and this session's link. It is how the operator finds the session.`;
}

// What `aof cloud stop` asks of a session.
export function stopMessage({ branch }) {
  return `Stop working on this item now. Commit what you have as it is, also when it is not finished, and push it: \`git push origin HEAD:refs/heads/${branch}\`. Your last commit, made with \`git commit --allow-empty\` if there is nothing to add, says how far you came, and has the line \`Aof-Cloud: stopped\` below that. It ends with the line \`Claude-Session: \` and this session's link, like the others. Once it is pushed, do no more.`;
}
