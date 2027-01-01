import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const AGENTS = join(dirname(fileURLToPath(import.meta.url)), '..', 'agents');

function load(name) {
    const text = readFileSync(join(AGENTS, `${name}.md`), 'utf8');

    const [
        , head,
        body
    ] = text.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);

    const meta = Object.fromEntries(head.split('\n').map((line) => {
        const at = line.indexOf(':');

        return [
            line.slice(0, at).trim(),
            line.slice(at + 1).trim()
        ];
    }));

    return {
        meta,
        body
    };
}

const commis = load('commis');
const chef = load('chef-de-partie');
const aboyeur = load('aboyeur');

test('agents have the expected names and models', () => {
    assert.equal(commis.meta.name, 'commis');
    assert.equal(chef.meta.name, 'chef-de-partie');
    assert.equal(aboyeur.meta.name, 'aboyeur');
    assert.equal(commis.meta.model, 'sonnet');
    assert.equal(chef.meta.model, 'sonnet');
    assert.equal(aboyeur.meta.model, 'haiku');
});

test('the chef de partie is read-only', () => {
    const tools = chef.meta.tools.split(',').map((tool) => tool.trim());

    assert.ok(!tools.includes('Edit'));
    assert.ok(!tools.includes('Write'));
});

test('the commis works test first and reports the red line', () => {
    assert.ok(commis.body.includes('No production code without a failing test first'));
    assert.ok(commis.body.includes('red:'));
});

test('the commis and the aboyeur take the options from the brief', () => {
    assert.ok(commis.body.includes('from the brief'));
    assert.ok(aboyeur.body.includes('from the brief'));
    assert.ok(aboyeur.body.includes('recent commits'));
});

test('the chef de partie ends with approved or changes', () => {
    assert.ok(chef.body.includes('approved.'));
    assert.ok(chef.body.includes('changes.'));
});

test('the aboyeur manages worktrees and hard-codes no branch', () => {
    assert.ok(aboyeur.body.includes('worktree add'));
    assert.ok(aboyeur.body.includes('--unset-upstream'));
    assert.ok(!aboyeur.body.includes('`main`'));
    assert.ok(!aboyeur.body.includes('`develop`'));
});

test('no agent still names a 1.x role', () => {
    for (const { body } of [
        commis,
        chef,
        aboyeur
    ]) {
        assert.ok(!body.includes('git-operator'));
        assert.ok(!body.includes('implementer'));
    }
});

test('the aboyeur writes worktree paths literally', () => {
    assert.ok(aboyeur.body.includes('always write its path literally (`git -C <path> ...`)'));
    assert.ok(aboyeur.body.includes('never through a shell variable'));
});

for (const { meta } of [
    commis,
    chef,
    aboyeur
]) {
    test(`the ${meta.name} description is a double-quoted string`, () => {
        assert.match(meta.description, /^"(?:[^"\\]|\\.)*"$/);
    });
}
