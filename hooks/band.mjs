// Hooks module of the plugin: the engine loads it and calls register().
// It draws the progress of the current feature in a band above the prompt. It only reads.
// It runs with no Node and no DOM, and import() is refused.

import {
    bandLines, folderName, pickFeature, stage, worktrees
} from './band-logic.mjs';

// The band's data, or null for no band.
let state = null;
let timer = null;

// Refreshes overlap: each takes a number, and an older result never replaces a newer one.
let started = 0;
let applied = 0;

// Subagents whose run ended: the list may still call them running at that moment.
const ended = new Set();

// `pending` is about to run, `waiting` holds inside its run.
const RUNNING = [
    'pending',
    'running',
    'waiting'
];

async function git($, cwd, args) {
    const result = await $.process.run([
        'git',
        ...args
    ], {
        cwd,
        timeoutMs: 5000
    });

    if (result.exitCode !== 0) {
        throw new Error(`git ${args[0]} failed`);
    }

    return result.stdout;
}

// A missing file, plan.md before the plan step, counts as never changed.
async function changedAt($, path) {
    try {
        return (await $.fs.stat(path)).mtimeMs;
    } catch {
        return 0;
    }
}

// The feature checked out in a worktree, or null; an unreadable worktree has none.
async function featureOf($, { path, branch }) {
    const folder = `${path}/.claude/context/features/${folderName(branch)}`;

    try {
        if (!await $.fs.exists(`${folder}/spec.md`)) {
            return null;
        }

        return {
            branch,
            folder,
            changed: Math.max(await changedAt($, `${folder}/spec.md`), await changedAt($, `${folder}/plan.md`))
        };
    } catch {
        return null;
    }
}

// The running subagents, the latest started last.
async function runningAgents($) {
    return (await $.agent.list())
        .filter(({ id, status }) => RUNNING.includes(status) && !ended.has(id))
        .sort((a, b) => a.startTime - b.startTime);
}

async function readBand($) {
    const cwd = await $.session.cwd();

    const porcelain = await git($, cwd, [
        'worktree',
        'list',
        '--porcelain'
    ]);

    const sessionBranch = (await git($, cwd, [
        'branch',
        '--show-current'
    ])).trim();
    const features = [];

    for (const worktree of worktrees(porcelain)) {
        const feature = await featureOf($, worktree);

        if (feature) {
            features.push(feature);
        }
    }

    const picked = pickFeature(features, sessionBranch);

    if (!picked) {
        return null;
    }

    const { branch, folder } = picked.feature;
    const spec = await $.fs.read(`${folder}/spec.md`);
    const plan = await $.fs.exists(`${folder}/plan.md`) ? await $.fs.read(`${folder}/plan.md`) : null;

    const agents = await runningAgents($);

    return {
        branch,
        others: picked.others,
        stage: stage({
            spec,
            plan,
            commis: agents.some((agent) => agent.type === 'brigade:commis')
        }),
        agents
    };
}

// Never rejects: the hooks do not await it.
async function refresh($) {
    const id = ++started;
    let read = null;

    try {
        read = await readBand($);
    } catch {
        // Any error: no band.
    }

    if (id < applied) {
        return;
    }

    applied = id;
    state = read;

    try {
        if (state) {
            timer ??= $.clock.every(10000, () => refresh($));
        } else {
            timer?.cancel();
            timer = null;
        }

        $.ui.invalidate('ui.render');
    } catch {
        // The band is not worth an error in the session.
    }
}

export function register(on) {
    // Git may take seconds: the session start and the turn's end do not wait for the band.
    on('session.start', async ($, e, next) => {
        const result = await next(e);

        void refresh($);

        return result;
    });

    // The spawn is never denied nor rewritten.
    on('agent.spawn', async ($, e, next) => {
        const result = await next(e);

        void refresh($);

        return result;
    });

    // Also a finished subagent that a message wakes: it runs again.
    on('turn.start', async ($, e, next) => {
        const result = await next(e);

        if (e.agentId !== undefined) {
            ended.delete(e.agentId);
            void refresh($);
        }

        return result;
    });

    on('turn.complete', async ($, e, next) => {
        const result = await next(e);

        if (e.agentId !== undefined) {
            ended.add(e.agentId);
        }

        void refresh($);

        return result;
    });

    on('ui.render', {
        component: 'AbovePrompt'
    }, ($, e, next) => {
        if (!state || e.props.hasSurvey) {
            return next(e);
        }

        const { Box, Text } = $.ui.resolve(e);

        return h(Box, {
            flexDirection: 'column'
        }, ...bandLines(state, e.props.bodyColumns).map((line) => h(Text, {
            wrap: 'truncate-end'
        }, ...line.map(({ text, color, bold, dim }) => h(Text, {
            color,
            bold,
            dimColor: dim
        }, text)))));
    });
}
