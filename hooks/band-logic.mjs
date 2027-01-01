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

const STAGES = [
    'Spec',
    'Plan',
    'Build',
    'Review'
];

const plain = (text) => ({
    text,
    current: false
});

const more = (count) => (count > 0 ? ` +${count}` : '');

function stageLine(branch, others, { current, ticked, total }) {
    const at = STAGES.indexOf(current);

    return [
        plain(`Brigade  ${branch}${more(others)}   `),
        ...STAGES.flatMap((name, index) => {
            const count = name === 'Build' && index === at ? ` ${ticked}/${total}` : '';
            const done = index < at ? ' ✓' : '';

            const part = {
                text: `${name}${count}${done}`,
                current: index === at
            };

            return index === 0
                ? [
                    part
                ]
                : [
                    plain('  '),
                    part
                ];
        })
    ];
}

const codePoints = (text) => [
    ...text
];

// Widths are in code points; a cut line gives up its last one to the ellipsis.
function truncate(line, width) {
    if (line.reduce((length, part) => length + codePoints(part.text).length, 0) <= width) {
        return line;
    }

    const kept = [];
    let room = width - 1;

    for (const { text, current } of line) {
        const visible = codePoints(text).slice(0, room);

        if (visible.length === 0) {
            break;
        }

        room -= visible.length;
        kept.push({
            text: visible.join(''),
            current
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
        stageLine(branch, others, stage)
    ];
    const brigade = agents.filter((agent) => agent.type.startsWith('brigade:'));

    if (brigade.length > 0) {
        const { type, description } = brigade.at(-1);
        const role = type.slice('brigade:'.length);
        const task = description.replace(/\s+/g, ' ').trim();

        lines.push([
            plain(`${role} · ${task}${more(brigade.length - 1)}`)
        ]);
    }

    return lines.map((line) => truncate(line, width));
}
