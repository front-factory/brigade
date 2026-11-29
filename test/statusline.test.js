import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
    mkdirSync, mkdtempSync, writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const STATUSLINE = fileURLToPath(new URL('../hooks/statusline.mjs', import.meta.url));

function project({ version = '1.3.0', head = 'ref: refs/heads/feat/x\n' } = {}) {
    const cwd = mkdtempSync(join(tmpdir(), 'brigade-hook-'));

    if (version) {
        mkdirSync(join(cwd, '.claude'));
        writeFileSync(join(cwd, '.claude/brigade.json'), JSON.stringify({
            version
        }));
    }

    if (head) {
        mkdirSync(join(cwd, '.git'));
        writeFileSync(join(cwd, '.git/HEAD'), head);
    }

    return cwd;
}

const run = (script, input, env = {}) =>
    spawnSync(process.execPath, [
        script
    ], {
        input,
        encoding: 'utf8',
        env: {
            ...process.env,
            CLAUDE_PROJECT_DIR: '',
            ...env
        }
    });

const status = (cwd, input = {
    workspace: {
        project_dir: cwd
    }
}) => run(STATUSLINE, JSON.stringify(input));

test('the status line shows the version and the branch', () => {
    const result = status(project());

    assert.equal(result.status, 0);
    assert.equal(result.stdout, 'Brigade v1.3.0 · feat/x\n');
});

test('the status line finds the project from cwd and from a subfolder', () => {
    const cwd = project();

    mkdirSync(join(cwd, 'src'));
    assert.equal(status(cwd, {
        cwd: join(cwd, 'src')
    }).stdout, 'Brigade v1.3.0 · feat/x\n');
});

test('the status line leaves out what is missing', () => {
    assert.equal(status(project({
        head: null
    })).stdout, 'Brigade v1.3.0\n');

    assert.equal(status(project({
        version: null
    })).stdout, 'Brigade · feat/x\n');

    assert.equal(status(project({
        version: null,
        head: null
    })).stdout, 'Brigade\n');

    assert.equal(status(project({
        head: 'a1b2c3d\n'
    })).stdout, 'Brigade v1.3.0\n');
});

test('the status line survives an unreadable manifest and payload', () => {
    const cwd = project();

    writeFileSync(join(cwd, '.claude/brigade.json'), '{ nope');
    assert.equal(status(cwd).stdout, 'Brigade · feat/x\n');

    const result = run(STATUSLINE, 'not json');

    assert.equal(result.status, 0);
    assert.equal(result.stdout, 'Brigade\n');
});

test('the status line follows a worktree .git file', () => {
    const cwd = project({
        head: null
    });

    mkdirSync(join(cwd, 'real'));
    writeFileSync(join(cwd, 'real/HEAD'), 'ref: refs/heads/wt\n');
    writeFileSync(join(cwd, '.git'), 'gitdir: real\n');
    assert.equal(status(cwd).stdout, 'Brigade v1.3.0 · wt\n');
});
