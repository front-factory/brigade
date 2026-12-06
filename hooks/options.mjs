// Shared project options: the known keys of `.claude/brigade.json`, merged over the options detected from the project.
// `projectOptions(root)` returns `{ source, values }`: `legacy` for a 1.x manifest, `file` when the flat 2.0 file has a
// known key, `detected` otherwise. It never throws: each detection is dropped on its own on error.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const OPTIONS = [
    'defaultBranch',
    'baseBranch',
    'packageManager',
    'testCommand',
    'buildCommand',
    'lintCommand',
    'commitFormat',
    'codeLanguage',
    'docsLanguage'
];

export const CONVENTIONAL = 'Conventional Commits: `type(scope): description` with the types `feat` (new feature), `fix` (bug fix), `build`, `chore`, `ci`, `docs`, `perf`, `refactor`, `revert`, `style`, `test`; the scope is optional, a noun naming a section of the codebase; breaking change (major): `!` before the colon or a footer `BREAKING CHANGE: <description>`; the body starts after one blank line; imperative mood; subject and body lines 72 characters max.';

const FALLBACK = 'Follow the style of the recent commits (git log).';

const COMMITLINT = [
    'commitlint.config.js',
    'commitlint.config.cjs',
    'commitlint.config.mjs',
    'commitlint.config.ts',
    '.commitlintrc',
    '.commitlintrc.json',
    '.commitlintrc.js',
    '.commitlintrc.yml',
    join('.husky', 'commit-msg')
];

export function git(root, args) {
    return execFileSync('git', args, {
        cwd: root,
        encoding: 'utf8',
        timeout: 2000,
        stdio: [
            'ignore',
            'pipe',
            'ignore'
        ]
    }).trim();
}

function hasRef(root, ref) {
    try {
        git(root, [
            'show-ref',
            '--verify',
            '--quiet',
            ref
        ]);

        return true;
    } catch {
        return false;
    }
}

function defaultBranch(root) {
    try {
        const name = git(root, [
            'symbolic-ref',
            '--short',
            'refs/remotes/origin/HEAD'
        ]).replace(/^origin\//, '');

        if (name) {
            return name;
        }
    } catch {
        // No origin HEAD: look at the local branches.
    }

    return [
        'main',
        'master'
    ].find(name => hasRef(root, `refs/heads/${name}`));
}

function baseBranch(root, fallback) {
    if (hasRef(root, 'refs/heads/develop') || hasRef(root, 'refs/remotes/origin/develop')) {
        return 'develop';
    }

    return fallback;
}

function manifest(root) {
    try {
        const value = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

        return value !== null && typeof value === 'object' ? value : {};
    } catch {
        return existsSync(join(root, 'package.json')) ? {} : null;
    }
}

function packageManager(root, pkg) {
    const locks = [
        [
            'package-lock.json',
            'npm'
        ],
        [
            'pnpm-lock.yaml',
            'pnpm'
        ],
        [
            'yarn.lock',
            'yarn'
        ],
        [
            'bun.lock',
            'bun'
        ],
        [
            'bun.lockb',
            'bun'
        ]
    ];

    const lock = locks.find(([
        name
    ]) => existsSync(join(root, name)));

    if (lock) {
        return lock[1];
    }

    if (pkg && typeof pkg.packageManager === 'string') {
        const name = pkg.packageManager.split('@')[0];

        if (name) {
            return name;
        }
    }

    return pkg ? 'npm' : undefined;
}

function script(pkg, manager, name) {
    if (!manager || !pkg || !pkg.scripts || typeof pkg.scripts[name] !== 'string') {
        return undefined;
    }

    if (manager === 'npm') {
        return name === 'test' ? 'npm test' : `npm run ${name}`;
    }

    return `${manager} run ${name}`;
}

function commitFormat(root) {
    // No repository, no commits to follow: leave the key out.
    git(root, [
        'rev-parse',
        '--is-inside-work-tree'
    ]);

    if (COMMITLINT.some(name => existsSync(join(root, name)))) {
        return CONVENTIONAL;
    }

    try {
        const subjects = git(root, [
            'log',
            '-20',
            '--format=%s'
        ]).split(/\r?\n/).filter(Boolean);
        const matching = subjects.filter(line => /^[a-z]+(\([^)]+\))?!?: /.test(line));

        if (subjects.length >= 3 && matching.length / subjects.length >= 0.6) {
            return CONVENTIONAL;
        }
    } catch {
        // No history.
    }

    return FALLBACK;
}

// Detects the keys not in `known`: a known key costs no detection, except what another key needs.
function detect(root, known) {
    const found = {};
    const need = key => !(key in known);

    const attempt = (key, fn) => {
        try {
            found[key] = fn();
        } catch {
            // Leave the key out.
        }
    };

    let pkg = null;
    let manager;

    if (need('defaultBranch') || need('baseBranch')) {
        attempt('defaultBranch', () => defaultBranch(root));
    }

    if (need('baseBranch')) {
        attempt('baseBranch', () => baseBranch(root, found.defaultBranch));
    }

    if (need('packageManager') || need('testCommand') || need('buildCommand') || need('lintCommand')) {
        attempt('packageManager', () => {
            pkg = manifest(root);
            manager = packageManager(root, pkg);

            return manager;
        });
    }

    if (need('testCommand')) {
        attempt('testCommand', () => script(pkg, manager, 'test'));
    }

    if (need('buildCommand')) {
        attempt('buildCommand', () => script(pkg, manager, 'build'));
    }

    if (need('lintCommand')) {
        attempt('lintCommand', () => script(pkg, manager, 'lint'));
    }

    if (need('commitFormat')) {
        attempt('commitFormat', () => commitFormat(root));
    }

    return found;
}

function file(root) {
    try {
        const value = JSON.parse(readFileSync(join(root, '.claude', 'brigade.json'), 'utf8'));

        return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
        return null;
    }
}

export function projectOptions(root) {
    const value = file(root);
    const isObject = item => item !== null && typeof item === 'object';

    if (value && (isObject(value.answers) || isObject(value.files))) {
        return {
            source: 'legacy',
            values: {}
        };
    }

    const known = {};

    for (const key of OPTIONS) {
        if (value && typeof value[key] === 'string' && value[key] !== '') {
            known[key] = value[key];
        }
    }

    const detected = detect(root, known);
    const values = {};

    for (const key of OPTIONS) {
        const item = known[key] ?? detected[key];

        if (typeof item === 'string' && item !== '') {
            values[key] = item;
        }
    }

    return {
        source: Object.keys(known).length > 0 ? 'file' : 'detected',
        values
    };
}
