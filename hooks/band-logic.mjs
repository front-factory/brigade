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
