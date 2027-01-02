import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    PALETTE,
    bandLines,
    folderName,
    nextStep,
    pickFeature,
    spinnerWord,
    stage,
    title,
    welcomeLines,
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

// The current stage is the only bold segment besides the name.
const currents = (lines) => lines.flat()
    .filter((part) => part.bold && part.text !== 'Brigade')
    .map((part) => part.text);

const segment = (lines, text) => lines.flat().find((part) => part.text === text);

const HEAD = '┃ Brigade  feat/export-csv     ';
const LINE = `${HEAD}✓ Spec   ✓ Plan   ● Build  ████░░░░░░ 3/7   ○ Review`;
const TASK = '┃ commis   Add the CSV serializer';

const build = (ticked, total) => ({
    current: 'Build',
    ticked,
    total
});

test('PALETTE names the theme colors', () => {
    assert.deepEqual(PALETTE, {
        brigade: 'warning',
        done: 'success',
        roles: {
            commis: 'planMode',
            'chef-de-partie': 'merged',
            aboyeur: 'bashBorder'
        }
    });
});

test('bandLines draws the example of the spec', () => {
    assert.deepEqual(joined(bandLines(input({
        stage: build(2, 3),
        agents: [
            SERIALIZER
        ]
    }), 100)), [
        `${HEAD}✓ Spec   ✓ Plan   ● Build  ██████░░░░ 2/3   ○ Review`,
        TASK
    ]);
});

test('bandLines draws line 1 for each stage, marking only the current one', () => {
    const cases = [
        [
            'Spec',
            '● Spec',
            '● Spec   ○ Plan   ○ Build   ○ Review'
        ],
        [
            'Plan',
            '● Plan',
            '✓ Spec   ● Plan   ○ Build   ○ Review'
        ],
        [
            'Build',
            '● Build  ████░░░░░░ 3/7',
            '✓ Spec   ✓ Plan   ● Build  ████░░░░░░ 3/7   ○ Review'
        ],
        [
            'Review',
            '● Review',
            '✓ Spec   ✓ Plan   ✓ Build   ● Review'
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
        }), 100);

        assert.deepEqual(joined(lines), [
            `${HEAD}${stages}`
        ]);

        assert.deepEqual(currents(lines), [
            marked
        ]);
    }
});

test('bandLines styles the name and the done, current and coming stages', () => {
    const lines = bandLines(input({
        stage: {
            current: 'Plan',
            ticked: 0,
            total: 7
        }
    }), 100);

    assert.deepEqual(segment(lines, '┃ '), {
        text: '┃ ',
        color: 'warning'
    });

    assert.deepEqual(segment(lines, 'Brigade'), {
        text: 'Brigade',
        color: 'warning',
        bold: true
    });

    assert.deepEqual(segment(lines, '✓ Spec'), {
        text: '✓ Spec',
        color: 'success'
    });

    assert.deepEqual(segment(lines, '● Plan'), {
        text: '● Plan',
        color: 'warning',
        bold: true
    });

    assert.deepEqual(segment(lines, '○ Build'), {
        text: '○ Build',
        dim: true
    });
});

test('bandLines fills the bar cells rounded down', () => {
    assert.deepEqual(currents(bandLines(input({
        stage: build(0, 3)
    }), 100)), [
        '● Build  ░░░░░░░░░░ 0/3'
    ]);
});

test('bandLines counts the other features after the branch', () => {
    assert.deepEqual(joined(bandLines(input({
        others: 2
    }), 100)), [
        '┃ Brigade  feat/export-csv +2     ✓ Spec   ✓ Plan   ● Build  ████░░░░░░ 3/7   ○ Review'
    ]);
});

test('bandLines shows the role of a brigade subagent in its color, then its task', () => {
    const cases = [
        [
            'commis',
            'planMode',
            '┃ commis   Taste'
        ],
        [
            'chef-de-partie',
            'merged',
            '┃ chef-de-partie  Taste'
        ],
        [
            'aboyeur',
            'bashBorder',
            '┃ aboyeur  Taste'
        ]
    ];

    for (const [
        role,
        color,
        expected
    ] of cases) {
        const lines = bandLines(input({
            agents: [
                {
                    type: `brigade:${role}`,
                    description: 'Taste'
                }
            ]
        }), 100);

        assert.equal(joined(lines)[1], expected);
        assert.deepEqual(segment(lines, role), {
            text: role,
            color
        });
    }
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

    assert.equal(joined(bandLines(data, 100))[1], '┃ plongeur  Run the tests +1');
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
    }), 100)), [
        LINE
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
    }), 100))[1], TASK);
});

test('bandLines drops the bar, then shortens the branch, as the width shrinks', () => {
    const cases = [
        [
            83,
            LINE
        ],
        [
            82,
            `${HEAD}✓ Spec   ✓ Plan   ● Build 3/7   ○ Review`
        ],
        [
            71,
            `${HEAD}✓ Spec   ✓ Plan   ● Build 3/7   ○ Review`
        ],
        [
            60,
            '┃ Brigade  fea…     ✓ Spec   ✓ Plan   ● Build 3/7   ○ Review'
        ],
        [
            57,
            '┃ Brigade  …     ✓ Spec   ✓ Plan   ● Build 3/7   ○ Review'
        ]
    ];

    for (const [
        width,
        expected
    ] of cases) {
        assert.deepEqual(joined(bandLines(input(), width)), [
            expected
        ]);
    }
});

test('bandLines keeps the other features count when it shortens the branch', () => {
    assert.deepEqual(joined(bandLines(input({
        others: 2
    }), 63)), [
        '┃ Brigade  fea… +2     ✓ Spec   ✓ Plan   ● Build 3/7   ○ Review'
    ]);
});

test('bandLines truncates every line to the width', () => {
    const cases = [
        [
            30,
            [
                '┃ Brigade  …     ✓ Spec   ✓ P…',
                '┃ commis   Add the CSV serial…'
            ]
        ],
        [
            10,
            [
                '┃ Brigade…',
                '┃ commis …'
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
    }), 33))[1], TASK);
});

test('bandLines counts code points, not UTF-16 units', () => {
    const data = input({
        branch: '🍳🍳🍳🍳',
        agents: [
            {
                type: 'brigade:commis',
                description: '🍳🍳🍳🍳'
            }
        ]
    });

    assert.equal(joined(bandLines(data, 15))[1], '┃ commis   🍳🍳🍳🍳');
    assert.equal(joined(bandLines(data, 13))[1], '┃ commis   🍳…');
    assert.equal(
        joined(bandLines(data, 58))[0],
        '┃ Brigade  🍳…     ✓ Spec   ✓ Plan   ● Build 3/7   ○ Review'
    );
});

test('bandLines keeps the style on the visible part of the current stage', () => {
    const lines = bandLines(input(), 41);

    assert.deepEqual(joined(lines), [
        '┃ Brigade  …     ✓ Spec   ✓ Plan   ● Bui…'
    ]);

    assert.deepEqual(currents(lines), [
        '● Bui'
    ]);
});

test('bandLines leaves no empty segment when the cut falls just before the current stage', () => {
    const lines = bandLines(input(), 36);

    assert.deepEqual(joined(lines), [
        '┃ Brigade  …     ✓ Spec   ✓ Plan   …'
    ]);

    assert.equal(lines[0].every((part) => part.text !== ''), true);
    assert.deepEqual(currents(lines), []);
});

test('nextStep is the first unticked step at column zero', () => {
    const text = plan('- [x] 1. a', '  - [ ] detail', '- [ ] 2. Wire the export', '- [ ] 3. c');

    assert.equal(nextStep(text), '2. Wire the export');
    assert.equal(nextStep(text.replaceAll('\n', '\r\n')), '2. Wire the export');
});

test('nextStep is null with no plan or nothing left', () => {
    assert.equal(nextStep(null), null);
    assert.equal(nextStep(plan('- [x] 1. a', '  - [ ] detail')), null);
});

test('title is the first level one heading', () => {
    assert.equal(title('## Draft\n\n# Export CSV\n# Other\n'), 'Export CSV');
    assert.equal(title('# Export CSV\r\n\r\nText'), 'Export CSV');
    assert.equal(title('## Goal\n#tag\n'), null);
});

test('spinnerWord follows the latest brigade subagent', () => {
    const of = (...types) => spinnerWord(types.map((type) => ({
        type
    })));

    assert.equal(of('brigade:commis'), 'Cooking');
    assert.equal(of('brigade:chef-de-partie'), 'Tasting');
    assert.equal(of('brigade:aboyeur'), 'Calling the pass');
    assert.equal(of('brigade:commis', 'brigade:aboyeur', 'Explore'), 'Calling the pass');
    assert.equal(of(), 'Running the kitchen');
    assert.equal(of('Explore'), 'Running the kitchen');
});

const card = (extra = {}) => ({
    branch: 'feat/export-csv',
    others: 0,
    stage: {
        current: 'Build',
        ticked: 2,
        total: 3
    },
    title: 'Export CSV',
    next: '3. Wire the export',
    ...extra
});

test('welcomeLines gives the lines of the card', () => {
    const lines = welcomeLines(card());

    assert.deepEqual(joined(lines), [
        'Brigade',
        'Branch   feat/export-csv',
        'Feature  Export CSV',
        'Stage    Build 2/3',
        'Next     3. Wire the export'
    ]);

    assert.deepEqual(lines[0], [
        {
            text: 'Brigade',
            color: PALETTE.brigade,
            bold: true
        }
    ]);
});

test('welcomeLines counts the other features, and shows progress only in Build', () => {
    assert.deepEqual(joined(welcomeLines(card({
        others: 2,
        stage: {
            current: 'Review',
            ticked: 3,
            total: 3
        },
        title: null,
        next: null
    }))), [
        'Brigade',
        'Branch   feat/export-csv +2',
        'Stage    Review'
    ]);
});

test('welcomeLines without a feature is one line, and nothing without a branch', () => {
    const lines = welcomeLines({
        branch: 'develop',
        stage: null
    });

    assert.deepEqual(joined(lines), [
        'Brigade  develop'
    ]);

    assert.equal(lines[0][0].color, PALETTE.brigade);
    assert.equal(lines[0][0].bold, true);
    assert.deepEqual(welcomeLines({
        branch: '',
        stage: null
    }), []);
});
