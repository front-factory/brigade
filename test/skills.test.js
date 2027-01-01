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

test('skill debug: content', () => {
    const text = read('debug');

    for (const needle of [
        'No fix without a root cause',
        'brigade:audit'
    ]) {
        assert.ok(text.includes(needle), `debug lacks "${needle}"`);
    }
});

test('skill audit: content', () => {
    const text = read('audit');

    for (const needle of [
        'template.md',
        'Status: closed'
    ]) {
        assert.ok(text.includes(needle), `audit lacks "${needle}"`);
    }
});

test('cross-references name existing skills or agents', () => {
    const files = [
        ...folders.map((folder) => join(SKILLS, folder, 'SKILL.md')),
        ...readdirSync(join(ROOT, 'agents'))
            .filter((file) => file.endsWith('.md'))
            .map((file) => join(ROOT, 'agents', file))
    ];
    const agents = readdirSync(join(ROOT, 'agents')).map((file) => file.replace(/\.md$/, ''));

    for (const file of files) {
        const text = readFileSync(file, 'utf8');

        for (const match of text.matchAll(/(?<!\/)brigade:([a-z][a-z-]*)/g)) {
            const ref = match[1];

            assert.ok(
                folders.includes(ref) || agents.includes(ref),
                `${file} references unknown brigade:${ref}`
            );
        }
    }
});

test('using-brigade forbids running git write commands in the main session', () => {
    assert.match(read('using-brigade'), /never run them yourself/);
});

test('using-brigade gives tiny work the short circuit', () => {
    const text = read('using-brigade');

    assert.match(text, /Tiny work takes the short circuit\. Documentation on the current branch: write it yourself, no agent\./);
    assert.match(text, /and anything in a feature worktree still go to the commis\./);
    assert.match(text, /not a bug fix, an audit finding or a step of a plan/);
    assert.match(text, /without the chef de partie/);
    assert.match(text, /When in doubt, it is small work, not tiny\./);
});

test('using-brigade takes a request to commit as the go, never for a push', () => {
    assert.match(read('using-brigade'), /A request that already says to commit is the go for that commit: do not ask again\. It never covers a push\./);
});

test('verification-before-completion names the evidence of tiny code work', () => {
    assert.match(
        read('verification-before-completion'),
        /Exception, tiny code work \(`brigade:using-brigade`\): the `verified:` line of the commis, run after its last edit, plus your own `git diff` are the evidence\./
    );
});

test('test-driven-development leaves the red line of tiny work to the sous-chef', () => {
    assert.match(read('test-driven-development'), /For tiny work, only the sous-chef checks it\./);
});
