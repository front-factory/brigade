import assert from 'node:assert/strict';
import {
    existsSync,
    readdirSync,
    readFileSync
} from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMANDS = join(ROOT, 'commands');

function load(file) {
    const text = readFileSync(join(COMMANDS, file), 'utf8');
    const match = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);

    assert.ok(match, `${file}: frontmatter missing`);

    return {
        head: match[1],
        body: match[2],
        text
    };
}

const files = existsSync(COMMANDS)
    ? readdirSync(COMMANDS).filter((file) => file.endsWith('.md'))
    : [];

test('the three commands exist', () => {
    assert.deepEqual(files.sort(), [
        'init.md',
        'migrate.md',
        'settings.md'
    ]);
});

for (const file of [
    'init.md',
    'settings.md',
    'migrate.md'
]) {
    test(`${file}: frontmatter and body rules`, () => {
        const { head, body } = load(file);

        assert.match(head, /^description: "[^"]+"$/m);
        assert.doesNotMatch(body, /git-operator/);
        assert.doesNotMatch(body, /implementer/);
        assert.doesNotMatch(body, /brigade:brigade-/);
    });

    test(`${file}: brigade references exist`, () => {
        const { body } = load(file);

        for (const [
            ,
            name
        ] of body.matchAll(/(?<!\/)brigade:([a-z][a-z-]*)/g)) {
            const ok = existsSync(join(ROOT, 'skills', name))
                || existsSync(join(ROOT, 'agents', `${name}.md`));

            assert.ok(ok, `${file}: unknown brigade:${name}`);
        }
    });
}

function contains(file, needles) {
    test(`${file}: content`, () => {
        const { text } = load(file);

        for (const needle of needles) {
            assert.ok(text.includes(needle), `${file}: missing ${needle}`);
        }
    });
}

contains('init.md', [
    '.claude/brigade.json',
    'enabledPlugins',
    'extraKnownMarketplaces',
    'git init',
    'never create',
    'Brigade already works without it',
    'subject and body lines 72 characters max'
]);

contains('settings.md', [
    'BRIGADE_GIT_GUARD',
    'BRIGADE_EDIT_GUARD',
    'BRIGADE_UNPROTECT_REFERENCE_BRANCH',
    'language',
    'CLAUDE.local.md'
]);

contains('migrate.md', [
    'sha256',
    'scope',
    '.proposed',
    '/brigade:init',
    'restart the session before the commit',
    'no git guard'
]);
