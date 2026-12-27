// Is the Claude token anywhere in these commits? Every commit is read whole: names, messages, file names,
// and text and binary content. `git` runs one git command and hands over its output as it comes.
export async function commitsHoldToken({ git, token, commits, known }) {
  const needle = Buffer.from(token);
  let tail = Buffer.alloc(0);
  let found = false;
  const onStdout = (chunk) => {
    const joined = Buffer.concat([tail, chunk]);
    found ||= joined.includes(needle);
    tail = joined.subarray(Math.max(0, joined.length - needle.length + 1));
  };
  await git(["log", "-p", "--text", "-m", "--no-ext-diff", "--no-textconv", "--format=%an %ae %cn %ce%n%B", ...commits, "--not", ...known], { onStdout });
  return found;
}
