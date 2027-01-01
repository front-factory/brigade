import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    bandLines,
    folderName,
    pickFeature,
    stage,
    worktrees
} from '../hooks/band-logic.mjs';

const SPEC = '# Spec\n';

const plan = (...lines) => [
    '# Plan',
    '',
    ...lines,
    ''
].join('\n');

test('no spec gives no stage', () => {
    assert.equal(stage({
        spec: null,
        plan: plan('- [ ] 1. a'),
        commis: true
    }), null);
});

test('no plan gives Spec, with or without a commis', () => {
    for (const commis of [
        false,
        true
    ]) {
        assert.deepEqual(stage({
            spec: SPEC,
            plan: null,
            commis
        }), {
            current: 'Spec',
            ticked: 0,
            total: 0
        });
    }
});

test('nothing ticked gives Plan, and Build once a commis runs', () => {
    const texts = {
        spec: SPEC,
        plan: plan('- [ ] 1. a', '- [ ] 2. b')
    };

    assert.deepEqual(stage({
        ...texts,
        commis: false
    }), {
        current: 'Plan',
        ticked: 0,
        total: 2
    });

    assert.deepEqual(stage({
        ...texts,
        commis: true
    }), {
        current: 'Build',
        ticked: 0,
        total: 2
    });
});

test('one ticked step gives Build', () => {
    assert.deepEqual(stage({
        spec: SPEC,
        plan: plan('- [x] 1. a', '- [ ] 2. b'),
        commis: false
    }), {
        current: 'Build',
        ticked: 1,
        total: 2
    });
});

test('all ticked gives Review, with or without a commis', () => {
    for (const commis of [
        false,
        true
    ]) {
        assert.deepEqual(stage({
            spec: SPEC,
            plan: plan('- [x] 1. a', '- [x] 2. b'),
            commis
        }), {
            current: 'Review',
            ticked: 2,
            total: 2
        });
    }
});

test('a plan with no step gives Plan', () => {
    assert.deepEqual(stage({
        spec: SPEC,
        plan: plan('Nothing yet'),
        commis: true
    }), {
        current: 'Plan',
        ticked: 0,
        total: 0
    });
});

test('indented steps are not counted', () => {
    assert.deepEqual(stage({
        spec: SPEC,
        plan: plan('- [ ] 1. a', '  - [x] detail'),
        commis: false
    }), {
        current: 'Plan',
        ticked: 0,
        total: 1
    });
});

test('CRLF texts work', () => {
    assert.deepEqual(stage({
        spec: '# Spec\r\n',
        plan: '# Plan\r\n\r\n- [x] 1. a\r\n- [ ] 2. b\r\n',
        commis: false
    }), {
        current: 'Build',
        ticked: 1,
        total: 2
    });
});

test('worktrees reads the path and branch of each block', () => {
    const porcelain = [
        'worktree /repo',
        'HEAD 1111111',
        'branch refs/heads/develop',
        '',
        'worktree /my repos/repo export',
        'HEAD 2222222',
        'branch refs/heads/feat/export-csv',
        ''
    ].join('\n');

    assert.deepEqual(worktrees(porcelain), [
        {
            path: '/repo',
            branch: 'develop'
        },
        {
            path: '/my repos/repo export',
            branch: 'feat/export-csv'
        }
    ]);
});

test('worktrees skips detached and bare blocks', () => {
    const porcelain = [
        'worktree /bare',
        'bare',
        '',
        'worktree /detached',
        'HEAD 1111111',
        'detached',
        '',
        'worktree /repo',
        'HEAD 2222222',
        'branch refs/heads/develop',
        ''
    ].join('\n');

    assert.deepEqual(worktrees(porcelain), [
        {
            path: '/repo',
            branch: 'develop'
        }
    ]);
});

test('worktrees reads CRLF output', () => {
    const porcelain = [
        'worktree C:/detached',
        'HEAD 1111111',
        'detached',
        '',
        'worktree C:/repo',
        'HEAD 2222222',
        'branch refs/heads/develop',
        '',
        ''
    ].join('\r\n');

    assert.deepEqual(worktrees(porcelain), [
        {
            path: 'C:/repo',
            branch: 'develop'
        }
    ]);
});

test('folderName replaces every slash', () => {
    assert.equal(folderName('feat/a/b'), 'feat-a-b');
});

const feature = (branch, changed) => ({
    branch,
    path: `/${branch}`,
    changed
});

test('pickFeature gives null with no feature', () => {
    assert.equal(pickFeature([], 'develop'), null);
});

test('pickFeature prefers the session branch over a later change', () => {
    const own = feature('feat/a', 1);

    assert.deepEqual(pickFeature([
        feature('feat/b', 2),
        own
    ], 'feat/a'), {
        feature: own,
        others: 1
    });
});

test('pickFeature otherwise takes the latest change, leaving the input alone', () => {
    const features = [
        feature('feat/a', 1),
        feature('feat/b', 3),
        feature('feat/c', 2)
    ];
    const before = structuredClone(features);

    assert.deepEqual(pickFeature(features, 'develop'), {
        feature: before[1],
        others: 2
    });

    assert.deepEqual(features, before);
});

const SERIALIZER = {
    type: 'brigade:commis',
    description: 'Add the CSV serializer'
};

const input = (overrides) => ({
    branch: 'feat/export-csv',
    others: 0,
    stage: {
        current: 'Build',
        ticked: 3,
        total: 7
    },
    agents: [],
    ...overrides
});

const joined = (lines) => lines.map((line) => line.map((part) => part.text).join(''));

const currents = (lines) => lines.flat().filter((part) => part.current).map((part) => part.text);

test('bandLines draws line 1 for each stage, marking only the current one', () => {
    const cases = [
        [
            'Spec',
            'Spec',
            'Spec  Plan  Build  Review'
        ],
        [
            'Plan',
            'Plan',
            'Spec ✓  Plan  Build  Review'
        ],
        [
            'Build',
            'Build 3/7',
            'Spec ✓  Plan ✓  Build 3/7  Review'
        ],
        [
            'Review',
            'Review',
            'Spec ✓  Plan ✓  Build ✓  Review'
        ]
    ];

    for (const [
        current,
        marked,
        stages
    ] of cases) {
        const lines = bandLines(input({
            stage: {
                current,
                ticked: 3,
                total: 7
            }
        }), 80);

        assert.deepEqual(joined(lines), [
            `Brigade  feat/export-csv   ${stages}`
        ]);

        assert.deepEqual(currents(lines), [
            marked
        ]);
    }
});

test('bandLines counts the other features after the branch', () => {
    assert.deepEqual(joined(bandLines(input({
        others: 2
    }), 80)), [
        'Brigade  feat/export-csv +2   Spec ✓  Plan ✓  Build 3/7  Review'
    ]);
});

test('bandLines shows the role and task of a brigade subagent on line 2', () => {
    assert.deepEqual(joined(bandLines(input({
        agents: [
            SERIALIZER
        ]
    }), 80)), [
        'Brigade  feat/export-csv   Spec ✓  Plan ✓  Build 3/7  Review',
        'commis · Add the CSV serializer'
    ]);
});

test('bandLines takes the latest brigade subagent and counts the other brigade ones', () => {
    const data = input({
        agents: [
            {
                type: 'brigade:commis',
                description: 'First task'
            },
            {
                type: 'brigade:plongeur',
                description: 'Run the tests'
            },
            {
                type: 'Explore',
                description: 'Look around'
            }
        ]
    });
    const before = structuredClone(data);

    assert.equal(joined(bandLines(data, 80))[1], 'plongeur · Run the tests +1');
    assert.deepEqual(data, before);
});

test('bandLines keeps one line with no brigade subagent', () => {
    assert.deepEqual(joined(bandLines(input({
        agents: [
            {
                type: 'Explore',
                description: 'Look around'
            }
        ]
    }), 80)), [
        'Brigade  feat/export-csv   Spec ✓  Plan ✓  Build 3/7  Review'
    ]);
});

test('bandLines gives one line for a description with line breaks', () => {
    assert.equal(joined(bandLines(input({
        agents: [
            {
                type: 'brigade:commis',
                description: 'Add the\r\nCSV\nserializer\n'
            }
        ]
    }), 80))[1], 'commis · Add the CSV serializer');
});

test('bandLines truncates every line to the width', () => {
    const cases = [
        [
            30,
            [
                'Brigade  feat/export-csv   Sp…',
                'commis · Add the CSV serializ…'
            ]
        ],
        [
            10,
            [
                'Brigade  …',
                'commis · …'
            ]
        ],
        [
            1,
            [
                '…',
                '…'
            ]
        ],
        [
            0,
            []
        ]
    ];

    for (const [
        width,
        expected
    ] of cases) {
        assert.deepEqual(joined(bandLines(input({
            agents: [
                SERIALIZER
            ]
        }), width)), expected);
    }
});

test('bandLines keeps a line that fits the width exactly', () => {
    assert.equal(joined(bandLines(input({
        agents: [
            SERIALIZER
        ]
    }), 31))[1], 'commis · Add the CSV serializer');
});

test('bandLines counts code points, not UTF-16 units', () => {
    const data = input({
        agents: [
            {
                type: 'brigade:commis',
                description: '🍳🍳🍳🍳'
            }
        ]
    });

    assert.equal(joined(bandLines(data, 13))[1], 'commis · 🍳🍳🍳🍳');
    assert.equal(joined(bandLines(data, 11))[1], 'commis · 🍳…');
});

test('bandLines keeps the mark on the visible part of the current stage', () => {
    const lines = bandLines(input(), 49);

    assert.deepEqual(joined(lines), [
        'Brigade  feat/export-csv   Spec ✓  Plan ✓  Build…'
    ]);

    assert.deepEqual(currents(lines), [
        'Build'
    ]);
});

test('bandLines marks nothing when the cut falls just before the current stage', () => {
    const lines = bandLines(input(), 44);

    assert.deepEqual(joined(lines), [
        'Brigade  feat/export-csv   Spec ✓  Plan ✓  …'
    ]);

    assert.deepEqual(currents(lines), []);
});
