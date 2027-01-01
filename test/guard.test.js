import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { decide, guardOff } from '../hooks/git-guard.mjs';

const protectedBranches = [
    'main',
    'develop'
];

const run = (command, { agent = 'brigade:aboyeur', branch = 'feat/x' } = {}) =>
    decide({
        command,
        agent,
        branch,
        protectedBranches
    })?.permissionDecision ?? null;

test('reads are never touched', () => {
    assert.equal(run('git status', {
        agent: ''
    }), null);

    assert.equal(run('git log --oneline -5', {
        agent: 'brigade:commis'
    }), null);

    assert.equal(run('git branch --show-current', {
        agent: ''
    }), null);

    assert.equal(run('npm run build', {
        agent: ''
    }), null);
});

test('more pure reads are not writes for the main session', () => {
    for (const command of [
        'git check-ignore -v a',
        'git check-attr -a a',
        'git check-ref-format refs/heads/x',
        'git diff-tree -r HEAD',
        'git diff-index HEAD',
        'git diff-files',
        'git name-rev HEAD',
        'git cherry main',
        'git range-diff a...b',
        'git whatchanged',
        'git help commit',
        'git version',
        'git var -l',
        'git count-objects -v',
        'git verify-commit HEAD',
        'git verify-tag v1',
        'git stash list',
        'git stash show -p',
        'git remote',
        'git remote -v',
        'git remote get-url origin',
        'git remote show origin',
        'git config user.name',
        'git config --get user.name',
        'git config --get-all x',
        'git config --list',
        'git config -l',
        'git config get user.name',
        'git config list',
        'git config --global user.name',
        'git config --local --show-origin user.name',
        'git config --file .gitmodules user.name',
        'git symbolic-ref HEAD',
        'git symbolic-ref --short -q HEAD',
        'git worktree list'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), null, command);
    }
});

test('the write forms of those commands are still denied for the main session', () => {
    for (const command of [
        'git config user.name x',
        'git config --global user.name x',
        'git config --unset x',
        'git config --unset-all x',
        'git config --add x y',
        'git config --replace-all x y',
        'git config --edit',
        'git config -e',
        'git config --rename-section a b',
        'git config --remove-section a',
        'git config set x y',
        'git config unset x',
        'git config edit',
        'git config --file f x y',
        'git config',
        'git symbolic-ref HEAD refs/heads/x',
        'git symbolic-ref -d HEAD',
        'git symbolic-ref --delete HEAD',
        'git stash drop',
        'git stash pop',
        'git remote add o u',
        'git remote remove o',
        'git remote set-url o u',
        'git worktree add ../x',
        'git worktree remove ../x'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('harmless reads are not writes for the main session', () => {
    for (const command of [
        'git merge-base a b',
        'git rev-list HEAD',
        'git for-each-ref',
        'git show-ref',
        'git ls-remote origin',
        'git fetch',
        'git tag',
        'git tag -l "v*"',
        'git tag --list',
        'git tag --contains abc',
        'git tag --points-at HEAD',
        'git reflog',
        'git reflog show HEAD',
        'git branch --list x',
        'git branch -l "feat/*"',
        'git branch -a',
        'git branch -r',
        'git branch -vv',
        'git branch --show-current',
        'git tag --sort=-v:refname',
        'git tag --sort -v:refname',
        'git tag --format=\'%(refname)\'',
        'git tag --column',
        'git branch --sort committerdate'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), null, command);
    }
});

test('tag, branch and reflog writes are still denied for the main session', () => {
    for (const command of [
        'git tag v1',
        'git tag -d v1',
        'git tag -a v1 -m x',
        'git branch x',
        'git branch -d x',
        'git tag --sort=x v1',
        'git tag --format=x v1',
        'git branch --sort x newbranch',
        'git reflog expire --all',
        'git reflog delete HEAD@{1}'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('git-operator: unknown write subcommands are asked, ref and history deletions denied', () => {
    for (const command of [
        'git update-ref refs/heads/x HEAD',
        'git ci -m x',
        'git frobnicate'
    ]) {
        assert.equal(run(command), 'ask', command);
    }

    for (const command of [
        'git update-ref -d refs/heads/x',
        'git filter-branch --all',
        'git reflog expire --all',
        'git reflog delete HEAD@{1}',
        'git gc --prune=now'
    ]) {
        assert.equal(run(command), 'deny', command);
    }
});

test('tag --force is asked for git-operator and denied for the main session', () => {
    for (const command of [
        'git tag -f v1',
        'git tag --force v1'
    ]) {
        assert.equal(run(command), 'ask', command);
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('branch flags that write: denied for the main session, allowed for git-operator (except -D, -f)', () => {
    for (const command of [
        'git branch -u origin/x',
        'git branch -t x',
        'git branch --track x',
        'git branch --set-upstream-to=origin/x',
        'git branch --unset-upstream',
        'git branch --edit-description',
        'git branch -dr origin/x'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);

        assert.equal(run(command), 'allow', command);
    }
});

test('branch -f/--force: denied for the main session, asked for git-operator', () => {
    for (const command of [
        'git branch -f x',
        'git branch --force x',
        'git branch -fu origin/x'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);

        assert.equal(run(command), 'ask', command);
    }
});

test('fetch --prune is a read', () => {
    assert.equal(run('git fetch --prune', {
        agent: ''
    }), null);

    assert.equal(run('git fetch --prune'), null);
});

test('git-operator: known safe writes are allowed', () => {
    for (const command of [
        'git tag v1',
        'git tag -a v1 -m "x"',
        'git branch feat/y',
        'git branch -m new',
        'git stash push',
        'git stash pop',
        'git mv a b',
        'git reset HEAD~1',
        'git pull',
        'git cherry-pick abc',
        'git revert abc',
        'git init',
        'git submodule update',
        'git notes add -m x'
    ]) {
        assert.equal(run(command), 'allow', command);
    }
});

test('git writes are denied for everyone but git-operator', () => {
    assert.equal(run('git commit -m "x"', {
        agent: ''
    }), 'deny');

    assert.equal(run('git add -A', {
        agent: 'brigade:commis'
    }), 'deny');

    assert.equal(run('git -C . checkout -b feat/y', {
        agent: ''
    }), 'deny');

    assert.equal(run('cd app && git push', {
        agent: ''
    }), 'deny');
});

test('git-operator commits freely on an unprotected branch', () => {
    assert.equal(run('git add src/a.js && git commit -m "feat: a"'), 'allow');
});

test('git-operator asks on protected branches, push, merge and rebase', () => {
    assert.equal(run('git commit -m "x"', {
        branch: 'develop'
    }), 'ask');

    assert.equal(run('git push origin feat/x'), 'ask');
    assert.equal(run('git merge feat/x'), 'ask');
    assert.equal(run('git rebase develop'), 'ask');
});

test('irreversible git is denied even for git-operator, recoverable discards ask', () => {
    assert.equal(run('git reset --hard HEAD~1'), 'deny');
    assert.equal(run('git push --force'), 'deny');
    assert.equal(run('git clean -fd'), 'deny');
    assert.equal(run('git branch -D old'), 'ask');
});

test('quoted text is not read as a command', () => {
    assert.equal(run('git commit -m "fix; git push"'), 'allow');
});

test('the strictest decision of a compound command wins', () => {
    assert.equal(run('git add a && git push'), 'ask');
});

test('global options before the subcommand are skipped', () => {
    assert.equal(run('git -C . push --force'), 'deny');
    assert.equal(run('git -c user.name=x push -f'), 'deny');
    assert.equal(run('git --git-dir=.git --no-pager reset --hard'), 'deny');
    assert.equal(run('git --work-tree . -C app commit -m "x"', {
        branch: 'develop'
    }), 'ask');

    assert.equal(run('git -C app add a.js'), 'allow');
    assert.equal(run('git -C app commit -m "x"', {
        agent: ''
    }), 'deny');
});

test('reads behind global options are not writes', () => {
    assert.equal(run('git -C . status', {
        agent: ''
    }), null);

    assert.equal(run('git -c core.pager=cat --no-pager log -3', {
        agent: ''
    }), null);

    assert.equal(run('git --version', {
        agent: ''
    }), null);
});

test('nested git commands are analysed', () => {
    assert.equal(run('echo $(git commit -m "x")', {
        agent: ''
    }), 'deny');

    assert.equal(run('echo `git add a`', {
        agent: ''
    }), 'deny');

    assert.equal(run('bash -c "git commit -m x"', {
        agent: ''
    }), 'deny');

    assert.equal(run('sh -c \'git push --force\''), 'deny');
    assert.equal(run('eval "git clean -fd"'), 'deny');
    assert.equal(run('git ls-files | xargs git rm', {
        agent: ''
    }), 'deny');

    assert.equal(run('bash -c "git add a"'), 'allow');
    assert.equal(run('echo $(git status)', {
        agent: ''
    }), null);

    assert.equal(run('bash -c "npm test"', {
        agent: ''
    }), null);

    assert.equal(run('echo $(echo $(echo $(echo $(git status))))', {
        agent: ''
    }), 'deny');
});

test('commands that destroy uncommitted work ask for git-operator', () => {
    assert.equal(run('git tag -d v1'), 'ask');
    assert.equal(run('git tag --delete v1'), 'ask');
    assert.equal(run('git checkout -- src/a.js'), 'ask');
    assert.equal(run('git checkout .'), 'ask');
    assert.equal(run('git checkout -f develop'), 'ask');
    assert.equal(run('git restore src/a.js'), 'ask');
    assert.equal(run('git switch --discard-changes develop'), 'ask');
    assert.equal(run('git stash drop'), 'ask');
    assert.equal(run('git stash clear'), 'ask');
    assert.equal(run('git checkout develop'), 'allow');
    assert.equal(run('git checkout -b feat/y'), 'allow');
    assert.equal(run('git restore --staged src/a.js'), 'allow');
    assert.equal(run('git stash'), 'allow');
});

test('git-operator is asked when the protected branches are unknown', () => {
    const unknown = (command, branch = 'feat/x') => decide({
        command,
        agent: 'brigade:aboyeur',
        branch,
        protectedBranches: null
    }).permissionDecision;

    assert.equal(unknown('git commit -m "x"'), 'ask');
    assert.equal(unknown('git add a'), 'allow');
    assert.equal(unknown('git push --force'), 'deny');
});

test('an unreadable hook payload asks and exits cleanly', () => {
    const hook = fileURLToPath(new URL('../hooks/git-guard.mjs', import.meta.url));

    for (const input of [
        '{bad',
        '',
        '[]',
        '"x"',
        'null'
    ]) {
        const result = spawnSync(process.execPath, [
            hook
        ], {
            input,
            encoding: 'utf8'
        });

        assert.equal(result.status, 0, `exit code for ${JSON.stringify(input)}`);
        const { hookSpecificOutput } = JSON.parse(result.stdout);

        assert.equal(hookSpecificOutput.hookEventName, 'PreToolUse');
        assert.equal(hookSpecificOutput.permissionDecision, 'ask');
        assert.match(hookSpecificOutput.permissionDecisionReason, /unreadable/);
    }
});

const WRAPPED = [
    'env git commit -m x',
    'env -i FOO=1 git commit -m x',
    'command git commit',
    '/usr/bin/git commit',
    './git commit',
    '(git commit -m x)',
    '{ git commit -m x; }',
    'if true; then git commit -m x; fi',
    'for i in 1; do git commit -m x; done',
    'time git commit',
    'sudo git commit',
    'nice -n 5 nohup git commit'
];

test('wrapped git writes are decided like plain ones', () => {
    for (const command of WRAPPED) {
        assert.equal(run(command, {
            branch: 'develop'
        }), 'ask', command);

        assert.equal(run(command), 'allow', command);
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('a dynamic subcommand cannot be analysed', () => {
    for (const command of [
        'git $(echo commit)',
        'git $SUB',
        'git `echo commit`'
    ]) {
        assert.equal(run(command), 'ask', command);
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('wrapped reads and mere mentions of git are not touched', () => {
    for (const command of [
        '(git status)',
        'env git log',
        '{ git diff; }',
        'sudo git show',
        'echo git commit',
        'grep git file'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), null, command);
    }
});

test('heredoc bodies are not read as commands', () => {
    // Backticks in an unquoted body really run: only the quoted variants carry them.
    const message = (open, tick = '`') => `git commit -m "$(cat <<${open}\nfix(guard): deny ${tick}git reset --hard${tick}\n\ngit checkout -- . is now denied, the kit's way\nEOF\n)"`;

    for (const open of [
        '\'EOF\'',
        '"EOF"',
        '-\'EOF\''
    ]) {
        assert.equal(run(message(open)), 'allow', open);
    }

    for (const open of [
        'EOF',
        '-EOF'
    ]) {
        assert.equal(run(message(open, '\'')), 'allow', open);
    }

    assert.equal(run(`${message('\'EOF\'')} && git push --force`), 'deny');
    assert.equal(run(`${message('\'EOF\'')}\ngit push --force`), 'deny');
    assert.equal(run(`${message('EOF', '\'')}\ngit push --force`), 'deny');
});

test('an unquoted heredoc still runs its substitutions', () => {
    assert.equal(run('cat <<EOF\n$(git reset --hard)\nEOF'), 'deny');
    assert.equal(run('cat <<EOF\n`git push`\nEOF'), 'ask');
    assert.equal(run('cat <<\'EOF\'\n$(git reset --hard)\nEOF'), null);
});

test('a heredoc that only mentions git is not a git write for the main session', () => {
    for (const command of [
        'cat > notes.md <<\'EOF\'\ngit push\nEOF',
        'cat > notes.md <<EOF\ngit push --force\nEOF'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), null);
    }
});

test('the protected-branch check follows switches inside the command', () => {
    assert.equal(run('git switch main && git commit -m x'), 'ask');
    assert.equal(run('git checkout develop && git pull'), 'ask');
    assert.equal(run('git switch -c feat/y && git commit -m x'), 'allow');
    assert.equal(run('git checkout -b feat/y main && git commit -m x'), 'allow');
    assert.equal(run('git switch - && git commit -m x'), 'ask');
    assert.equal(run('git switch --detach && git commit -m x'), 'ask');
    assert.equal(run('git switch "$B" && git commit -m x'), 'ask');
    assert.equal(run('git switch feat/y && git commit -m x', {
        branch: 'main'
    }), 'ask');

    assert.equal(run('git commit -m x && git switch main', {
        branch: 'feat/x'
    }), 'allow');

    assert.equal(run('git switch main && git switch -c feat/y && git commit -m x'), 'allow');
    assert.equal(run('git switch feat/y && git switch main && git commit -m x'), 'ask');
});

test('a switch or checkout that creates no branch makes the branch unknown', () => {
    assert.equal(run('git checkout feat/y && git commit -m x'), 'ask');
    assert.equal(run('git checkout develop && git pull'), 'ask');
    assert.equal(run('git checkout file.md && git commit -m x', {
        branch: 'main'
    }), 'ask');

    assert.equal(run('git checkout -- file.md && git commit -m x', {
        branch: 'main'
    }), 'ask');

    assert.equal(run('git checkout a.md b.md && git commit -m x', {
        branch: 'main'
    }), 'ask');

    assert.equal(run('git checkout -b feat/y && git checkout file.md && git commit -m x', {
        branch: 'main'
    }), 'ask');

    assert.equal(run('git checkout - && git commit -m x'), 'ask');
});

test('a << inside quotes or an arithmetic expression does not open a heredoc', () => {
    assert.equal(run('git commit -m "a << b"\ngit push --force'), 'deny');
    assert.equal(run('git commit -m \'a <<EOF\'\ngit push --force'), 'deny');
    assert.equal(run('echo $((1<<2))\ngit push --force'), 'deny');
    assert.equal(run('echo "$((1<<2))"\ngit push --force'), 'deny');
    assert.equal(run('git commit -m "$(cat <<\'EOF\'\nit\'s a << b\nEOF\n)"\ngit push --force'), 'deny');
});

test('BRIGADE_UNPROTECT_REFERENCE_BRANCH=1 lifts the reference branch only', async () => {
    const { mkdtempSync, mkdirSync, writeFileSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { protectedBranches: read } = await import('../hooks/git-guard.mjs');
    const root = mkdtempSync(join(tmpdir(), 'brigade-guard-'));

    try {
        mkdirSync(join(root, '.claude'));
        writeFileSync(join(root, '.claude', 'brigade.json'), JSON.stringify({
            defaultBranch: 'main',
            baseBranch: 'develop'
        }));

        const on = (command, branch, env) => decide({
            command,
            agent: 'brigade:aboyeur',
            branch,
            protectedBranches: read(root, env)
        }).permissionDecision;
        const commit = 'git commit -m "x"';

        assert.equal(on(commit, 'develop', {
            BRIGADE_UNPROTECT_REFERENCE_BRANCH: '1'
        }), 'allow');

        assert.equal(on(commit, 'main', {
            BRIGADE_UNPROTECT_REFERENCE_BRANCH: '1'
        }), 'ask');

        assert.equal(on('git push origin develop', 'develop', {
            BRIGADE_UNPROTECT_REFERENCE_BRANCH: '1'
        }), 'ask');

        assert.equal(on('git reset --hard', 'develop', {
            BRIGADE_UNPROTECT_REFERENCE_BRANCH: '1'
        }), 'deny');

        assert.equal(on(commit, 'develop', {}), 'ask');
        assert.equal(on(commit, 'develop', {
            BRIGADE_UNPROTECT_REFERENCE_BRANCH: '0'
        }), 'ask');

        assert.equal(read(join(root, 'missing'), {
            BRIGADE_UNPROTECT_REFERENCE_BRANCH: '1'
        }), null);
    } finally {
        rmSync(root, {
            recursive: true,
            force: true
        });
    }
});

test('protectedBranches detects the branches when there is no brigade.json', async () => {
    const { execFileSync } = await import('node:child_process');
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const { protectedBranches: read } = await import('../hooks/git-guard.mjs');
    const repo = mkdtempSync(join(tmpdir(), 'brigade-guard-'));
    const plain = mkdtempSync(join(tmpdir(), 'brigade-guard-'));

    const git = (...args) => execFileSync('git', args, {
        cwd: repo,
        stdio: 'ignore'
    });

    try {
        git('init', '-q', '-b', 'main');
        git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init');

        assert.deepEqual(read(repo, {}), [
            'main'
        ]);

        git('branch', 'develop');

        assert.deepEqual(read(repo, {}), [
            'main',
            'develop'
        ]);

        assert.deepEqual(read(repo, {
            BRIGADE_UNPROTECT_REFERENCE_BRANCH: '1'
        }), [
            'main'
        ]);

        assert.equal(read(plain, {}), null);
    } finally {
        rmSync(repo, {
            recursive: true,
            force: true
        });

        rmSync(plain, {
            recursive: true,
            force: true
        });
    }
});

test('a command without git prints nothing, in a folder that is not a repo', async () => {
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const hook = fileURLToPath(new URL('../hooks/git-guard.mjs', import.meta.url));
    const plain = mkdtempSync(join(tmpdir(), 'brigade-guard-'));

    try {
        const result = spawnSync(process.execPath, [
            hook
        ], {
            input: JSON.stringify({
                agent_type: 'brigade:aboyeur',
                agent_id: 'test-agent',
                tool_input: {
                    command: 'ls'
                },
                cwd: plain
            }),
            encoding: 'utf8',
            env: {
                ...process.env,
                CLAUDE_PROJECT_DIR: plain,
                GIT_CEILING_DIRECTORIES: tmpdir()
            }
        });

        assert.equal(result.status, 0);
        assert.equal(result.stdout, '');
    } finally {
        rmSync(plain, {
            recursive: true,
            force: true
        });
    }
});

test('BRIGADE_GIT_GUARD=off turns the hook off, any other value keeps it', () => {
    const hook = fileURLToPath(new URL('../hooks/git-guard.mjs', import.meta.url));

    const out = (command, agent, value) => {
        const env = {
            ...process.env
        };

        delete env.BRIGADE_GIT_GUARD;

        if (value !== undefined) {
            env.BRIGADE_GIT_GUARD = value;
        }

        const result = spawnSync(process.execPath, [
            hook
        ], {
            input: JSON.stringify({
                agent_type: agent,
                ...(agent ? {
                    agent_id: 'test-agent'
                } : {}),
                tool_input: {
                    command
                },
                cwd: fileURLToPath(new URL('..', import.meta.url))
            }),
            encoding: 'utf8',
            env
        });

        assert.equal(result.status, 0);

        return result.stdout;
    };

    assert.equal(out('git commit -m x', '', 'off'), '');
    assert.equal(out('git branch -D x', 'brigade:aboyeur', 'off'), '');

    for (const value of [
        undefined,
        '0',
        'on'
    ]) {
        assert.match(out('git commit -m x', '', value), /"deny"/, String(value));
        assert.match(out('git branch -D x', 'brigade:aboyeur', value), /"ask"/, String(value));
    }

    assert.equal(guardOff({
        BRIGADE_GIT_GUARD: 'off'
    }), true);

    assert.equal(guardOff({}), false);
});

test('timeout, stdbuf, a background & and a quoted subcommand are caught', () => {
    for (const command of [
        'timeout 10 git commit -m x',
        'timeout -k 5 10 git commit -m x',
        'timeout --signal KILL 10s git commit -m x',
        'stdbuf -oL git commit -m x',
        'stdbuf -o L git commit -m x',
        'sleep 1 & git commit -m x',
        'git \'commit\' -m x',
        'git "commit" -m x'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }

    assert.equal(run('git \'commit\' -m x'), 'ask');
    assert.equal(run('timeout 10 git commit -m x'), 'allow');
});

test('redirections and && are not split as a background &', () => {
    for (const command of [
        'git log 2>&1 | head',
        'git status &>/dev/null',
        'git status >&2',
        'git log &>>out.txt'
    ]) {
        assert.equal(run(command, {
            agent: ''
        }), null, command);
    }

    assert.equal(run('git commit -m x && git push'), 'ask');
});

const DISCARDS = [
    'git branch -D x',
    'git branch -D -f x',
    'git checkout -- a.js',
    'git checkout .',
    'git checkout -f',
    'git checkout --force main',
    'git restore a.js',
    'git restore --worktree a.js',
    'git restore -W a.js',
    'git restore --staged --worktree a.js',
    'git switch -f main',
    'git switch --force main',
    'git switch --discard-changes main',
    'git stash drop',
    'git stash drop stash@{1}',
    'git stash clear',
    'git tag -d v1',
    'git tag --delete v1',
    'git tag -d v1 v2'
];

const HARMLESS = [
    'git restore --staged a.js',
    'git restore -S a.js',
    'git branch -d x',
    'git checkout feat/x',
    'git switch feat/x',
    'git stash',
    'git stash pop',
    'git tag v1'
];

const IRREVERSIBLE = [
    'git reset --hard',
    'git reset --hard HEAD~1',
    'git push --force',
    'git push -f',
    'git push --force-with-lease',
    'git clean -f',
    'git clean -fd',
    'git clean -xdf',
    'git update-ref -d refs/heads/x',
    'git filter-branch --tree-filter x',
    'git reflog expire --all',
    'git reflog delete HEAD@{1}',
    'git gc --prune=now'
];

test('discards: ask for git-operator, deny for the main session', () => {
    for (const command of DISCARDS) {
        assert.equal(run(command), 'ask', command);
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('harmless look-alikes stay allowed for git-operator on an unprotected branch', () => {
    for (const command of HARMLESS) {
        assert.equal(run(command), 'allow', command);
    }
});

test('irreversible commands are denied for git-operator and the main session', () => {
    for (const command of IRREVERSIBLE) {
        assert.equal(run(command), 'deny', command);
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('compound commands: the strictest tier wins', () => {
    assert.equal(run('git restore a && git reset --hard'), 'deny');
    assert.equal(run('git reset --hard && git restore a'), 'deny');
    assert.equal(run('git restore a && git push origin feat/x'), 'ask');
    assert.equal(run('git stash drop && git commit -m x', {
        branch: 'main'
    }), 'ask');

    assert.equal(run('git restore a && git status'), 'ask');
});

test('wrapped discards are asked for git-operator', () => {
    for (const command of [
        'env X=1 git branch -D x',
        'sh -c "git stash drop"',
        'echo $(git tag -d v1)'
    ]) {
        assert.equal(run(command), 'ask', command);
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('the protected-branch rule itself asks for a non-discard write', () => {
    const on = (branch) => decide({
        command: 'git restore --staged a.js && git commit -m x',
        agent: 'brigade:aboyeur',
        branch,
        protectedBranches
    });

    assert.equal(on('main').permissionDecision, 'ask');
    assert.match(on('main').reason, /protected branch/);
    assert.equal(on('feat/x').permissionDecision, 'allow');
});

test('reasons name the tier', () => {
    const reason = (command) => decide({
        command,
        agent: 'brigade:aboyeur',
        branch: 'feat/x',
        protectedBranches
    }).reason;

    assert.match(reason('git reset --hard'), /irreversible/);
    assert.match(reason('git branch -D x'), /discards work/);
});

test('guardOff is true only for exactly "off"', () => {
    assert.equal(guardOff({
        BRIGADE_GIT_GUARD: 'off'
    }), true);

    for (const value of [
        'OFF',
        'false',
        '0',
        '',
        undefined
    ]) {
        assert.equal(guardOff({
            BRIGADE_GIT_GUARD: value
        }), false, String(value));
    }

    assert.equal(guardOff({}), false);
});

test('the spawned hook prints nothing when off, and the usual decisions otherwise', () => {
    const hook = fileURLToPath(new URL('../hooks/git-guard.mjs', import.meta.url));
    const cwd = fileURLToPath(new URL('..', import.meta.url));

    const out = (command, agent, value) => {
        const env = {
            ...process.env
        };

        delete env.BRIGADE_GIT_GUARD;

        if (value !== undefined) {
            env.BRIGADE_GIT_GUARD = value;
        }

        const result = spawnSync(process.execPath, [
            hook
        ], {
            input: JSON.stringify({
                agent_type: agent,
                ...(agent ? {
                    agent_id: 'test-agent'
                } : {}),
                tool_input: {
                    command
                },
                cwd
            }),
            encoding: 'utf8',
            env
        });

        assert.equal(result.status, 0);

        return result.stdout;
    };

    const cases = [
        {
            command: 'git commit -m x',
            agent: '',
            expected: 'deny'
        },
        {
            command: 'git reset --hard',
            agent: 'brigade:aboyeur',
            expected: 'deny'
        },
        {
            command: 'git branch -D x',
            agent: 'brigade:aboyeur',
            expected: 'ask'
        }
    ];

    for (const { command, agent, expected } of cases) {
        assert.equal(out(command, agent, 'off'), '', command);
        assert.match(out(command, agent), new RegExp(`"${expected}"`), command);
    }
});

test('agent_type without agent_id (claude --agent) is the main session', () => {
    const hook = fileURLToPath(new URL('../hooks/git-guard.mjs', import.meta.url));

    const env = {
        ...process.env
    };

    delete env.BRIGADE_GIT_GUARD;

    const result = spawnSync(process.execPath, [
        hook
    ], {
        input: JSON.stringify({
            agent_type: 'brigade:aboyeur',
            tool_input: {
                command: 'git commit -m x'
            },
            cwd: fileURLToPath(new URL('..', import.meta.url))
        }),
        encoding: 'utf8',
        env
    });

    assert.equal(result.status, 0);
    assert.match(result.stdout, /"deny"/);
});

test('main session: unknown subcommands are not writes, known writes stay denied', () => {
    for (const command of [
        'git merge-tree --write-tree a b',
        'git show-branch',
        'git frobnicate',
        'for b in $(git for-each-ref --format=\'%(refname:short)\' refs/heads --no-merged develop); do ahead=$(git rev-list --count develop..$b); echo "$b $ahead"; done; git merge-base develop chore/close-pending | cut -c1-7; git merge-tree --write-tree --name-only develop chore/close-pending 2>&1 | head -15'
    ]) {
        assert.equal(run(command, {
            agent: '',
            branch: 'develop'
        }), null, command);
    }

    for (const command of [
        'git update-ref refs/heads/x HEAD',
        'git worktree remove ../w',
        'git commit -m x',
        'git gc'
    ]) {
        assert.equal(run(command, {
            agent: '',
            branch: 'develop'
        }), 'deny', command);
    }
});

test('aliases are resolved once, shell aliases are asked', () => {
    const aliasOf = (name) => ({
        c: 'ci',
        ci: 'commit -v',
        sh: '!echo hi'
    })[name] ?? null;

    const decision = (command, agent, branch) => decide({
        command,
        agent,
        branch,
        protectedBranches,
        aliasOf
    })?.permissionDecision ?? null;

    assert.equal(decision('git ci -m x', '', 'feat/x'), 'deny');
    assert.equal(decision('git ci -m x', 'brigade:aboyeur', 'feat/x'), 'allow');
    assert.equal(decision('git ci -m x', 'brigade:aboyeur', 'develop'), 'ask');
    assert.equal(decision('git c -m x', '', 'feat/x'), 'deny');
    assert.equal(decision('git c -m x', 'brigade:aboyeur', 'feat/x'), 'ask');
    assert.equal(decision('git sh', '', 'feat/x'), 'ask');
    assert.equal(decision('git sh', 'brigade:aboyeur', 'feat/x'), 'ask');
});

test('the bare aboyeur name is also the git role', () => {
    assert.equal(run('git commit -m x', {
        agent: 'aboyeur'
    }), 'allow');
});

test('worktrees: add and remove are allowed for aboyeur, denied for the main session', () => {
    for (const command of [
        'git worktree add -b feat/x ../x develop',
        'git worktree remove ../x'
    ]) {
        assert.equal(run(command), 'allow', command);
        assert.equal(run(command, {
            agent: ''
        }), 'deny', command);
    }
});

test('worktrees: forced removal and prune are asked', () => {
    for (const command of [
        'git worktree remove --force ../x',
        'git worktree remove -f ../x',
        'git worktree prune'
    ]) {
        assert.equal(run(command), 'ask', command);
    }
});

// Absolute paths with forward slashes, as a POSIX shell takes them on every platform.
const at = (path) => resolve(path).replaceAll('\\', '/');

const folders = {
    [at('/repo/main')]: 'develop',
    [at('/repo/wt')]: 'feat/x',
    [at('/repo/my wt')]: 'feat/y',
    [at('/repo/other')]: 'feat/z'
};

const inFolder = (command, from = '/repo/main', { agent = 'brigade:aboyeur' } = {}) =>
    decide({
        command,
        agent,
        cwd: at(from),
        protectedBranches,
        branchOf: (dir) => folders[dir.replaceAll('\\', '/')] ?? '',
        exists: (dir) => !dir.includes('missing')
    });

const verdict = (command, from, options) => inFolder(command, from, options)?.permissionDecision ?? null;

test('git -C and cd are judged on the branch of the target folder', () => {
    const wt = at('/repo/wt');
    const main = at('/repo/main');

    for (const command of [
        `git -C ${wt} commit -m x`,
        `git -C "${wt}" commit -m x`,
        `cd "${wt}" && git commit -m x`,
        `cd '${wt}'; git commit -m x`,
        `cd ${wt}\ngit add a\ngit commit -m x`,
        `cd ${wt} &&\ngit commit -m x`,
        'git -C ../wt commit -m x',
        'cd ../wt && git commit -m x',
        'git -C .. -C wt commit -m x',
        'cd .. && git -C wt commit -m x',
        `git -C "${at('/repo/my wt')}" commit -m x`,
        `cd "${at('/repo/my wt')}" && git commit -m x`,
        `cd ${wt} && git commit -m "$(cat <<'EOF'\nfeat: x\nEOF\n)"`
    ]) {
        assert.equal(verdict(command), 'allow', command);
    }

    for (const command of [
        `git -C ${main} commit -m x`,
        `cd ${main} && git commit -m x`,
        `git -C "${main}" reset HEAD~1`,
        'cd ../main; git commit -m x',
        'git -C ../main commit -m x'
    ]) {
        assert.equal(verdict(command, '/repo/wt'), 'ask', command);
        assert.match(inFolder(command, '/repo/wt').reason, /"develop"/, command);
    }
});

test('two folders in one command are judged apart', () => {
    const wt = at('/repo/wt');
    const main = at('/repo/main');

    assert.equal(verdict(`git -C ${wt} commit -m x && git -C ${at('/repo/other')} commit -m y`), 'allow');
    assert.equal(verdict(`git -C ${wt} commit -m x && git commit -m y`), 'ask');
    assert.equal(verdict(`cd ${wt} && git commit -m x && cd ${main} && git commit -m y`, '/repo/wt'), 'ask');

    // A created branch is only known in its own folder.
    assert.equal(verdict(`git -C ${wt} switch -c feat/new && git commit -m x`), 'ask');
    assert.equal(verdict(`git -C ${wt} switch develop && git -C ${at('/repo/other')} commit -m x`), 'allow');
    assert.equal(verdict(`git switch -c feat/new && git -C ${main} commit -m x`), 'allow');
    assert.equal(verdict(`git switch develop && git -C ${wt} commit -m x`), 'allow');
    assert.equal(verdict(`git -C ${wt} switch develop && git -C ${wt} commit -m x`), 'ask');
});

test('a target folder that cannot be determined is asked', () => {
    const wt = at('/repo/wt');

    for (const command of [
        'git -C $DIR commit -m x',
        'git -C "$DIR" commit -m x',
        'git -C $(pwd) commit -m x',
        'git -C `git rev-parse --show-toplevel` commit -m x',
        'git -C ~/wt commit -m x',
        'git -C ../w* commit -m x',
        'git -C ../missing commit -m x',
        'cd $DIR && git commit -m x',
        'cd $(pwd) && git commit -m x',
        'cd ~ && git commit -m x',
        'cd && git commit -m x',
        'cd - && git commit -m x',
        'cd ../missing; git commit -m x',
        `pushd ${wt} && git commit -m x`,
        'popd; git commit -m x',
        `(cd ${wt} && git commit -m x)`,
        `(cd ${wt}); git commit -m x`,
        `bash -c "cd ${wt} && git commit -m x"`,
        `eval "cd ${wt}"; git commit -m x`,
        `cd ${wt} && bash -c "git commit -m x"`,
        `true || cd ${wt} && git commit -m x`,
        `true ||\ncd ${wt}; git commit -m x`,
        `echo | cd ${wt} && git commit -m x`,
        `cd ${wt} | cat; git commit -m x`,
        `cd ${wt} || git commit -m x`,
        `cd ${wt} && true & git commit -m x`,
        `false && cd ${wt}; git commit -m x`,
        `if true; then cd ${wt}; fi; git commit -m x`,
        `git --git-dir=${wt}/.git commit -m x`,
        `git --work-tree ${wt} commit -m x`,
        `GIT_DIR=${wt}/.git git commit -m x`,
        'cd $DIR && git switch -c feat/new && git commit -m x'
    ]) {
        assert.equal(verdict(command, '/repo/wt'), 'ask', command);
    }

    assert.equal(inFolder('git -C $DIR commit -m x').reason, 'Target folder cannot be analysed: confirm.');
});

test('folders change no other decision', () => {
    const wt = at('/repo/wt');

    assert.equal(verdict('git -C $DIR status'), null);
    assert.equal(verdict('cd $DIR && git log'), null);
    assert.equal(verdict(`git -C ${wt} commit -m x`, '/repo/main', {
        agent: ''
    }), 'deny');

    assert.equal(verdict(`git -C ${wt} push`), 'ask');
    assert.equal(verdict(`cd ${wt} && git merge develop`), 'ask');
    assert.equal(verdict('git -C $DIR reset --hard'), 'deny');
});

test('cd and -C inside a commit message do not count', () => {
    for (const command of [
        'git commit -m "cd /x && git -C /x commit"',
        'git commit -m \'-C /x; cd /x\'',
        'git commit -m "docs: a\ncd /x\n-C /x"'
    ]) {
        assert.equal(verdict(command, '/repo/wt'), 'allow', command);
        assert.equal(verdict(command, '/repo/main'), 'ask', command);
    }
});

test('Git Bash drive paths are read on win32', {
    skip: process.platform !== 'win32'
}, () => {
    const posix = at('/repo/wt').replace(/^([A-Za-z]):/, (_, drive) => `/${drive.toLowerCase()}`);

    assert.equal(verdict(`git -C ${posix} commit -m x`), 'allow');
    assert.equal(verdict(`cd "${posix}" && git commit -m x`), 'allow');
    assert.equal(verdict('cd /tmp && git commit -m x', '/repo/wt'), 'ask');
});

test('the spawned hook reads the branch of the targeted worktree', async () => {
    const { execFileSync } = await import('node:child_process');
    const { mkdtempSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const hook = fileURLToPath(new URL('../hooks/git-guard.mjs', import.meta.url));
    const base = mkdtempSync(join(tmpdir(), 'brigade-guard-'));
    const repo = join(base, 'main');
    const worktree = join(base, 'my wt');
    const posix = (path) => path.replaceAll('\\', '/');

    const git = (...args) => execFileSync('git', args, {
        cwd: repo,
        stdio: 'ignore'
    });

    const env = {
        ...process.env
    };

    delete env.BRIGADE_GIT_GUARD;
    delete env.BRIGADE_UNPROTECT_REFERENCE_BRANCH;

    const out = (command, cwd) => {
        const result = spawnSync(process.execPath, [
            hook
        ], {
            input: JSON.stringify({
                agent_type: 'brigade:aboyeur',
                agent_id: 'test-agent',
                tool_input: {
                    command
                },
                cwd
            }),
            encoding: 'utf8',
            env: {
                ...env,
                CLAUDE_PROJECT_DIR: repo
            }
        });

        assert.equal(result.status, 0);

        return result.stdout;
    };

    try {
        execFileSync('git', [
            'init',
            '-q',
            '-b',
            'develop',
            repo
        ]);

        git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'init');
        git('worktree', 'add', '-q', '-b', 'feat/x', worktree);

        assert.match(out(`git -C "${posix(worktree)}" commit -m x`, repo), /"allow"/);
        assert.match(out(`cd "${posix(worktree)}" && git commit -m x`, repo), /"allow"/);
        assert.match(out(`git -C "${posix(repo)}" commit -m x`, worktree), /"ask"/);
        assert.match(out(`cd "${posix(repo)}" && git commit -m x`, worktree), /"ask"/);
        assert.match(out('git -C ../missing commit -m x', worktree), /Target folder cannot be analysed/);
    } finally {
        rmSync(base, {
            recursive: true,
            force: true
        });
    }
});
