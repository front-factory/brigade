import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKILLS = join(ROOT, 'skills');

const read = (name) => readFileSync(join(SKILLS, name, 'SKILL.md'), 'utf8');

const parse = (text) => {
    const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);

    assert.ok(match, 'frontmatter missing');
    const name = match[1].match(/^name: (.*)$/m)?.[1];
    const description = match[1].match(/^description: (.*)$/m)?.[1];

    return {
        name,
        description,
        body: match[2]
    };
};

const folders = readdirSync(SKILLS, {
    withFileTypes: true
})
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

for (const folder of folders) {
    test(`skill ${folder}: frontmatter and body`, () => {
        const { name, description, body } = parse(read(folder));

        assert.equal(name, folder);
        assert.match(description, /^".+"$/);
        assert.doesNotMatch(body.replaceAll('"TBD"', ''), /TBD/);
        assert.doesNotMatch(body, /git-operator/);
        assert.doesNotMatch(body, /implementer/);
    });
}

const CONTENT = {
    brainstorming: [
        'Hard gate',
        'spec.md'
    ],
    'writing-plans': [
        'plan.md',
        '## Rulings',
        'No placeholders'
    ],
    'executing-plans': [
        'fresh',
        'model: "opus"',
        '## Rulings'
    ],
    'test-driven-development': [
        'No production code without a failing test first'
    ],
    'verification-before-completion': [
        'fresh evidence'
    ],
    'using-worktrees': [
        'worktree add',
        'baseline'
    ],
    'finishing-branch': [
        'pull request',
        'worktree remove'
    ]
};

for (const [
    folder,
    needles
] of Object.entries(CONTENT)) {
    test(`skill ${folder}: content`, () => {
        const text = read(folder);

        for (const needle of needles) {
            assert.ok(text.includes(needle), `${folder} lacks "${needle}"`);
        }
    });
}
