import { test, expect, mock } from 'claude-code/testing'

import { register } from '../hooks/band.mjs'

const BAND = {
    plugin: 'brigade',
    surface: 'terminal',
    component: 'AbovePrompt',
    props: {
        hasSurvey: false,
        bodyColumns: 100
    }
} as const

const PORCELAIN = [
    'worktree /repo\nHEAD 1111\nbranch refs/heads/develop',
    'worktree /repo-csv\nHEAD 2222\nbranch refs/heads/feat/export-csv',
    'worktree /repo-pdf\nHEAD 3333\nbranch refs/heads/feat/export-pdf'
].join('\n\n') + '\n'

const plan = (ticked: number) => Array.from({
    length: 7
}, (_, i) => `- [${i < ticked ? 'x' : ' '}] ${i + 1}. Step`).join('\n')

const HEAD = '┃ Brigade  feat/export-csv     '

// Filled cells of the bar for 0 to 7 ticked steps.
const CELLS = [0, 1, 2, 4, 5, 7, 8, 10]

const line = (ticked: number) => {
    const bar = '█'.repeat(CELLS[ticked]) + '░'.repeat(10 - CELLS[ticked])

    return `${HEAD}✓ Spec   ✓ Plan   ● Build  ${bar} ${ticked}/7   ○ Review`
}

// The world beneath the plugin: a test changes `world` to change what is on disk.
function engine(on) {
    const world = {
        files: {
            '/repo-csv/.claude/context/features/feat-export-csv/spec.md': '# Spec',
            '/repo-csv/.claude/context/features/feat-export-csv/plan.md': plan(3)
        } as Record<string, string>,
        broken: null as string | null,
        brokenPath: null as string | null,
        exitCode: 0,
        porcelain: PORCELAIN,
        delay: 0,
        runs: 0,
        reads: 0,
        // What `$.agent.list()` answers, and the id the next spawn gets.
        agents: [] as Record<string, unknown>[],
        spawned: 'a1' as string | null,
        spawnDelay: 0,
        // What the plugin asked of the engine, and what `$.ui.panes()` answers.
        registered: [] as Record<string, unknown>[],
        opened: [] as Record<string, unknown>[],
        closed: [] as Record<string, unknown>[],
        panes: [] as Record<string, unknown>[]
    }
    const clock = mock.clock(on)
    const find = (path: string) => Object.keys(world.files).find((key) => path.replaceAll('\\', '/').endsWith(key))

    const check = (event: string, path: string) => {
        if (world.broken === event) {
            throw new Error('broken')
        }

        if (world.brokenPath !== null && path.replaceAll('\\', '/').includes(world.brokenPath)) {
            throw new Error('unreadable')
        }
    }

    on('session.cwd', () => ({
        value: '/repo'
    }))
    on('process.run', async (_, e) => {
        world.runs += 1
        check('process.run', '')

        if (world.delay > 0) {
            await clock.sleep(world.delay)
        }

        return {
            value: {
                exitCode: world.exitCode,
                stdout: e.argv.includes('worktree') ? world.porcelain : 'develop\n',
                stderr: '',
                isStdoutTruncated: false,
                isStderrTruncated: false
            }
        }
    })
    on('fs.exists', (_, e) => {
        check('fs.exists', e.path)

        return {
            value: find(e.path) !== undefined
        }
    })
    on('fs.stat', (_, e) => {
        check('fs.stat', e.path)

        if (find(e.path) === undefined) {
            throw new Error('ENOENT')
        }

        return {
            value: {
                kind: 'file',
                size: 1,
                mtimeMs: 1,
                isLink: false
            }
        }
    })
    on('fs.read', (_, e) => {
        world.reads += 1
        check('fs.read', e.path)

        return {
            value: world.files[find(e.path)!]
        }
    })
    on('agent.list', () => {
        check('agent.list', '')

        return {
            value: world.agents
        }
    })
    on('agent.spawn', async () => {
        if (world.spawnDelay > 0) {
            await clock.sleep(world.spawnDelay)
        }

        return world.spawned === null
            ? {
                deny: 'no'
            }
            : {
                model: 'x',
                agentId: world.spawned
            }
    })
    on('command.register', (_, e) => {
        world.registered.push({ ...e })
        check('command.register', '')

        return {
            value: {
                command: e.name
            }
        }
    })
    on('ui.open', (_, e) => {
        world.opened.push({ ...e })
        check('ui.open', '')

        return {
            value: {
                isPlaced: true
            }
        }
    })
    on('ui.close', (_, e) => {
        world.closed.push({ ...e })

        return {
            value: undefined
        }
    })
    on('ui.panes', () => {
        check('ui.panes', '')

        return {
            value: world.panes
        }
    })
    on('session.start', (_, e) => ({
        cwd: e.cwd
    }))
    on('turn.start', (_, e) => ({
        turnId: e.turnId
    }))
    on('turn.complete', () => ({
        text: ''
    }))
    on('ui.render', ($, e) => {
        const { Text } = $.ui.resolve(e)
        const word = (e.props as { word?: string }).word

        return h(Text, null, word ? `engine ${word}` : 'engine')
    })

    return {
        world,
        clock
    }
}

const start = ($) => $.session.start({
    cwd: '/repo',
    surface: 'terminal',
    isInteractive: true
})

const endTurn = ($) => $.turn.complete({
    reason: 'answer',
    answer: '',
    durationMs: 0,
    isAborted: false,
    turnId: 't1'
})

// The refresh is not awaited by the hooks: let it finish, then read the band.
async function shown($, clock, props = BAND.props) {
    await clock.settle()

    const ui = await $.ui.mount({
        ...BAND,
        props
    })
    const band = await ui.find({
        type: 'Text',
        text: /Brigade|engine/
    })

    await ui.unmount()

    return band?.text
}

const setPlan = (world, ticked: number) => {
    world.files['/repo-csv/.claude/context/features/feat-export-csv/plan.md'] = plan(ticked)
}

test('a feature of a sibling worktree shows while the session is on another branch', async ($, on) => {
    const { clock } = engine(on)

    await start($)

    expect(await shown($, clock)).toBe(line(3))
})

test('the current stage is amber and bold, done ones green, coming ones dim', async ($, on) => {
    const { clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount(BAND)
    const current = await ui.find({
        type: 'Text',
        text: /^● Build/
    })
    const done = await ui.find({
        type: 'Text',
        text: /^✓ Plan/
    })
    const coming = await ui.find({
        type: 'Text',
        text: /^○ Review/
    })

    expect(current?.props.color).toBe('warning')
    expect(current?.props.bold).toBe(true)
    expect(current?.props.inverse).toBeFalsy()
    expect(done?.props.color).toBe('success')
    expect(done?.props.bold).toBeFalsy()
    expect(coming?.props.dimColor).toBe(true)
    await ui.unmount()
})

test('without spec.md the band goes away', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    expect(await shown($, clock)).toBe(line(3))

    world.files = {}
    await endTurn($)

    expect(await shown($, clock)).toBe('engine')
})

test('the band yields to a survey', async ($, on) => {
    const { clock } = engine(on)

    await start($)
    expect(await shown($, clock)).toBe(line(3))
    expect(await shown($, clock, {
        hasSurvey: true,
        bodyColumns: 80
    })).toBe('engine')
})

for (const event of ['process.run', 'fs.read']) {
    test(`a failing ${event} keeps the band and the turn's result`, async ($, on) => {
        const { world, clock } = engine(on)

        await start($)
        expect(await shown($, clock)).toBe(line(3))

        world.broken = event
        expect(await endTurn($)).toEqual({
            text: ''
        })

        expect(await shown($, clock)).toBe(line(3))
    })

    test(`a tick with a failing ${event} keeps the band, and the next one updates it`, async ($, on) => {
        const { world, clock } = engine(on)

        await start($)
        expect(await shown($, clock)).toBe(line(3))

        world.broken = event
        setPlan(world, 5)
        await clock.advance(10000)
        expect(await shown($, clock)).toBe(line(3))

        world.broken = null
        await clock.advance(10000)
        expect(await shown($, clock)).toBe(line(5))
    })

    test(`a first read with a failing ${event} gives no band and no timer`, async ($, on) => {
        const { world, clock } = engine(on)

        world.broken = event
        await start($)
        expect(await shown($, clock)).toBe('engine')

        const before = world.runs
        await clock.advance(60000)
        expect(world.runs).toBe(before)
    })
}

test('a failed refresh does not discard an older one still reading', async ($, on) => {
    const { world, clock } = engine(on)

    world.delay = 3000
    await start($)
    await clock.settle()
    world.delay = 0
    world.exitCode = 128
    await endTurn($)
    await clock.settle()

    world.exitCode = 0
    await clock.advance(3000)
    await clock.advance(3000)

    expect(await shown($, clock)).toBe(line(3))
})

test('a control character in the branch name is not drawn', async ($, on) => {
    const { world, clock } = engine(on)
    const folder = '/repo-csv/.claude/context/features/feat-export-csv\u009b'

    world.porcelain = PORCELAIN.replace('feat/export-csv', 'feat/export-csv\u009b')
    world.files = {
        [`${folder}/spec.md`]: '# Spec',
        [`${folder}/plan.md`]: plan(3)
    }
    await start($)

    expect(await shown($, clock)).toBe(line(3))
})

test('the end of a turn redraws a changed plan', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    expect(await shown($, clock)).toBe(line(3))

    setPlan(world, 4)
    await endTurn($)

    expect(await shown($, clock)).toBe(line(4))
})

test('the timer redraws a changed plan, and there is only one', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await endTurn($)
    await endTurn($)
    expect(await shown($, clock)).toBe(line(3))

    setPlan(world, 5)
    const before = world.runs
    await clock.advance(10000)

    // Two git calls: one refresh, so one timer.
    expect(world.runs - before).toBe(2)
    expect(await shown($, clock)).toBe(line(5))
})

test('with no feature the clock runs nothing', async ($, on) => {
    const { world, clock } = engine(on)

    world.files = {}
    await start($)
    await clock.settle()
    const before = world.runs

    await clock.advance(60000)

    expect(before).toBe(2)
    expect(world.runs).toBe(before)
})

test('the session start and the end of a turn do not wait for git', async ($, on) => {
    const { world, clock } = engine(on)

    world.delay = 5000
    await start($)
    await endTurn($)
    expect(await shown($, clock)).toBe('engine')

    await clock.advance(5000)
    await clock.advance(5000)

    expect(await shown($, clock)).toBe(line(3))
})

test('an older refresh does not overwrite a newer one', async ($, on) => {
    const { world, clock } = engine(on)

    // The first refresh is held in git, the second one is not.
    world.delay = 3000
    await start($)
    await clock.settle()
    world.delay = 0
    setPlan(world, 6)
    await endTurn($)
    expect(await shown($, clock)).toBe(line(6))

    setPlan(world, 1)
    await clock.advance(3000)
    await clock.advance(3000)

    expect(await shown($, clock)).toBe(line(6))
})

test('an unreadable worktree does not hide the feature of another', async ($, on) => {
    const { world, clock } = engine(on)

    world.brokenPath = '/repo-pdf/'
    await start($)

    expect(await shown($, clock)).toBe(line(3))
})

test('the timer stops with the band and comes back with it', async ($, on) => {
    const { world, clock } = engine(on)
    const files = world.files

    await start($)
    expect(await shown($, clock)).toBe(line(3))

    world.files = {}
    await endTurn($)
    expect(await shown($, clock)).toBe('engine')

    const before = world.runs
    await clock.advance(60000)
    expect(world.runs).toBe(before)

    world.files = files
    await endTurn($)
    expect(await shown($, clock)).toBe(line(3))

    setPlan(world, 5)
    await clock.advance(10000)

    expect(await shown($, clock)).toBe(line(5))
})

const agent = (id: string, description: string, startTime: number, extra = {}) => ({
    id,
    type: 'brigade:commis',
    description,
    status: 'running',
    startTime,
    ...extra
})

const spawn = ($, description = 'Add the CSV serializer') => $.agent.spawn({
    subagentType: 'brigade:commis',
    description,
    prompt: 'p'
})

// A run of a subagent's loop: its first one, or one a message woke.
const startRun = ($, agentId: string) => $.turn.start({
    text: 'go on',
    turnId: 't2',
    agentId
})

const endRun = ($, agentId: string) => $.turn.complete({
    reason: 'answer',
    answer: '',
    durationMs: 0,
    isAborted: false,
    turnId: 't2',
    agentId
})

// The second line of the band, once the refresh is done.
async function second($, clock) {
    await clock.settle()

    const ui = await $.ui.mount(BAND)
    const row = await ui.find({
        type: 'Text',
        text: /commis/
    })

    await ui.unmount()

    return row?.text
}

const CSV = '┃ commis   Add the CSV serializer'

test('a running commis gives line 2 and the Build stage', async ($, on) => {
    const { world, clock } = engine(on)

    setPlan(world, 0)
    await start($)
    expect(await second($, clock)).toBeUndefined()

    world.agents = [
        agent('a1', 'Add the CSV serializer', 1)
    ]
    expect(await spawn($)).toEqual({
        model: 'x',
        agentId: 'a1'
    })

    expect(await second($, clock)).toBe(CSV)
    expect(await shown($, clock)).toBe(line(0))
})

test('several subagents show the latest started, and a run that ends leaves at once', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    world.agents = [
        agent('a2', 'Add the PDF serializer', 2),
        agent('a1', 'Add the CSV serializer', 1)
    ]
    await spawn($)

    expect(await second($, clock)).toBe('┃ commis   Add the PDF serializer +1')

    // The list still says it runs when its turn ends.
    await endRun($, 'a2')

    expect(await second($, clock)).toBe(CSV)
})

test('a finished subagent that a message wakes shows again, until that run ends', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    world.agents = [
        agent('a1', 'Add the CSV serializer', 1)
    ]
    await spawn($)
    await endRun($, 'a1')
    expect(await second($, clock)).toBeUndefined()

    await startRun($, 'a1')
    expect(await second($, clock)).toBe(CSV)

    await endRun($, 'a1')
    expect(await second($, clock)).toBeUndefined()
})

test('a subagent not listed yet at its spawn shows when its run starts', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await spawn($)
    expect(await second($, clock)).toBeUndefined()

    world.agents = [
        agent('a1', 'Add the CSV serializer', 1)
    ]
    await startRun($, 'a1')

    expect(await second($, clock)).toBe(CSV)
})

test('a nested background subagent outlives the main turn and leaves once stopped', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    world.agents = [
        agent('a1', 'Add the CSV serializer', 1, {
            parentId: 'a0'
        })
    ]
    await startRun($, 'a1')
    await endTurn($)
    expect(await second($, clock)).toBe(CSV)

    // Stopped with no turn.complete heard: the timer reads the list again.
    world.agents = [
        agent('a1', 'Add the CSV serializer', 1, {
            status: 'killed'
        })
    ]
    await clock.advance(10000)

    expect(await second($, clock)).toBeUndefined()
})

for (const status of ['pending', 'waiting']) {
    test(`a ${status} subagent gives line 2`, async ($, on) => {
        const { world, clock } = engine(on)

        world.agents = [
            agent('a1', 'Add the CSV serializer', 1, {
                status
            })
        ]
        await start($)

        expect(await second($, clock)).toBe(CSV)
    })
}

test('a run that ends before its spawn answers stays off line 2', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    world.agents = [
        agent('a1', 'Add the CSV serializer', 1)
    ]
    world.spawnDelay = 1000
    const spawned = spawn($)

    await clock.settle()
    await endRun($, 'a1')
    await clock.advance(1000)
    await spawned

    expect(await second($, clock)).toBeUndefined()
})

for (const status of ['idle', 'completed', 'failed']) {
    test(`a ${status} subagent gives no line 2`, async ($, on) => {
        const { world, clock } = engine(on)

        world.agents = [
            agent('a1', 'Add the CSV serializer', 1, {
                status
            })
        ]
        await start($)

        expect(await second($, clock)).toBeUndefined()
        expect(await shown($, clock)).toBe(line(3))
    })
}

test('a subagent of another plugin gives no line 2 and no Build', async ($, on) => {
    const { world, clock } = engine(on)

    setPlan(world, 0)
    world.agents = [
        agent('a1', 'Search', 1, {
            type: 'Explore'
        })
    ]
    await start($)

    expect(await second($, clock)).toBeUndefined()
    expect(await shown($, clock)).toBe(`${HEAD}✓ Spec   ● Plan   ○ Build   ○ Review`)
})

test('a denied spawn keeps its refusal and adds nothing', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    world.spawned = null

    expect(await spawn($)).toEqual({
        deny: 'no'
    })
    expect(await second($, clock)).toBeUndefined()
})

test('a failing agent.list keeps the band, the spawn and the run', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    expect(await shown($, clock)).toBe(line(3))
    world.broken = 'agent.list'

    expect(await spawn($)).toEqual({
        model: 'x',
        agentId: 'a1'
    })
    expect(await startRun($, 'a1')).toEqual({
        turnId: 't2'
    })
    expect(await endRun($, 'a1')).toEqual({
        text: ''
    })
    expect(await shown($, clock)).toBe(line(3))
})

test('a spawn and the start of a run do not wait for git', async ($, on) => {
    const { world, clock } = engine(on)

    world.delay = 5000
    await spawn($)
    await startRun($, 'a1')

    expect(await shown($, clock)).toBe('engine')
})

const WELCOME = {
    plugin: 'brigade',
    surface: 'terminal',
    component: 'Welcome',
    props: {
        version: '2.1.0',
        model: 'm',
        plan: 'p',
        cwd: '/repo',
        agent: null,
        isLive: true
    }
} as const

const SPINNER = {
    plugin: 'brigade',
    surface: 'terminal',
    component: 'Spinner',
    props: {
        word: 'Sauteing',
        message: null,
        suffix: '…',
        mode: 'responding'
    }
} as const

const row = (type: string) => ({
    plugin: 'brigade',
    surface: 'terminal',
    component: 'AgentRow',
    props: {
        ...agent('a1', 'Add the CSV serializer', 1, {
            type
        }),
        kind: 'local_agent',
        taskStatus: 'running',
        label: 'Add the CSV serializer',
        cwd: '/repo',
        tokenCount: 0,
        tokenSamples: [],
        hasRow: true,
        rowIds: ['a1'],
        isHidden: false
    }
} as const)

// Every Text of a mounted drawing, in document order.
async function texts($, target) {
    const ui = await $.ui.mount(target)
    const found = await ui.findAll({
        type: 'Text'
    })

    await ui.unmount()

    return found.map((item) => item.text)
}

const CARD = [
    'engine',
    'Brigade',
    'Branch   feat/export-csv',
    'Feature  Export CSV',
    'Stage    Build 3/7',
    'Next     4. Step'
]

// A line and its one span show the same text.
const cardTexts = async ($) => [...new Set(await texts($, WELCOME))]

const titled = (world) => {
    world.files['/repo-csv/.claude/context/features/feat-export-csv/spec.md'] = '# Export CSV'
}

test('the welcome keeps the engine drawing and adds the card of the feature', async ($, on) => {
    const { world, clock } = engine(on)

    titled(world)
    await start($)
    await clock.settle()

    expect(await cardTexts($)).toEqual(CARD)

    const ui = await $.ui.mount(WELCOME)
    const boxes = await ui.findAll({
        type: 'Box'
    })
    const card = boxes.find((item) => item.props.borderStyle !== undefined)
    // The line, then the span that holds the style.
    const heading = (await ui.findAll({
        type: 'Text',
        text: /^Brigade$/
    })).at(-1)

    expect(card?.props.borderStyle).toBe('round')
    expect(card?.props.borderColor).toBe('warning')
    expect(card?.props.paddingX).toBe(1)
    expect(card?.props.alignSelf).toBe('flex-start')
    expect(heading?.props.color).toBe('warning')
    expect(heading?.props.bold).toBe(true)
    await ui.unmount()
})

test('without a feature the welcome adds one line and no border', async ($, on) => {
    const { world, clock } = engine(on)

    world.files = {}
    await start($)
    await clock.settle()

    const ui = await $.ui.mount(WELCOME)
    const boxes = await ui.findAll({
        type: 'Box'
    })

    expect(boxes.filter((item) => item.props.borderStyle !== undefined)).toEqual([])
    expect(await ui.find({
        type: 'Text',
        text: /^Brigade  develop$/
    })).toBeDefined()
    expect(await ui.find({
        type: 'Text',
        text: /^engine$/
    })).toBeDefined()
    await ui.unmount()
})

test('a git failure gives the engine welcome alone', async ($, on) => {
    const { world, clock } = engine(on)

    world.exitCode = 128
    await start($)
    await clock.settle()

    expect(await texts($, WELCOME)).toEqual(['engine'])
})

test('a failing read gives the engine welcome alone', async ($, on) => {
    const { world, clock } = engine(on)

    world.broken = 'fs.read'
    await start($)
    await clock.settle()

    expect(await texts($, WELCOME)).toEqual(['engine'])
})

test('a copy of the header gets no card', async ($, on) => {
    const { clock } = engine(on)

    await start($)
    await clock.settle()

    expect(await texts($, {
        ...WELCOME,
        props: {
            ...WELCOME.props,
            isLive: false
        }
    })).toEqual(['engine'])
})

test('the spinner word follows the role while a feature is shown', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()
    expect(await texts($, SPINNER)).toEqual(['engine Running the kitchen'])

    world.agents = [
        agent('a1', 'Add the CSV serializer', 1)
    ]
    await spawn($)
    await clock.settle()

    expect(await texts($, SPINNER)).toEqual(['engine Cooking'])
})

test('without a feature the spinner keeps its word', async ($, on) => {
    const { world, clock } = engine(on)

    world.files = {}
    await start($)
    await clock.settle()

    expect(await texts($, SPINNER)).toEqual(['engine Sauteing'])
})

for (const [type, color] of [
    ['brigade:commis', 'planMode'],
    ['brigade:chef-de-partie', 'merged'],
    ['brigade:aboyeur', 'bashBorder']
]) {
    test(`the row of ${type} gets a mark beside the engine row`, async ($, on) => {
        engine(on)

        const ui = await $.ui.mount(row(type))
        const mark = await ui.find({
            type: 'Text',
            text: /^┃ $/
        })

        expect(mark?.props.color).toBe(color)
        expect(await ui.find({
            type: 'Text',
            text: /^engine$/
        })).toBeDefined()
        await ui.unmount()
    })
}

for (const type of ['Explore', 'commis']) {
    test(`the row of ${type} is untouched`, async ($, on) => {
        engine(on)

        expect(await texts($, row(type))).toEqual(['engine'])
    })
}

for (const [name, target, drawn] of [
    ['welcome', WELCOME, 'engine'],
    ['spinner', SPINNER, 'engine Sauteing'],
    ['agent row', row('brigade:commis'), 'engine']
] as const) {
    test(`the desktop ${name} stays the engine's`, async ($, on) => {
        const { clock } = engine(on)

        await start($)
        await clock.settle()

        expect(await texts($, {
            ...target,
            surface: 'desktop'
        })).toEqual([drawn])
    })
}

test('mounting and redrawing read nothing and run no git', async ($, on) => {
    const { world, clock } = engine(on)

    titled(world)
    await start($)
    await clock.settle()

    const before = world.runs

    // A read would now change what is drawn.
    world.files = {}

    for (let draw = 0; draw < 2; draw += 1) {
        expect(await cardTexts($)).toEqual(CARD)
        await texts($, SPINNER)
        await texts($, row('brigade:commis'))
    }

    expect(world.runs).toBe(before)
})

const PANE = {
    plugin: 'brigade',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'brigade',
    props: {
        title: 'Brigade',
        isFocused: false,
        bodyColumns: 50,
        placement: 'dock',
        scroll: {
            offset: 0,
            bodyRows: 30
        },
        view: {}
    }
} as const

// The rows of the pane: its outermost Texts.
async function paneRows($) {
    const ui = await $.ui.mount(PANE)
    const found = await ui.findAll({
        type: 'Text'
    })

    await ui.unmount()

    return found.map((item) => item.text)
}

test('the pane shows the feature, and the time of a run grows', async ($, on) => {
    const { world, clock } = engine(on)

    world.agents = [
        agent('a1', 'Add the CSV serializer', clock.now())
    ]
    await start($)
    await clock.settle()

    const rows = await paneRows($)

    expect(rows).toContain('✓ Spec      ✓ Plan      ● Build      ○ Review')
    expect(rows).toContain('●  Step                                      now')
    expect(rows).toContain('commis          Cooking                       0s')
    expect(rows).toContain('aboyeur         Waiting')
    expect(rows).toContain(' ')

    const ui = await $.ui.mount(PANE)
    const box = (await ui.findAll({
        type: 'Box'
    })).find((item) => item.props.paddingX !== undefined)

    expect(box?.props.paddingX).toBe(1)
    expect(box?.props.flexDirection).toBe('column')
    await ui.unmount()

    await clock.advance(20000)

    expect(await paneRows($)).toContain('commis          Cooking                      20s')
})

// The board's own Box: the one that paints.
const painted = async (ui) => (await ui.findAll({
    type: 'Box'
})).filter((item) => item.props.backgroundColor !== undefined)

test('the board paints the whole body of the docked pane', async ($, on) => {
    const { clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount(PANE)
    const boxes = await painted(ui)

    expect(boxes.length).toBe(1)
    expect(boxes[0].props.backgroundColor).toBe('#1b1b19')
    expect(boxes[0].props.width).toBe(50)
    expect(boxes[0].props.minHeight).toBe(30)
    expect(boxes[0].props.paddingTop).toBe(1)
    await ui.unmount()
})

test('above the prompt the board paints the height of its content', async ($, on) => {
    const { clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount({
        ...PANE,
        props: {
            ...PANE.props,
            placement: 'inline'
        }
    })
    const boxes = await painted(ui)

    expect(boxes.length).toBe(1)
    expect(boxes[0].props.width).toBe(50)
    expect(boxes[0].props.minHeight).toBeUndefined()
    await ui.unmount()
})

test('a file view and the pane without a feature paint nothing', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount(PANE)

    await ui.press({
        key: 'plan'
    })
    expect((await painted(ui)).length).toBe(0)
    await ui.unmount()

    await board($)
    world.files = {}
    await endTurn($)
    await clock.settle()

    const empty = await $.ui.mount(PANE)

    expect((await painted(empty)).length).toBe(0)
    await empty.unmount()
})

test('the buttons of the board have its text color and keep their label', async ($, on) => {
    const { clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount(PANE)
    const buttons = await ui.findAll({
        type: 'Button'
    })

    expect(buttons.map((item) => item.props.label)).toEqual(['Plan', 'Spec', 'Close'])
    expect(buttons.map((item) => item.text)).toEqual(['Plan  p', 'Spec  s', 'Close'])
    expect(buttons.some((item) => item.props.hotkey !== undefined)).toBe(false)

    for (const [text, color] of [['Plan', '#e9e6de'], ['  p', '#85827a'], ['Spec', '#e9e6de'], ['  s', '#85827a'], ['Close', '#e9e6de']]) {
        expect((await ui.find({
            type: 'Text',
            text: new RegExp(`^${text}$`)
        }))?.props.color).toBe(color)
    }

    await ui.press({
        key: 'plan'
    })

    const back = await ui.find({
        key: 'back'
    })

    expect(back?.text).toBe('Back  b')
    expect(back?.props.label).toBe('Back')
    expect(back?.props.hotkey).toBeUndefined()

    const key = await ui.find({
        type: 'Text',
        text: /^  b$/
    })

    expect(key?.props.dimColor).toBe(true)
    expect(key?.props.color).toBeUndefined()
    await ui.unmount()
})

// The kit cannot raise `ui.key`: the hook is called by hand, on a module whose engine is this object.
async function paneKeys({ feature = true, planned = true } = {}) {
    const hooks = []

    register((event, ...rest) => hooks.push({
        event,
        matcher: rest.length > 1 ? rest[0] : undefined,
        run: rest.at(-1)
    }))

    const found = (path) => feature && path.startsWith('/repo-csv/') && (planned || !path.endsWith('plan.md'))
    const ui = {
        broken: false,
        redraws: 0
    }
    const $ = {
        session: {
            cwd: async () => '/repo'
        },
        command: {
            register: async () => {}
        },
        process: {
            run: async ([, name]) => ({
                exitCode: 0,
                stdout: name === 'worktree' ? PORCELAIN : 'main'
            })
        },
        fs: {
            exists: async (path) => found(path),
            read: async (path) => (path.endsWith('plan.md') ? plan(3) : '# Spec'),
            stat: async () => ({
                mtimeMs: 1
            })
        },
        agent: {
            list: async () => []
        },
        clock: {
            now: async () => 0,
            every: () => ({
                cancel: () => {}
            })
        },
        ui: {
            open: async () => {},
            close: async () => {},
            invalidate: () => {
                if (ui.broken) {
                    throw new Error('broken')
                }

                ui.redraws += 1
            }
        }
    }

    const settle = async () => {
        for (let i = 0; i < 100; i += 1) {
            await null
        }
    }

    // The module is shared by these tests: the command puts it back on the board.
    await hooks.find((hook) => hook.event === 'command.run').run($, {
        presentation: {}
    })
    await hooks.find((hook) => hook.event === 'session.start').run($, {}, async () => ({}))
    await settle()

    const hook = hooks.find((item) => item.event === 'ui.key')

    return {
        matcher: hook?.matcher,
        ui,
        // Whether the pane used the key; else the engine got it, as pressed.
        press: async (key, extra = {}) => {
            const event = {
                component: 'Pane',
                requestId: 'brigade',
                key,
                ...extra
            }
            const passed = []

            const answer = await hook.run($, event, async (e) => {
                passed.push(e)

                return {}
            })

            expect(answer).toEqual({})

            if (passed.length > 0) {
                expect(passed).toEqual([event])
            }

            return passed.length === 0
        }
    }
}

test('only p, s and b of the focused pane reach the plugin', async () => {
    const { matcher } = await paneKeys()

    expect(matcher).toEqual({
        component: 'Pane',
        requestId: 'brigade',
        key: ['p', 's', 'b']
    })
})

test('p and s open a file from the board, b comes back', async () => {
    const { press, ui } = await paneKeys()
    const before = ui.redraws

    expect(await press('b')).toBe(false)
    expect(ui.redraws).toBe(before)

    expect(await press('p')).toBe(true)
    expect(ui.redraws).toBe(before + 1)
    expect(await press('p')).toBe(false)
    expect(await press('s')).toBe(false)
    expect(await press('b')).toBe(true)

    expect(await press('s')).toBe(true)
    expect(await press('b')).toBe(true)
    expect(await press('b')).toBe(false)
})

test('a key with a modifier, or of a button not drawn, goes to the engine', async () => {
    const board = await paneKeys()

    expect(await board.press('p', {
        ctrl: true
    })).toBe(false)
    expect(await board.press('s', {
        meta: true
    })).toBe(false)

    const unplanned = await paneKeys({
        planned: false
    })

    expect(await unplanned.press('p')).toBe(false)
    expect(await unplanned.press('s')).toBe(true)

    const empty = await paneKeys({
        feature: false
    })

    expect(await empty.press('s')).toBe(false)
})

test('an error in the key hook leaves the key to the engine', async () => {
    const { press, ui } = await paneKeys()

    ui.broken = true

    expect(await press('p')).toBe(false)
})

for (const [bodyColumns, gap] of [[33, 6], [32, 2]]) {
    test(`at ${bodyColumns} columns the buttons are ${gap} spaces apart`, async ($, on) => {
        const { clock } = engine(on)

        await start($)
        await clock.settle()

        const ui = await $.ui.mount({
            ...PANE,
            props: {
                ...PANE.props,
                bodyColumns
            }
        })

        expect((await ui.findAll({
            type: 'Box'
        })).find((item) => item.props.flexDirection === 'row')?.props.gap).toBe(gap)
        await ui.unmount()
    })
}

test('mounting and redrawing the pane reads nothing', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()
    const before = [world.runs, world.reads]

    await paneRows($)
    await paneRows($)

    expect(before[1]).toBeGreaterThan(0)
    expect([world.runs, world.reads]).toEqual(before)
})

test('no feature, or another surface, leaves the pane to the engine', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount({
        ...PANE,
        surface: 'desktop'
    })

    expect((await ui.findAll({
        type: 'Text'
    })).map((item) => item.text)).toEqual(['engine'])
    await ui.unmount()

    world.files = {}
    await endTurn($)
    await clock.settle()

    expect(await paneRows($)).toEqual(['engine'])
})

const FULL = {
    columns: 160,
    rows: 40,
    isFullscreen: true
}

// Mounts the band as the engine would draw it on `viewport`, and gives its first line.
async function band($, clock, extra: Record<string, unknown> = { viewport: FULL }) {
    await clock.settle()

    const ui = await $.ui.mount({
        ...BAND,
        ...extra
    })
    const found = await ui.find({
        type: 'Text',
        text: /Brigade|engine/
    })

    await clock.settle()
    await ui.unmount()

    return found?.text
}

const board = ($, isFullscreen = true) => $.command.run({
    command: 'brigade-board',
    args: '',
    origin: {
        kind: 'composer'
    },
    presentation: {
        isFullscreen,
        columns: 80
    }
})

const SHOWN = {
    id: 'brigade',
    title: 'Brigade',
    isShown: true,
    isFocused: false,
    isPlaced: true
}

test('the session start registers /brigade-board', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()

    expect(world.registered.length).toBe(1)
    expect(world.registered[0].name).toBe('brigade-board')
    expect(world.registered[0].description).toBe('Show the Brigade pane of the current feature')
    expect(world.registered[0].immediate).toBe(true)
    expect(world.registered[0].isTerminalOnly).toBe(true)
})

test('a refused registration still shows the band', async ($, on) => {
    const { world, clock } = engine(on)

    world.broken = 'command.register'
    await start($)

    expect(await shown($, clock)).toBe(line(3))
    expect(world.registered.length).toBe(1)
})

test('the first band of a feature on the fullscreen layout opens the pane, once', async ($, on) => {
    const { world, clock } = engine(on)
    const files = world.files

    await start($)
    await band($, clock)

    expect(world.opened.length).toBe(1)
    expect(world.opened[0].id).toBe('brigade')
    expect(world.opened[0].title).toBe('Brigade')
    expect(world.opened[0].columns).toBe(50)
    expect(world.opened[0].focus).toBeUndefined()

    await band($, clock)
    world.files = {}
    await endTurn($)
    await band($, clock)
    world.files = files
    await endTurn($)

    expect(await band($, clock)).toBe(line(3))
    expect(world.opened.length).toBe(1)
})

for (const [name, extra] of [
    ['the main screen', { viewport: { ...FULL, isFullscreen: false } }],
    ['no viewport', {}],
    ['the desktop', { viewport: FULL, surface: 'desktop' }]
] as const) {
    test(`on ${name} the pane does not open by itself`, async ($, on) => {
        const { world, clock } = engine(on)

        await start($)

        expect(await band($, clock, extra)).toBe(line(3))
        expect(world.opened).toEqual([])
    })
}

test('without a feature the pane does not open by itself', async ($, on) => {
    const { world, clock } = engine(on)

    world.files = {}
    await start($)

    expect(await band($, clock)).toBe('engine')
    expect(world.opened).toEqual([])
})

test('a rejected open leaves the band', async ($, on) => {
    const { world, clock } = engine(on)

    world.broken = 'ui.open'
    await start($)

    expect(await band($, clock)).toBe(line(3))
    expect(await band($, clock)).toBe(line(3))
    expect(world.opened.length).toBe(1)
})

test('/brigade-board opens the pane with the keyboard, and no unasked open follows', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()

    expect(await board($)).toEqual({
        text: 'Brigade pane opened.'
    })
    expect(world.opened.length).toBe(1)
    expect(world.opened[0].focus).toBe(true)
    expect(world.opened[0].columns).toBe(50)
    expect(world.opened[0].rows).toBe(40)

    await band($, clock)

    expect(world.opened.length).toBe(1)
})

test('a read with no feature closes a pane nobody asked for', async ($, on) => {
    const { world, clock } = engine(on)

    world.files = {}
    await start($)
    await clock.settle()

    expect(world.closed.map((item) => item.id)).toEqual(['brigade'])
})

test('after /brigade-board, a read with no feature leaves the pane and it says so', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()
    await board($)
    world.files = {}
    await endTurn($)
    await clock.settle()

    expect(world.closed).toEqual([])
    expect((await paneRows($))[0]).toBe('Brigade  no feature in progress')
})

test('a failed read closes nothing', async ($, on) => {
    const { world, clock } = engine(on)

    world.broken = 'process.run'
    await start($)
    await clock.settle()

    expect(world.closed).toEqual([])
})

test('the band is one line while the pane is drawn', async ($, on) => {
    const { world, clock } = engine(on)

    world.panes = [SHOWN]
    await start($)

    expect(await band($, clock)).toBe('Brigade  Build 3/7')

    world.agents = [
        agent('a1', 'Add the CSV serializer', 1)
    ]
    await spawn($)
    await clock.settle()

    const ui = await $.ui.mount(BAND)
    const rows = (await ui.findAll({
        type: 'Text'
    })).map((item) => item.text)
    const name = (await ui.findAll({
        type: 'Text',
        text: /^Brigade$/
    })).at(-1)
    const role = await ui.find({
        type: 'Text',
        text: /^commis$/
    })

    expect(rows[0]).toBe('Brigade  Build 3/7  commis')
    expect(rows).not.toContain(CSV)
    expect(name?.props.color).toBe('warning')
    expect(name?.props.bold).toBe(true)
    expect(role?.props.color).toBe('planMode')
    await ui.unmount()

    expect(await shown($, clock, {
        hasSurvey: true,
        bodyColumns: 80
    })).toBe('engine')
})

for (const [name, panes, broken] of [
    ['no pane is listed', [], null],
    ['the pane waits', [{ ...SHOWN, isPlaced: false }], null],
    ['the pane is hidden', [{ ...SHOWN, isShown: false }], null],
    ['another pane is drawn', [{ ...SHOWN, id: 'other' }], null],
    ['ui.panes fails', [SHOWN], 'ui.panes']
] as const) {
    test(`the band stays whole when ${name}`, async ($, on) => {
        const { world, clock } = engine(on)

        world.panes = [...panes]
        world.broken = broken
        await start($)

        expect(await band($, clock)).toBe(line(3))
    })
}

const keys = async (ui) => (await ui.findAll({
    type: 'Button'
})).map((item) => item.key)

const markdown = async (ui) => (await ui.find({
    type: 'Markdown'
}))?.props.text

test('the pane shows plan.md and spec.md as last read, and comes back', async ($, on) => {
    const { world, clock } = engine(on)

    titled(world)
    await start($)
    await clock.settle()

    const before = [world.runs, world.reads]
    const ui = await $.ui.mount(PANE)

    expect(await keys(ui)).toEqual(['plan', 'spec', 'close'])
    expect(await markdown(ui)).toBeUndefined()

    await ui.press({
        key: 'plan'
    })

    expect(await markdown(ui)).toBe(plan(3))
    expect(await keys(ui)).toEqual(['back', 'close'])
    expect(await ui.find({
        type: 'Text',
        text: /^Brigade  plan\.md$/
    })).toBeDefined()
    expect((await ui.findAll({
        type: 'Box'
    })).filter((item) => item.props.overflowY === 'scroll').length).toBe(1)

    await ui.press({
        key: 'back'
    })

    expect(await markdown(ui)).toBeUndefined()

    await ui.press({
        key: 'spec'
    })

    expect(await markdown(ui)).toBe('# Export CSV')
    await ui.unmount()

    expect([world.runs, world.reads]).toEqual(before)
})

test('the command shows the board again after a file view', async ($, on) => {
    const { clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount(PANE)

    await ui.press({
        key: 'plan'
    })
    await board($)
    await clock.settle()

    expect(await markdown(ui)).toBeUndefined()
    expect(await keys(ui)).toEqual(['plan', 'spec', 'close'])
    await ui.unmount()
})

test('without plan.md the pane has no Plan button', async ($, on) => {
    const { world, clock } = engine(on)

    delete world.files['/repo-csv/.claude/context/features/feat-export-csv/plan.md']
    await start($)
    await clock.settle()

    const ui = await $.ui.mount(PANE)

    expect(await keys(ui)).toEqual(['spec', 'close'])
    await ui.unmount()
})

test('Close closes the pane', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount(PANE)

    await ui.press({
        key: 'close'
    })

    expect(world.closed.map((item) => item.id)).toEqual(['brigade'])
    await ui.unmount()
})

test('a refused open makes /brigade-board say so', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()
    world.broken = 'ui.open'

    expect(await board($)).toEqual({
        text: 'Brigade pane could not be opened.'
    })
})

test('in the classic layout /brigade-board opens the pane and points to /tui fullscreen', async ($, on) => {
    const { world, clock } = engine(on)

    await start($)
    await clock.settle()

    expect(await board($, false)).toEqual({
        text: 'Brigade pane opened above the prompt. For the side pane and mouse clicks, run /tui fullscreen.'
    })
    expect(world.opened.length).toBe(1)
})
