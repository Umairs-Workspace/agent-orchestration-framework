// Install all workspaces into this script's own tree: root tests also bundle UI components.
// Only Yarn's cache is shared. No shell shims or links to another checkout are created.
import { runYarn, repoRoot } from './yarn.mjs';
console.log('prepare-worktree: yarn install --immutable in ' + repoRoot);
// Skip lifecycle execution even for reviewed exceptions during ordinary preparation.
// Linux native compilation is an explicit step: `yarn rebuild node-pty`, or `--native` here, which a cloud VM uses.
const installed = runYarn(['install', '--immutable', '--mode=skip-build']);
process.exit(installed || !process.argv.includes('--native') ? installed : runYarn(['rebuild', 'node-pty']));
