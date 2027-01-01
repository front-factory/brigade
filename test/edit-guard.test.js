import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { homedir, tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { decideEdit } from '../hooks/edit-guard.mjs';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks', 'edit-guard.mjs');
const home = join(tmpdir(), 'brigade-home');
const tmp = join(tmpdir(), 'brigade-tmp');

const edit = (filePath, agentId = '') => decideEdit({
    agentId,
    filePath,
    home,
    tmp
});

test('a subagent edits anywhere', () => {
    assert.equal(edit(join(home, 'project', 'a.js'), 'agent-1'), null);
});

test('the main session is denied on a project file', () => {
    const decision = edit(join(home, 'project', 'a.js'));

    assert.equal(decision.permissionDecision, 'deny');
    assert.equal(decision.reason, 'The sous-chef never writes code: brief brigade:commis instead.');
});

test('the main session may write plans and the scratchpad', () => {
    assert.equal(edit(join(home, '.claude', 'plans', 'x.md')), null);
    assert.equal(edit(join(tmp, 'scratch', 'x.txt')), null);
});

test('a path that only shares the prefix is denied', () => {
    assert.equal(edit(join(home, '.claude-other', 'x')).permissionDecision, 'deny');
    assert.equal(edit(`${tmp}-other`).permissionDecision, 'deny');
});

test('the main session is denied inside the project even when it lives under tmp', () => {
    const project = join(tmp, 'proj');

    const decision = decideEdit({
        agentId: '',
        filePath: join(project, 'src', 'a.js'),
        home,
        tmp,
        project
    });

    assert.equal(decision.permissionDecision, 'deny');
});

test('the scratchpad outside the project stays allowed', () => {
    assert.equal(decideEdit({
        agentId: '',
        filePath: join(tmp, 'other', 'x.md'),
        home,
        tmp,
        project: join(tmp, 'proj')
    }), null);
});

test('plans stay allowed with a project elsewhere', () => {
    assert.equal(decideEdit({
        agentId: '',
        filePath: join(home, '.claude', 'plans', 'x.md'),
        home,
        tmp,
        project: join(tmp, 'proj')
    }), null);
});

test('the script denies a main-session payload', () => {
    const result = spawnSync(process.execPath, [
        SCRIPT
    ], {
        input: JSON.stringify({
            tool_input: {
                file_path: join(homedir(), 'project', 'a.js')
            }
        }),
        encoding: 'utf8',
        env: {
            ...process.env,
            CLAUDE_PROJECT_DIR: join(homedir(), 'project')
        }
    });
    const { hookSpecificOutput } = JSON.parse(result.stdout);

    assert.equal(hookSpecificOutput.hookEventName, 'PreToolUse');
    assert.equal(hookSpecificOutput.permissionDecision, 'deny');
});

const project = join(tmp, 'proj');

const editIn = (filePath) => decideEdit({
    agentId: '',
    filePath,
    home,
    tmp,
    project
});

test('the main session may write the two Claude Code settings files of the project', () => {
    // null, never "allow": the permission prompt of Claude Code still applies.
    assert.equal(editIn(join(project, '.claude', 'settings.json')), null);
    assert.equal(editIn(join(project, '.claude', 'settings.local.json')), null);
    assert.equal(editIn(`${project}/.claude/../.claude/settings.json`), null);
});

test('the main session is denied on any other file of the project', () => {
    for (const filePath of [
        join(project, '.claude', 'brigade.json'),
        join(project, '.claude', 'settings.json.bak'),
        join(project, '.claude', 'sub', 'settings.json'),
        join(project, 'settings.json'),
        join(project, 'packages', 'a', '.claude', 'settings.json'),
        `${project}/.claude/settings.json/../brigade.json`,
        `${project}/.claude/../settings.local.json`
    ]) {
        assert.equal(editIn(filePath)?.permissionDecision, 'deny', filePath);
    }
});

test('the case of a settings path only matters outside win32', () => {
    const decision = editIn(join(project, '.Claude', 'Settings.JSON'));

    assert.equal(decision?.permissionDecision ?? null, process.platform === 'win32' ? null : 'deny');
});

test('the main session may write the documentation of the project', () => {
    // null, never "allow": the permission prompt of Claude Code still applies.
    for (const filePath of [
        join(project, 'README.md'),
        join(project, 'docs', 'guide.md'),
        join(project, 'docs', 'sub', 'guide.md'),
        join(project, '.claude', 'context', 'decisions.md'),
        join(project, '.claude', 'context', 'features', 'feat-x', 'plan.md'),
        `${project}/src/../docs/guide.md`
    ]) {
        assert.equal(editIn(filePath), null, filePath);
    }
});

test('the main session is denied on what only looks like documentation', () => {
    for (const filePath of [
        join(project, 'docs', 'build.js'),
        `${project}/docs/x.md/../../src/a.js`,
        join(project, 'src', 'README.md'),
        join(project, 'README.md.js'),
        join(project, 'CLAUDE.md'),
        join(project, 'skills', 'debug', 'SKILL.md'),
        join(project, 'agents', 'commis.md'),
        join(project, '.claude', 'rules', 'x.md'),
        join(project, '.claude', 'context', 'x.js'),
        join(project, 'docs-old', 'x.md'),
        join(project, '.claude', 'context-old', 'x.md')
    ]) {
        assert.equal(editIn(filePath)?.permissionDecision, 'deny', filePath);
    }
});

test('the case of a documentation path only matters outside win32', () => {
    for (const filePath of [
        join(project, 'readme.MD'),
        join(project, 'Docs', 'Guide.MD')
    ]) {
        assert.equal(editIn(filePath)?.permissionDecision ?? null, process.platform === 'win32' ? null : 'deny', filePath);
    }
});

test('the script judges a main-session notebook by its notebook_path', () => {
    const run = (notebookPath) => spawnSync(process.execPath, [
        SCRIPT
    ], {
        input: JSON.stringify({
            tool_input: {
                notebook_path: notebookPath
            }
        }),
        encoding: 'utf8',
        env: {
            ...process.env,
            CLAUDE_PROJECT_DIR: join(homedir(), 'project')
        }
    });

    const inside = run(join(homedir(), 'project', 'a.ipynb'));

    assert.equal(JSON.parse(inside.stdout).hookSpecificOutput.permissionDecision, 'deny');

    // A path that is not read is denied too: only the allowed one shows that notebook_path is used.
    assert.equal(run(join(tmpdir(), 'brigade-notebook', 'a.ipynb')).stdout, '');
});
