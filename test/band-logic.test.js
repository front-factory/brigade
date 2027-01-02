import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
    BOARD,
    PALETTE,
    bandLines,
    compactLine,
    elapsed,
    fileText,
    folderName,
    nextStep,
    paneLines,
    pickFeature,
    planSteps,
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

test('BOARD gives the exact colors of the board', () => {
    assert.deepEqual(BOARD, {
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

// What the engine refuses in a drawing: ESC, BEL and U+009B; the tab is a space.
const DIRTY = 'Wire\t\u001b the\u0007 \u009bexport\u001b';

test('the texts of the drawing carry no control character', () => {
    assert.equal(title(`# ${DIRTY}`), 'Wire the export');
    assert.equal(nextStep(plan(`- [ ] 2. ${DIRTY}`)), '2. Wire the export');
    assert.deepEqual(planSteps(plan(`- [ ] \u001b2. ${DIRTY}`)), [
        {
            done: false,
            title: 'Wire the export'
        }
    ]);

    assert.equal(joined(bandLines(input({
        agents: [
            {
                type: 'brigade:commis',
                description: DIRTY
            }
        ]
    }), 100))[1], '┃ commis   Wire the export');
});

test('a title or a next step of control characters alone is none', () => {
    assert.equal(title('# \u001b\u0007'), null);
    assert.equal(nextStep(plan('- [ ] \u009b')), null);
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

test('planSteps reads the checkboxes at column zero, without their number', () => {
    const text = plan('- [x] 1. Sum the totals', '  - [ ] detail', '- [ ] 12. Average', '- [ ] Document');

    const expected = [
        {
            done: true,
            title: 'Sum the totals'
        },
        {
            done: false,
            title: 'Average'
        },
        {
            done: false,
            title: 'Document'
        }
    ];

    assert.deepEqual(planSteps(text), expected);
    assert.deepEqual(planSteps(text.replaceAll('\n', '\r\n')), expected);
    assert.deepEqual(planSteps(null), []);
});

test('elapsed gives seconds, then minutes, then hours', () => {
    assert.equal(elapsed(-5), '0s');
    assert.equal(elapsed(42999), '42s');
    assert.equal(elapsed(125000), '2m 05s');
    assert.equal(elapsed(3720000), '1h 02m');
});

const NOW = 1000000;

const run = (role, ago) => ({
    type: `brigade:${role}`,
    description: 'x',
    startTime: NOW - ago
});

const ORDERS = [
    '- [x] 1. Sum the order totals',
    '- [ ] 2. Compute the average order',
    '- [ ] 3. Document both functions'
];

const pane = (extra = {}) => ({
    branch: 'feat/order-total',
    others: 0,
    stage: {
        current: 'Build',
        ticked: 1,
        total: 3
    },
    plan: plan(...ORDERS),
    agents: [
        run('commis', 42000)
    ],
    now: NOW,
    ...extra
});

const at = (current, ticked, total, extra) => pane({
    stage: {
        current,
        ticked,
        total
    },
    ...extra
});

const drawn = (state, width = 48, rows = 30) => joined(paneLines(state, width, rows));

// The header of the spec has one space more than its other rows are wide.
const PANE = [
    'Brigade                         feat/order-total',
    '────────────────────────────────────────────────',
    '',
    '✓ Spec      ✓ Plan      ● Build      ○ Review',
    '',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  1 of 3',
    '',
    '',
    'Steps',
    '',
    '✓  Sum the order totals',
    '●  Compute the average order                 now',
    '○  Document both functions',
    '',
    '',
    'In the kitchen',
    '',
    'commis          Cooking                      42s',
    'chef-de-partie  Waiting',
    'aboyeur         Waiting'
];

test('paneLines gives the pane of the spec', () => {
    assert.deepEqual(drawn(pane()), PANE);
    assert.deepEqual(paneLines(pane(), 48, 30)[2], []);
});

const WIDE = [
    'Brigade                                                    feat/order-total',
    '───────────────────────────────────────────────────────────────────────────',
    '',
    '✓ Spec               ✓ Plan               ● Build               ○ Review',
    '',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  1 of 3',
    '',
    '',
    'Steps',
    '',
    '✓  Sum the order totals',
    '●  Compute the average order                                            now',
    '○  Document both functions',
    '',
    '',
    'In the kitchen',
    '',
    'commis          Cooking                                                 42s',
    'chef-de-partie  Waiting',
    'aboyeur         Waiting'
];

test('paneLines fills the width it is given, up to 80 columns', () => {
    assert.deepEqual(drawn(pane(), 75), WIDE);
    assert.equal(drawn(pane(), 80)[1], '─'.repeat(80));
    assert.deepEqual(drawn(pane(), 190), drawn(pane(), 80));
});

test('paneLines colors from the palette of the board', () => {
    const lines = paneLines(pane(), 48, 30);

    for (const text of [
        'Brigade',
        '● Build'
    ]) {
        assert.equal(segment(lines, text).color, BOARD.brigade, text);
        assert.equal(segment(lines, text).bold, true, text);
    }

    assert.equal(segment(lines, '✓ Spec').color, BOARD.done);
    assert.equal(segment(lines, '○ Review').color, BOARD.secondary);
    assert.equal(segment(lines, '━'.repeat(13)).color, BOARD.brigade);
    assert.equal(segment(lines, '━'.repeat(27)).color, BOARD.line);
    assert.equal(segment(lines, '─'.repeat(48)).color, BOARD.line);

    for (const text of [
        'feat/order-total',
        'Steps',
        'In the kitchen',
        '42s'
    ]) {
        assert.equal(segment(lines, text).color, BOARD.secondary, text);
    }

    assert.equal(segment(lines, '  1 of 3').color, BOARD.text);
    assert.equal(segment(lines, 'Document both functions').color, BOARD.text);
    assert.equal(segment(lines, '          Cooking').color, BOARD.text);
    assert.equal(lines.flat().some((part) => part.dim), false);
    assert.equal(segment(lines, '✓').color, BOARD.done);
    assert.equal(segment(lines, 'Sum the order totals').color, BOARD.secondary);
    assert.equal(segment(lines, '●').color, BOARD.brigade);
    assert.equal(segment(lines, '●').bold, undefined);
    assert.equal(segment(lines, 'Compute the average order').color, BOARD.text);
    assert.equal(segment(lines, 'Compute the average order').bold, true);
    assert.equal(segment(lines, 'now').color, BOARD.brigade);
    assert.equal(segment(lines, 'now').bold, undefined);
    assert.equal(segment(lines, '○').color, BOARD.secondary);
    assert.equal(segment(lines, 'commis').color, BOARD.roles.commis);
    assert.equal(lines[18].every((part) => part.color === BOARD.secondary), true);
    assert.equal(lines[19].every((part) => part.color === BOARD.secondary), true);
});

test('paneLines gives each role its verb, and the latest run of a role wins', () => {
    const lines = paneLines(pane({
        agents: [
            run('commis', 3720000),
            run('chef-de-partie', 125000),
            run('aboyeur', 5000),
            run('commis', 7000),
            {
                type: 'Explore',
                description: 'x',
                startTime: NOW
            }
        ]
    }), 48, 30);

    assert.deepEqual(joined(lines).slice(-3), [
        'commis          Cooking                       7s',
        'chef-de-partie  Tasting                   2m 05s',
        'aboyeur         Calling the pass              5s'
    ]);

    assert.equal(segment(lines, 'chef-de-partie').color, BOARD.roles['chef-de-partie']);
    assert.equal(segment(lines, 'aboyeur').color, BOARD.roles.aboyeur);
});

test('paneLines counts the other features', () => {
    assert.equal(drawn(pane({
        others: 2
    }))[0], 'Brigade                      feat/order-total +2');
});

test('paneLines has no current step outside Build', () => {
    const open = plan('- [ ] 1. a', '- [ ] 2. b');
    const closed = plan('- [x] 1. a', '- [x] 2. b');

    assert.deepEqual(drawn(at('Plan', 0, 2, {
        plan: open
    })).slice(10, 12), [
        '○  a',
        '○  b'
    ]);

    assert.deepEqual(drawn(at('Review', 2, 2, {
        plan: closed
    })).slice(10, 12), [
        '✓  a',
        '✓  b'
    ]);
});

test('paneLines without a step has no bar and no Steps section', () => {
    for (const state of [
        at('Spec', 0, 0, {
            plan: null
        }),
        at('Plan', 0, 0, {
            plan: plan('Nothing yet')
        })
    ]) {
        assert.deepEqual(drawn(state).slice(4), [
            '',
            '',
            'In the kitchen',
            '',
            ...PANE.slice(-3)
        ]);
    }
});

// Twelve steps, the one at `current` (from 1) being the first unticked.
const twelve = (current, rows) => {
    const steps = Array.from({
        length: 12
    }, (_, i) => `- [${i < current - 1 ? 'x' : ' '}] ${i + 1}. Step ${i + 1}`);

    const lines = drawn(at('Build', current - 1, 12, {
        plan: plan(...steps)
    }), 48, rows);

    return lines.slice(lines.indexOf('Steps') + 2, lines.indexOf('In the kitchen') - 2)
        .map((line) => line.replace(/ +now$/, ' now'));
};

test('paneLines windows the steps around the current one', () => {
    assert.deepEqual(twelve(8, 28), [
        '↑ 5 more',
        '✓  Step 6',
        '✓  Step 7',
        '●  Step 8 now',
        '○  Step 9',
        '○  Step 10',
        '↓ 2 more'
    ]);

    assert.deepEqual(twelve(1, 28), [
        '●  Step 1 now',
        '○  Step 2',
        '○  Step 3',
        '○  Step 4',
        '○  Step 5',
        '↓ 7 more'
    ]);

    assert.deepEqual(twelve(12, 28), [
        '↑ 7 more',
        '✓  Step 8',
        '✓  Step 9',
        '✓  Step 10',
        '✓  Step 11',
        '●  Step 12 now'
    ]);

    assert.deepEqual(twelve(8, 5), [
        '↑ 7 more',
        '●  Step 8 now',
        '↓ 4 more'
    ]);

    assert.equal(twelve(8, 33).length, 12);
    // Nine steps reach the last one: one count line only.
    assert.equal(twelve(8, 32).length, 10);
});

test('paneLines greys the counts of hidden steps', () => {
    const steps = Array.from({
        length: 12
    }, (_, i) => `- [${i < 7 ? 'x' : ' '}] ${i + 1}. Step ${i + 1}`);

    const lines = paneLines(at('Build', 7, 12, {
        plan: plan(...steps)
    }), 48, 28);

    assert.deepEqual(lines.flat().filter((part) => part.text.endsWith(' more')), [
        {
            text: '↑ 5 more',
            color: BOARD.secondary
        },
        {
            text: '↓ 2 more',
            color: BOARD.secondary
        }
    ]);
});

test('paneLines shrinks the stage gaps, then cuts the lines', () => {
    assert.equal(drawn(pane(), 40)[3], '✓ Spec  ✓ Plan  ● Build  ○ Review');

    for (const width of [
        40,
        30,
        10,
        1,
        0
    ]) {
        for (const line of drawn(pane(), width)) {
            assert.ok([
                ...line
            ].length <= width, `${width}: ${line}`);
        }
    }

    assert.equal(drawn(pane(), 30)[11], '●  Compute the average or… now');
    assert.equal(drawn(pane(), 30)[10], '✓  Sum the order totals');
    assert.equal(drawn(pane(), 10)[11], '●  Co… now');
    assert.equal(drawn(pane(), 10)[10], '✓  Sum th…');
});

test('paneLines leaves no text to the theme, the ellipsis of a cut line included', () => {
    const colors = Object.values({
        ...BOARD,
        ...BOARD.roles
    });

    for (const width of [
        48,
        20,
        6,
        1
    ]) {
        for (const part of paneLines(pane(), width, 30).flat()) {
            assert.ok(colors.includes(part.color), `${width}: ${part.text}`);
        }
    }

    assert.equal(paneLines(pane(), 20, 30)[0].at(-1).text, '…');
});

test('compactLine gives the stage and the latest brigade role', () => {
    const line = compactLine({
        stage: build(1, 3),
        agents: [
            {
                type: 'brigade:aboyeur'
            },
            SERIALIZER,
            {
                type: 'Explore'
            }
        ]
    });

    assert.deepEqual(line, [
        {
            text: 'Brigade',
            color: 'warning',
            bold: true
        },
        {
            text: '  Build 1/3'
        },
        {
            text: '  '
        },
        {
            text: 'commis',
            color: 'planMode'
        }
    ]);
});

test('compactLine gives the stage alone without a brigade agent', () => {
    const line = compactLine({
        stage: {
            current: 'Plan',
            ticked: 0,
            total: 3
        },
        agents: [
            {
                type: 'Explore'
            }
        ]
    });

    assert.equal(joined([
        line
    ])[0], 'Brigade  Plan');
});

test('fileText keeps tabs and newlines as the only control characters', () => {
    assert.equal(fileText('a\r\nb\tc\rd\u0000\u001b[1m\u007f\u0085e\n'), 'a\nb\tcd[1me\n');
});

test('fileText cuts after 90000 characters, never inside a surrogate pair', () => {
    assert.equal(fileText('a'.repeat(90001)), 'a'.repeat(90000));
    assert.equal(fileText(`${'a'.repeat(89998)}😀b`), `${'a'.repeat(89998)}😀`);
    assert.equal(fileText(`${'a'.repeat(89999)}😀`), 'a'.repeat(89999));
});
