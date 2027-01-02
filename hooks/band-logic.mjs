// Pure logic of the band: no engine API and no node: import.

// A step is a checkbox at column zero; indented ones are details.
const STEP = /^- \[( |x)\]/gm;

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

// The first unticked step, at column zero like STEP.
export function nextStep(plan) {
    return /^- \[ \] +(\S.*)$/m.exec(plan ?? '')?.[1].trimEnd() ?? null;
}

export function title(spec) {
    return /^# +(\S.*)$/m.exec(spec)?.[1].trimEnd() ?? null;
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

// The only place with color names: theme keys, so they follow the person's theme.
export const PALETTE = {
    brigade: 'warning',
    done: 'success',
    roles: {
        commis: 'planMode',
        'chef-de-partie': 'merged',
        aboyeur: 'bashBorder'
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

// The current Build carries its progress; the bar may be left out.
function currentStage(name, { ticked, total }, bar) {
    if (name !== 'Build') {
        return `● ${name}`;
    }

    const filled = Math.floor((ticked * CELLS) / total);
    const cells = bar ? `  ${'█'.repeat(filled)}${'░'.repeat(CELLS - filled)}` : '';

    return `● ${name}${cells} ${ticked}/${total}`;
}

function stagePart(name, index, progress, bar) {
    const at = STAGES.indexOf(progress.current);

    if (index < at) {
        return {
            text: `✓ ${name}`,
            color: PALETTE.done
        };
    }

    if (index > at) {
        return {
            text: `○ ${name}`,
            dim: true
        };
    }

    return {
        text: currentStage(name, progress, bar),
        color: PALETTE.brigade,
        bold: true
    };
}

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
        ...STAGES.flatMap((name, index) => {
            const part = stagePart(name, index, progress, bar);

            return index === 0
                ? [
                    part
                ]
                : [
                    plain('   '),
                    part
                ];
        })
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

    const name = codePoints(branch);
    const short = `${name.slice(0, Math.max(name.length - over - 1, 0)).join('')}…`;

    return stageLine(short, others, stage, false);
}

function agentLine({ type, description }, others) {
    const role = type.slice('brigade:'.length);
    const task = description.replace(/\s+/g, ' ').trim();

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
