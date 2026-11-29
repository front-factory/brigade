import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8'));

const settings = readJson('.claude/settings.json');
const brigade = readJson('.claude/brigade.json');
const { permissions } = settings;

test('.claude/settings.json: recoverable discards ask, irreversible commands are denied', () => {
    assert.ok(permissions.ask.includes('Bash(git branch -D:*)'));
    assert.ok(!permissions.deny.includes('Bash(git branch -D:*)'));

    for (const rule of [
        'Bash(git reset --hard:*)',
        'Bash(git push --force:*)',
        'Bash(git push -f:*)',
        'Bash(git clean -f:*)'
    ]) {
        assert.ok(permissions.deny.includes(rule), rule);
        assert.ok(!permissions.ask.includes(rule), rule);
    }

    for (const rule of [
        'Bash(git push:*)',
        'Bash(git merge:*)',
        'Bash(git rebase:*)'
    ]) {
        assert.ok(permissions.ask.includes(rule), rule);
    }
});

test('.claude/settings.json: no 1.x leftovers, the plugin is enabled from this repo', () => {
    assert.ok(!('defaultMode' in permissions));
    assert.ok(!('hooks' in settings));
    assert.ok(!('statusLine' in settings));
    assert.equal(settings.enabledPlugins['brigade@brigade'], true);
    assert.deepEqual(settings.extraKnownMarketplaces.brigade.source, {
        source: 'directory',
        path: './'
    });
});

test('.claude/brigade.json: flat 2.0 config', () => {
    assert.ok(!('answers' in brigade));
    assert.ok(!('files' in brigade));
    assert.equal(typeof brigade.defaultBranch, 'string');
    assert.equal(typeof brigade.baseBranch, 'string');
});
