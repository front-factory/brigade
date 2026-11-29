import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
    mkdirSync, mkdtempSync, writeFileSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import {
    CONVENTIONAL, OPTIONS, projectOptions
} from '../hooks/options.mjs';

const FALLBACK = 'Follow the style of the recent commits (git log).';

function git(root, ...args) {
    execFileSync('git', args, {
        cwd: root,
        stdio: 'ignore'
    });
}

function repo(subjects = []) {
    const root = mkdtempSync(join(tmpdir(), 'brigade-options-'));

    git(root, 'init', '-b', 'main');

    for (const subject of subjects) {
        git(root, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', 'commit', '--allow-empty', '-m', subject);
    }

    return root;
}

function write(root, file, content) {
    mkdirSync(join(root, file, '..'), {
        recursive: true
    });

    writeFileSync(join(root, file), content);
}

test('OPTIONS lists the known keys in order', () => {
    assert.deepEqual(OPTIONS, [
        'defaultBranch',
        'baseBranch',
        'packageManager',
        'testCommand',
        'buildCommand',
        'lintCommand',
        'commitFormat',
        'codeLanguage',
        'docsLanguage'
    ]);
});

test('a missing file detects the branches', () => {
    const root = repo([
        'init'
    ]);
    const { source, values } = projectOptions(root);

    assert.equal(source, 'detected');
    assert.equal(values.defaultBranch, 'main');
    assert.equal(values.baseBranch, 'main');
    assert.equal(values.codeLanguage, undefined);
});

test('a develop branch is the base', () => {
    const root = repo([
        'init'
    ]);

    git(root, 'branch', 'develop');

    const { values } = projectOptions(root);

    assert.equal(values.defaultBranch, 'main');
    assert.equal(values.baseBranch, 'develop');
});

test('npm is detected from package-lock.json, with the present scripts only', () => {
    const root = repo();

    write(root, 'package.json', JSON.stringify({
        scripts: {
            test: 'x',
            build: 'y'
        }
    }));

    write(root, 'package-lock.json', '{}');

    const { values } = projectOptions(root);

    assert.equal(values.packageManager, 'npm');
    assert.equal(values.testCommand, 'npm test');
    assert.equal(values.buildCommand, 'npm run build');
    assert.equal(values.lintCommand, undefined);
});

test('pnpm is detected from the packageManager field', () => {
    const root = repo();

    write(root, 'package.json', JSON.stringify({
        packageManager: 'pnpm@9.0.0',
        scripts: {
            test: 'x',
            lint: 'y'
        }
    }));

    const { values } = projectOptions(root);

    assert.equal(values.packageManager, 'pnpm');
    assert.equal(values.testCommand, 'pnpm run test');
    assert.equal(values.lintCommand, 'pnpm run lint');
});

test('Conventional Commits is detected from .husky/commit-msg', () => {
    const root = repo([
        'free one'
    ]);

    write(root, '.husky/commit-msg', '');

    assert.equal(projectOptions(root).values.commitFormat, CONVENTIONAL);
});

test('Conventional Commits is detected from the history', () => {
    const root = repo([
        'feat: a',
        'fix(core): b',
        'chore!: c'
    ]);

    assert.equal(projectOptions(root).values.commitFormat, CONVENTIONAL);
});

test('free-form subjects give the fallback format', () => {
    const root = repo([
        'one',
        'two',
        'three'
    ]);

    assert.equal(projectOptions(root).values.commitFormat, FALLBACK);
});

test('a flat file wins key by key and the detection fills the rest', () => {
    const root = repo([
        'init'
    ]);

    write(root, '.claude/brigade.json', JSON.stringify({
        baseBranch: 'dev',
        codeLanguage: 'French',
        testCommand: ''
    }));

    const { source, values } = projectOptions(root);

    assert.equal(source, 'file');
    assert.equal(values.baseBranch, 'dev');
    assert.equal(values.defaultBranch, 'main');
    assert.equal(values.codeLanguage, 'French');
    assert.deepEqual(Object.keys(values), OPTIONS.filter(key => key in values));
});

test('a 1.x manifest is legacy', () => {
    const root = repo();

    write(root, '.claude/brigade.json', JSON.stringify({
        answers: {},
        files: {}
    }));

    assert.deepEqual(projectOptions(root), {
        source: 'legacy',
        values: {}
    });
});

test('an invalid or empty file is detected', () => {
    const root = repo([
        'init'
    ]);

    write(root, '.claude/brigade.json', '{nope');
    assert.equal(projectOptions(root).source, 'detected');

    write(root, '.claude/brigade.json', '{}');
    assert.equal(projectOptions(root).source, 'detected');
});

test('a folder that is not a git repo does not throw', () => {
    const root = mkdtempSync(join(tmpdir(), 'brigade-options-'));
    const { source, values } = projectOptions(root);

    assert.equal(source, 'detected');
    assert.equal(values.defaultBranch, undefined);
});

test('a folder that is not a git repo has no commitFormat', () => {
    const root = mkdtempSync(join(tmpdir(), 'brigade-options-'));

    assert.equal(projectOptions(root).values.commitFormat, undefined);
});
