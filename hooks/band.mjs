// Hooks module of the plugin: the engine loads it and calls register().
// It draws the progress of the current feature in a band above the prompt. It only reads.
// It also draws the side pane, adds a card under the welcome logo, sets the spinner's word and marks Brigade's agent rows.
// It opens the pane once by itself, closes it when no feature is left, and registers /brigade-board to show it.
// It runs with no Node and no DOM, and import() is refused.

import {
    PALETTE, bandLines, compactLine, fileText, folderName, nextStep, paneLines, pickFeature, spinnerWord, stage,
    title, welcomeLines, worktrees
} from './band-logic.mjs';

// The band's data, or null for no band.
// Without a feature its stage is null: only the welcome uses it.
let state = null;
let timer = null;

// Refreshes overlap: each takes a number, and an older result never replaces a newer one.
let started = 0;
let applied = 0;

// The pane opens by itself once; one the person asked for is never closed under them.
let offered = false;
let asked = false;

// What the pane shows: `board`, `plan` or `spec`.
let view = 'board';

const PANE = {
    id: 'brigade',
    title: 'Brigade',
    columns: 50
};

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
        return {
            branch: sessionBranch,
            stage: null,
            agents: []
        };
    }

    const { branch, folder } = picked.feature;
    const spec = await $.fs.read(`${folder}/spec.md`);
    const plan = await $.fs.exists(`${folder}/plan.md`) ? await $.fs.read(`${folder}/plan.md`) : null;

    const agents = await runningAgents($);

    return {
        branch,
        others: picked.others,
        title: title(spec),
        next: nextStep(plan),
        stage: stage({
            spec,
            plan,
            commis: agents.some((agent) => agent.type === 'brigade:commis')
        }),
        agents,
        spec,
        plan,
        now: await $.clock.now()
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
        if (state?.stage) {
            timer ??= $.clock.every(10000, () => refresh($));
        } else {
            timer?.cancel();
            timer = null;
        }

        $.ui.invalidate('ui.render');

        // A failed read says nothing about the feature.
        if (read && !read.stage && !asked) {
            await $.ui.close({
                id: PANE.id
            });
        }
    } catch {
        // The band is not worth an error in the session.
    }
}

async function openPane($) {
    try {
        await $.ui.open({
            ...PANE
        });

        $.ui.invalidate('ui.render');
    } catch {
        // No pane: the band stays.
    }
}

// Placed and shown, not waiting nor behind another tab.
async function paneDrawn($) {
    try {
        return (await $.ui.panes()).some((pane) => pane.id === PANE.id && pane.isPlaced && pane.isShown);
    } catch {
        return false;
    }
}

function show($, next) {
    view = next;
    $.ui.invalidate('ui.render');
}

async function closePane($) {
    try {
        await $.ui.close({
            id: PANE.id
        });

        $.ui.invalidate('ui.render');
    } catch {
        // The engine's own close mark remains.
    }
}

// One Text per line, a nested one per segment; an empty line keeps its row.
function textLines(Text, lines) {
    return lines.map((line) => h(Text, {
        wrap: 'truncate-end'
    }, ...(line.length > 0
        ? line.map(({ text, color, bold, dim }) => h(Text, {
            color,
            bold,
            dimColor: dim
        }, text))
        : [
            ' '
        ])));
}

export function register(on) {
    // Git may take seconds: the session start and the turn's end do not wait for the band.
    on('session.start', async ($, e, next) => {
        const result = await next(e);

        try {
            await $.command.register({
                name: 'brigade-board',
                description: 'Show the Brigade pane of the current feature',
                immediate: true,
                isTerminalOnly: true
            });
        } catch {
            // No command: the band stays.
        }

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
    }, async ($, e, next) => {
        const terminal = e.surface === 'terminal';

        // Only the fullscreen layout docks it: elsewhere it would take the room above the prompt.
        if (terminal && state?.stage && !offered && e.viewport?.isFullscreen === true) {
            offered = true;
            void openPane($);
        }

        const compact = terminal && state?.stage && await paneDrawn($);

        // Read after the wait: a refresh may have changed it.
        if (!state?.stage || e.props.hasSurvey) {
            return next(e);
        }

        const { Box, Text } = $.ui.resolve(e);

        const lines = compact ? [
            compactLine(state)
        ] : bandLines(state, e.props.bodyColumns);

        return h(Box, {
            flexDirection: 'column'
        }, ...textLines(Text, lines));
    });

    on('command.run', {
        command: 'brigade-board'
    }, async ($, e) => {
        offered = true;
        asked = true;
        view = 'board';

        try {
            await $.ui.open({
                ...PANE,
                rows: 40,
                focus: true
            });
        } catch {
            return {
                text: 'Brigade pane could not be opened.'
            };
        }

        $.ui.invalidate('ui.render');

        return {
            text: e.presentation.isFullscreen
                ? 'Brigade pane opened.'
                : 'Brigade pane opened above the prompt. For the side pane and mouse clicks, run /tui fullscreen.'
        };
    });

    on('ui.render', {
        component: 'Pane',
        requestId: 'brigade'
    }, ($, e, next) => {
        if (e.surface !== 'terminal' || (!state?.stage && !asked)) {
            return next(e);
        }

        const { Box, Text, Button, Markdown } = $.ui.resolve(e);

        const column = (...children) => h(Box, {
            flexDirection: 'column',
            paddingX: 1
        }, ...children);

        const name = {
            text: 'Brigade',
            color: PALETTE.brigade,
            bold: true
        };

        if (!state?.stage) {
            return column(...textLines(Text, [
                [
                    name,
                    {
                        text: '  no feature in progress'
                    }
                ]
            ]));
        }

        const button = (key, label, props) => h(Button, {
            key,
            label,
            plain: true,
            ...props
        });

        const footer = (...buttons) => h(Box, {
            flexDirection: 'row',
            gap: 4,
            marginTop: 2
        }, ...buttons, button('close', 'Close', {
            role: 'dismiss',
            onPress: () => closePane($)
        }));

        const file = (key, label, hotkey) => button(key, label, {
            hotkey,
            onPress: () => show($, key)
        });
        // A file gone since it was opened leaves the board.
        const shown = view === 'board' ? null : state[view];

        if (shown !== null) {
            return column(...textLines(Text, [
                [
                    name,
                    {
                        text: `  ${view}.md`
                    }
                ]
            ]), h(Box, {
                flexDirection: 'column',
                overflowY: 'scroll',
                marginTop: 1
            }, h(Markdown, {
                text: fileText(shown)
            })), footer(button('back', 'Back', {
                hotkey: 'b',
                onPress: () => show($, 'board')
            })));
        }

        const lines = paneLines(state, e.props.bodyColumns - 2, e.props.scroll.bodyRows);

        return column(...textLines(Text, lines), footer(...(state.plan === null
            ? []
            : [
                file('plan', 'Plan', 'p')
            ]), file('spec', 'Spec', 's')));
    });

    // The engine's logo stays, what Brigade adds comes under it.
    on('ui.render', {
        component: 'Welcome'
    }, async ($, e, next) => {
        // A copy of the header, as in the /resume preview, is not live.
        const read = e.surface === 'terminal' && e.props.isLive ? state : null;
        const lines = read ? welcomeLines(read) : [];

        if (lines.length === 0) {
            return next(e);
        }

        const { Box, Text } = $.ui.resolve(e);
        const drawn = textLines(Text, lines);

        return h(Box, {
            flexDirection: 'column'
        }, await next(e), read.stage
            ? h(Box, {
                flexDirection: 'column',
                borderStyle: 'round',
                borderColor: PALETTE.brigade,
                paddingX: 1,
                alignSelf: 'flex-start'
            }, ...drawn)
            : drawn[0]);
    });

    // Only the word changes: time, tokens and messages stay the engine's.
    on('ui.render', {
        component: 'Spinner'
    }, ($, e, next) => {
        if (e.surface !== 'terminal' || !state?.stage) {
            return next(e);
        }

        return next({
            ...e,
            props: {
                ...e.props,
                word: spinnerWord(state.agents)
            }
        });
    });

    // A mark beside the engine's row, which has no color of its own to change.
    on('ui.render', {
        component: 'AgentRow'
    }, async ($, e, next) => {
        const { type } = e.props;

        const color = e.surface === 'terminal' && type.startsWith('brigade:')
            ? PALETTE.roles[type.slice('brigade:'.length)]
            : undefined;

        if (!color) {
            return next(e);
        }

        const { Box, Text } = $.ui.resolve(e);

        return h(Box, {
            flexDirection: 'row'
        }, h(Text, {
            color
        }, '┃ '), await next(e));
    });
}
