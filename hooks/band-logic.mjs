// Pure logic of the band: no engine API and no node: import.

// A step is a checkbox at column zero; indented ones are details.
const STEP = /^- \[( |x)\](.*)$/gm;

export function stage({ spec, plan, commis }) {
    if (spec === null) {
        return null;
    }

    const steps = [
        ...(plan ?? '').matchAll(STEP)
    ];
    const total = steps.length;
    const ticked = steps.filter((step) => step[1] === 'x').length;
    let current = 'Build';

    if (plan === null) {
        current = 'Spec';
    } else if (total === 0 || (ticked === 0 && !commis)) {
        current = 'Plan';
    } else if (ticked === total) {
        current = 'Review';
    }

    return {
        current,
        ticked,
        total
    };
}

// Blocks of `git worktree list --porcelain`; detached and bare ones have no branch line.
export function worktrees(porcelain) {
    return porcelain.split(/\r?\n\r?\n/).flatMap((block) => {
        const path = /^worktree (.+?)$/m.exec(block);
        const branch = /^branch refs\/heads\/(.+?)$/m.exec(block);

        return path && branch
            ? [
                {
                    path: path[1],
                    branch: branch[1]
                }
            ]
            : [];
    });
}

// The engine refuses a whole drawing for one control character in a text.
export function oneLine(text) {
    return text.replace(/(?!\s)\p{Cc}/gu, '').replace(/\s+/g, ' ').trim();
}

const firstMatch = (pattern, text) => oneLine(pattern.exec(text)?.[1] ?? '') || null;

// The first unticked step, at column zero like STEP.
export function nextStep(plan) {
    return firstMatch(/^- \[ \] +(\S.*)$/m, plan ?? '');
}

export function title(spec) {
    return firstMatch(/^# +(\S.*)$/m, spec);
}

// Every step of the plan, by its title without the number.
export function planSteps(plan) {
    return [
        ...(plan ?? '').matchAll(STEP)
    ].map((step) => ({
        done: step[1] === 'x',
        title: oneLine(step[2]).replace(/^\d+\. /, '')
    }));
}

export function folderName(branch) {
    return branch.replaceAll('/', '-');
}

// The session's own feature first, else the most recently changed one.
export function pickFeature(features, sessionBranch) {
    if (features.length === 0) {
        return null;
    }

    const feature = features.find((item) => item.branch === sessionBranch)
        ?? features.reduce((latest, item) => (item.changed > latest.changed ? item : latest));

    return {
        feature,
        others: features.length - 1
    };
}

// The colors of all but the pane's board: theme keys, so they follow the person's theme.
export const PALETTE = {
    brigade: 'warning',
    done: 'success',
    roles: {
        commis: 'planMode',
        'chef-de-partie': 'merged',
        aboyeur: 'bashBorder'
    }
};

// The board of the pane paints its background and every text, so a light theme changes nothing.
export const BOARD = {
    background: '#1b1b19',
    brigade: '#f2b33d',
    done: '#7fc97a',
    text: '#e9e6de',
    secondary: '#85827a',
    line: '#3a3935',
    roles: {
        commis: '#56b6c2',
        'chef-de-partie': '#b48ce8',
        aboyeur: '#ee7fa5'
    }
};

const STAGES = [
    'Spec',
    'Plan',
    'Build',
    'Review'
];

const CELLS = 10;

const plain = (text) => ({
    text
});

const rule = () => ({
    text: '┃ ',
    color: PALETTE.brigade
});

const more = (count) => (count > 0 ? ` +${count}` : '');

const codePoints = (text) => [
    ...text
];

const size = (line) => line.reduce((length, part) => length + codePoints(part.text).length, 0);

const cut = (text, room) => (codePoints(text).length <= room
    ? text
    : `${codePoints(text).slice(0, Math.max(room - 1, 0)).join('')}…`);

const filledCells = ({ ticked, total }, cells) => Math.floor((ticked * cells) / total);

// The current Build carries its progress; the bar may be left out.
function currentStage(name, progress, bar) {
    const { ticked, total } = progress;

    if (name !== 'Build') {
        return `● ${name}`;
    }

    const filled = filledCells(progress, CELLS);
    const cells = bar ? `  ${'█'.repeat(filled)}${'░'.repeat(CELLS - filled)}` : '';

    return `● ${name}${cells} ${ticked}/${total}`;
}

function stagePart(name, index, current, label, colors) {
    const at = STAGES.indexOf(current);

    if (index < at) {
        return {
            text: `✓ ${name}`,
            color: colors.done
        };
    }

    if (index > at) {
        return {
            text: `○ ${name}`,
            dim: true
        };
    }

    return {
        text: label,
        color: colors.brigade,
        bold: true
    };
}

// The four stages, `gap` apart; `label` gives the text of the current one.
const stageParts = (current, gap, label, colors = PALETTE) => STAGES.flatMap((name, index) => {
    const part = stagePart(name, index, current, label(name), colors);

    return index === 0
        ? [
            part
        ]
        : [
            plain(gap),
            part
        ];
});

function stageLine(branch, others, progress, bar) {
    return [
        rule(),
        {
            text: 'Brigade',
            color: PALETTE.brigade,
            bold: true
        },
        plain('  '),
        plain(`${branch}${more(others)}`),
        plain('     '),
        ...stageParts(progress.current, '   ', (name) => currentStage(name, progress, bar))
    ];
}

// Too wide: the bar goes first, then the end of the branch name.
function fitStageLine({ branch, others, stage }, width) {
    const full = stageLine(branch, others, stage, true);

    if (size(full) <= width) {
        return full;
    }

    const bare = stageLine(branch, others, stage, false);
    const over = size(bare) - width;

    if (over <= 0) {
        return bare;
    }

    return stageLine(cut(branch, codePoints(branch).length - over), others, stage, false);
}

function agentLine({ type, description }, others) {
    const role = type.slice('brigade:'.length);
    const task = oneLine(description);

    return [
        rule(),
        {
            text: role,
            color: PALETTE.roles[role]
        },
        plain(' '.repeat(Math.max(9 - role.length, 2))),
        plain(`${task}${more(others)}`)
    ];
}

// Widths are in code points; a cut line gives up its last one to the ellipsis.
function truncate(line, width) {
    if (size(line) <= width) {
        return line;
    }

    const kept = [];
    let room = width - 1;

    for (const part of line) {
        const visible = codePoints(part.text).slice(0, room);

        if (visible.length === 0) {
            break;
        }

        room -= visible.length;
        kept.push({
            ...part,
            text: visible.join('')
        });
    }

    return [
        ...kept,
        plain('…')
    ];
}

// The stage line, then one for the latest brigade subagent while any runs.
export function bandLines({ branch, others, stage, agents }, width) {
    if (width < 1) {
        return [];
    }

    const lines = [
        fitStageLine({
            branch,
            others,
            stage
        }, width)
    ];
    const brigade = agents.filter((agent) => agent.type.startsWith('brigade:'));

    if (brigade.length > 0) {
        lines.push(agentLine(brigade.at(-1), brigade.length - 1));
    }

    return lines.map((line) => truncate(line, width));
}

const WORDS = {
    commis: 'Cooking',
    'chef-de-partie': 'Tasting',
    aboyeur: 'Calling the pass'
};

// The latest started brigade subagent names the work.
export function spinnerWord(agents) {
    const latest = agents.findLast((agent) => agent.type.startsWith('brigade:'));

    return WORDS[latest?.type.slice('brigade:'.length)] ?? 'Running the kitchen';
}

const field = (label, value) => (value
    ? [
        [
            plain(`${label.padEnd(9)}${value}`)
        ]
    ]
    : []);

// The welcome card; without a feature one line, and nothing without a branch.
export function welcomeLines({ branch, others, stage, title, next }) {
    if (!branch) {
        return [];
    }

    const name = {
        text: 'Brigade',
        color: PALETTE.brigade,
        bold: true
    };

    if (!stage) {
        return [
            [
                name,
                plain(`  ${branch}`)
            ]
        ];
    }

    const { current, ticked, total } = stage;

    return [
        [
            name
        ],
        ...field('Branch', `${branch}${more(others)}`),
        ...field('Feature', title),
        ...field('Stage', current === 'Build' ? `${current} ${ticked}/${total}` : current),
        ...field('Next', next)
    ];
}

export function elapsed(ms) {
    const seconds = Math.floor(Math.max(ms, 0) / 1000);
    const minutes = Math.floor(seconds / 60);
    const two = (value) => String(value).padStart(2, '0');

    if (minutes === 0) {
        return `${seconds}s`;
    }

    return minutes < 60
        ? `${minutes}m ${two(seconds % 60)}s`
        : `${Math.floor(minutes / 60)}h ${two(minutes % 60)}m`;
}

const PANE_WIDTH = 80;

// The width of the spec's example: wider, the stage gaps grow from its ones.
const PANE_BASE = 48;

// The rows of the pane that are not steps, its top row and its footer included.
const PANE_FIXED = 21;

const quiet = (text) => ({
    text,
    color: BOARD.secondary
});

const faint = (text) => ({
    text,
    color: BOARD.line
});

const amber = (text) => ({
    text,
    color: BOARD.brigade
});

const strong = (text) => ({
    text,
    bold: true
});

// `right` ends at the width, at least `least` spaces after `left`.
function spread(left, right, width, least) {
    return [
        ...left,
        plain(' '.repeat(Math.max(width - size(left) - size(right), least))),
        ...right
    ];
}

function paneStages(current, width) {
    // The band dims a coming stage; the pane has its own grey.
    const line = (gap) => stageParts(current, ' '.repeat(gap), (name) => `● ${name}`, BOARD)
        .map((part) => (part.dim ? quiet(part.text) : part));
    const extra = Math.floor(Math.max(width - PANE_BASE, 0) / (STAGES.length - 1));

    return size(line(6)) <= width ? line(6 + extra) : line(2);
}

function progressBar(progress, width) {
    const label = `${progress.ticked} of ${progress.total}`;
    const cells = Math.max(width - label.length - 2, 0);
    const filled = filledCells(progress, cells);

    return [
        amber('━'.repeat(filled)),
        faint('━'.repeat(cells - filled)),
        plain(`  ${label}`)
    ];
}

// A cut title keeps its `now` where there is room for both.
function stepLine({ done, title }, current, width) {
    const mark = (part) => [
        part,
        plain('  ')
    ];
    const room = width - 3;

    if (current) {
        const titleRoom = room - ' now'.length;

        return titleRoom > 0
            ? spread([
                ...mark(amber('●')),
                strong(cut(title, titleRoom))
            ], [
                amber('now')
            ], width, 1)
            : [
                ...mark(amber('●')),
                strong(title)
            ];
    }

    const text = cut(title, Math.max(room, 1));

    return done
        ? [
            ...mark({
                text: '✓',
                color: BOARD.done
            }),
            quiet(text)
        ]
        : [
            ...mark(quiet('○')),
            plain(text)
        ];
}

// The steps that fit in the pane, around the first unticked one, with what is hidden.
function stepWindow(steps, building, width, rows) {
    const next = steps.findIndex((step) => !step.done);
    const anchor = next < 0 ? steps.length - 1 : next;
    const room = rows - PANE_FIXED;
    const shown = steps.length <= Math.max(room, 1) ? steps.length : Math.max(room - 2, 1);
    const first = Math.min(Math.max(anchor - Math.floor(shown / 2), 0), steps.length - shown);
    const hidden = steps.length - first - shown;

    const count = (arrow, value) => (value > 0
        ? [
            [
                quiet(`${arrow} ${value} more`)
            ]
        ]
        : []);

    return [
        ...count('↑', first),
        ...steps.slice(first, first + shown)
            .map((step, index) => stepLine(step, building && first + index === next, width)),
        ...count('↓', hidden)
    ];
}

// One line per role, with its latest run while one runs.
function roleLine(role, { agents, now }, width) {
    const run = agents.findLast((agent) => agent.type === `brigade:${role}`);
    const gap = ' '.repeat(16 - role.length);

    if (!run) {
        return [
            quiet(role),
            quiet(`${gap}Waiting`)
        ];
    }

    return spread([
        {
            text: role,
            color: BOARD.roles[role]
        },
        plain(`${gap}${WORDS[role]}`)
    ], [
        quiet(elapsed(now - run.startTime))
    ], width, 2);
}

// The side pane from its header to the roles; a blank row is an empty line.
export function paneLines(state, width, rows) {
    const inner = Math.min(width, PANE_WIDTH);

    if (inner < 1) {
        return [];
    }

    const { branch, others, stage, plan } = state;
    const steps = planSteps(plan);

    const progress = steps.length > 0
        ? [
            progressBar(stage, inner),
            [],
            [],
            [
                quiet('Steps')
            ],
            [],
            ...stepWindow(steps, stage.current === 'Build', inner, rows),
            [],
            []
        ]
        : [
            []
        ];

    const lines = [
        spread([
            {
                ...amber('Brigade'),
                bold: true
            }
        ], [
            quiet(`${branch}${more(others)}`)
        ], inner, 2),
        [
            faint('─'.repeat(inner))
        ],
        [],
        paneStages(stage.current, inner),
        [],
        ...progress,
        [
            quiet('In the kitchen')
        ],
        [],
        ...Object.keys(WORDS).map((role) => roleLine(role, state, inner))
    ];

    // What has no color yet, the ellipsis of a cut line too, is the normal text.
    return lines.map((line) => truncate(line, inner).map((part) => ({
        color: BOARD.text,
        ...part
    })));
}

// The band's one line while the pane is drawn: the stage and the latest brigade role.
export function compactLine({ stage, agents }) {
    const { current, ticked, total } = stage;
    const role = agents.findLast((agent) => agent.type.startsWith('brigade:'))?.type.slice('brigade:'.length);

    return [
        {
            text: 'Brigade',
            color: PALETTE.brigade,
            bold: true
        },
        plain(`  ${current === 'Build' ? `${current} ${ticked}/${total}` : current}`),
        ...(role
            ? [
                plain('  '),
                {
                    text: role,
                    color: PALETTE.roles[role]
                }
            ]
            : [])
    ];
}

// The engine's Markdown takes 100000 characters, with tab and newline its only control ones.
const FILE_LIMIT = 90000;

export function fileText(text) {
    const clean = text.replace(/\r\n/g, '\n').replace(/(?![\t\n])\p{Cc}/gu, '');

    // A surrogate pair is kept whole or left out.
    return clean.length > FILE_LIMIT
        ? clean.slice(0, FILE_LIMIT).replace(/[\uD800-\uDBFF]$/, '')
        : clean;
}
