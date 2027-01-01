import { test, expect, mock } from 'claude-code/testing'

const BAND = {
    plugin: 'brigade',
    surface: 'terminal',
    component: 'AbovePrompt',
    props: {
        hasSurvey: false,
        bodyColumns: 80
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

const line = (ticked: number) => `Brigade  feat/export-csv   Spec ✓  Plan ✓  Build ${ticked}/7  Review`

// The world beneath the plugin: a test changes `world` to change what is on disk.
function engine(on) {
    const world = {
        files: {
            '/repo-csv/.claude/context/features/feat-export-csv/spec.md': '# Spec',
            '/repo-csv/.claude/context/features/feat-export-csv/plan.md': plan(3)
        } as Record<string, string>,
        broken: null as string | null,
        brokenPath: null as string | null,
        delay: 0,
        runs: 0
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
                exitCode: 0,
                stdout: e.argv.includes('worktree') ? PORCELAIN : 'develop\n',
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
        check('fs.read', e.path)

        return {
            value: world.files[find(e.path)!]
        }
    })
    on('session.start', (_, e) => ({
        cwd: e.cwd
    }))
    on('turn.complete', () => ({
        text: ''
    }))
    on('ui.render', ($, e) => {
        const { Text } = $.ui.resolve(e)

        return h(Text, null, 'engine')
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

test('the current stage is bold and inverse', async ($, on) => {
    const { clock } = engine(on)

    await start($)
    await clock.settle()

    const ui = await $.ui.mount(BAND)
    const current = await ui.find({
        type: 'Text',
        text: /^Build/
    })
    const done = await ui.find({
        type: 'Text',
        text: /^Plan/
    })

    expect(current?.props.bold).toBe(true)
    expect(current?.props.inverse).toBe(true)
    expect(done?.props.bold).toBeFalsy()
    expect(done?.props.inverse).toBeFalsy()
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
    test(`a failing ${event} gives no band and keeps the turn's result`, async ($, on) => {
        const { world, clock } = engine(on)

        await start($)
        expect(await shown($, clock)).toBe(line(3))

        world.broken = event
        expect(await endTurn($)).toEqual({
            text: ''
        })

        expect(await shown($, clock)).toBe('engine')
    })
}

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
