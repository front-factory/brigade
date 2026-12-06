import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
    mkdirSync, mkdtempSync, readFileSync, writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SESSION_START = fileURLToPath(new URL('../hooks/session-start.mjs', import.meta.url));
const PLUGIN_ROOT = fileURLToPath(new URL('..', import.meta.url));
const VERSION = JSON.parse(readFileSync(join(PLUGIN_ROOT, '.claude-plugin', 'plugin.json'), 'utf8')).version;

function project({
    options = {
        defaultBranch: 'main',
        baseBranch: 'develop'
    }, git = true
} = {}) {
    const cwd = mkdtempSync(join(tmpdir(), 'brigade-start-'));

    mkdirSync(join(cwd, '.claude'));

    if (options !== null) {
        writeFileSync(join(cwd, '.claude', 'brigade.json'), typeof options === 'string' ? options : JSON.stringify(options));
    }

    if (git) {
        execFileSync('git', [
            'init',
            '-q',
            '-b',
            'feat/x'
        ], {
            cwd
        });
    }

    return cwd;
}

const start = (cwd, input = '{}') => {
    const result = spawnSync(process.execPath, [
        SESSION_START
    ], {
        input,
        encoding: 'utf8',
        env: {
            ...process.env,
            CLAUDE_PLUGIN_ROOT: PLUGIN_ROOT,
            CLAUDE_PROJECT_DIR: cwd,
            GIT_CEILING_DIRECTORIES: tmpdir()
        }
    });

    assert.equal(result.status, 0);

    return JSON.parse(result.stdout);
};

const contextOf = (output) => output.hookSpecificOutput.additionalContext;

test('the bootstrap is injected without its frontmatter', () => {
    const output = start(project());
    const context = contextOf(output);

    assert.equal(output.hookSpecificOutput.hookEventName, 'SessionStart');
    assert.ok(context.startsWith('<brigade>\n'));
    assert.ok(context.includes('You are the sous-chef'));
    assert.ok(context.includes('</brigade>'));
    assert.ok(!context.includes('name: using-brigade'));
});

test('the options come from the flat brigade.json, in file order', () => {
    const context = contextOf(start(project({
        options: {
            defaultBranch: 'main',
            baseBranch: 'develop',
            packageManager: 'npm'
        }
    })));

    assert.ok(context.includes('Project options (.claude/brigade.json):\n- defaultBranch: main\n- baseBranch: develop\n- packageManager: npm'));
});

test('a missing or invalid brigade.json falls back to the detected options', () => {
    for (const options of [
        null,
        '{ nope'
    ]) {
        const cwd = project({
            options
        });

        execFileSync('git', [
            'checkout',
            '-q',
            '-b',
            'main'
        ], {
            cwd
        });

        execFileSync('git', [
            '-c',
            'user.name=t',
            '-c',
            'user.email=t@t',
            'commit',
            '-q',
            '--allow-empty',
            '-m',
            'init'
        ], {
            cwd
        });

        const output = start(cwd);

        assert.ok(contextOf(output).includes('Project options (detected; /brigade:init can freeze them in .claude/brigade.json):\n- defaultBranch: main'));
        assert.ok(!contextOf(output).includes('not set up'));
        assert.equal(output.systemMessage, `Brigade v${VERSION}`);
    }
});

test('nothing detected says so', () => {
    const output = start(project({
        options: null,
        git: false
    }));

    assert.ok(contextOf(output).includes('Project options: none detected.'));
    assert.equal(output.systemMessage, `Brigade v${VERSION}`);
});

test('the branch, the feature and the open audits are injected', () => {
    const cwd = project();
    const feature = join(cwd, '.claude', 'context', 'features', 'feat-x');
    const audits = join(cwd, '.claude', 'context', 'audits');

    mkdirSync(feature, {
        recursive: true
    });

    mkdirSync(audits, {
        recursive: true
    });

    writeFileSync(join(feature, 'spec.md'), '# Spec\n\n## Goal\n\nShip x.\n\n## Design\n');
    writeFileSync(join(feature, 'plan.md'), '- [x] one\n- [ ] two\n');
    writeFileSync(join(audits, 'a.md'), 'Status: open\n');
    writeFileSync(join(audits, 'b.md'), 'Status: closed\n');
    writeFileSync(join(audits, '_template.md'), 'Status: open\n');

    const context = contextOf(start(cwd));

    assert.ok(context.includes('Branch: feat/x.'));
    assert.ok(context.includes('Feature: .claude/context/features/feat-x/. Goal: Ship x. Next step: two.'));
    assert.ok(context.includes('Open audits: 1 (.claude/context/audits/).'));
});

test('the team decisions are injected without comments', () => {
    const cwd = project();

    mkdirSync(join(cwd, '.claude', 'context'), {
        recursive: true
    });

    writeFileSync(join(cwd, '.claude', 'context', 'decisions.md'), '<!-- hidden\nacross lines -->\n\n- Use tabs: why.\n');

    const context = contextOf(start(cwd));

    assert.ok(context.includes('Team decisions (.claude/context/decisions.md):\n- Use tabs: why.'));
    assert.ok(!context.includes('hidden'));
});

test('the banner holds the version of plugin.json', () => {
    assert.equal(start(project()).systemMessage, `Brigade v${VERSION}`);
});

test('the hook survives an unreadable payload and a missing git repository', () => {
    const output = start(project({
        git: false
    }), 'not json');

    assert.ok(!contextOf(output).includes('\nBranch: '));
    assert.ok(contextOf(output).includes('You are the sous-chef'));
});

test('a 1.x manifest asks for the migration and prints none of its content', () => {
    const output = start(project({
        options: {
            version: '1.13.0',
            stack: 'web',
            answers: {
                defaultBranch: 'main'
            },
            files: {
                'a.md': 'sha256-abc123'
            }
        }
    }));
    const context = contextOf(output);

    assert.ok(context.includes('A Brigade 1.x install is in this project: propose /brigade:migrate before any other work.'));
    assert.ok(!context.split('\n').some((line) => line.startsWith('Project options')));
    assert.ok(!context.includes('sha256-abc123'));
    assert.equal(output.systemMessage, `Brigade v${VERSION} (1.x install: run /brigade:migrate)`);
});

test('unknown keys and non-string values are not printed', () => {
    const context = contextOf(start(project({
        options: {
            defaultBranch: 'main',
            extra: 'x',
            testCommand: 42,
            buildCommand: ''
        }
    })));

    assert.ok(context.includes('Project options (.claude/brigade.json):\n- defaultBranch: main\n'));
    assert.ok(!context.includes('extra'));
    assert.ok(!context.includes('testCommand'));
    assert.ok(!context.includes('buildCommand'));
});

test('an empty options object falls back to the detected options', () => {
    const output = start(project({
        options: {},
        git: false
    }));

    assert.ok(contextOf(output).includes('Project options: none detected.'));
    assert.equal(output.systemMessage, `Brigade v${VERSION}`);
});
