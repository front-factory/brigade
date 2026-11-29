import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const HOOKS = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks');
const { hooks } = JSON.parse(readFileSync(join(HOOKS, 'hooks.json'), 'utf8'));
const commands = Object.values(hooks).flat().flatMap((entry) => entry.hooks.map((hook) => hook.command));

test('each hook command names a script that exists in hooks/', () => {
    assert.ok(commands.length > 0);

    for (const command of commands) {
        const scripts = [
            ...command.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/hooks\/([\w.-]+)/g)
        ].map((match) => match[1]);

        assert.ok(scripts.length > 0, command);

        for (const script of scripts) {
            assert.ok(existsSync(join(HOOKS, script)), script);
        }
    }
});

test('SessionStart runs at startup, resume, clear and compact', () => {
    assert.deepEqual(hooks.SessionStart.map((entry) => entry.matcher), [
        'startup|resume|clear|compact'
    ]);
});

test('PreToolUse guards Bash and the edit tools', () => {
    const matchers = hooks.PreToolUse.map((entry) => entry.matcher);

    assert.ok(matchers.includes('Bash'));
    assert.ok(matchers.includes('Edit|Write|MultiEdit|NotebookEdit'));
});
