import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const readJson = (file) => JSON.parse(fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));

const pkg = readJson('package.json');
const plugin = readJson('.claude-plugin/plugin.json');
const marketplace = readJson('.claude-plugin/marketplace.json');
const { default: release } = await import('../release.config.js');

const pluginConfig = (name) => release.plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name);

test('plugin.json version matches package.json', () => {
    assert.equal(plugin.version, pkg.version);
});

test('plugin.json has an author name', () => {
    assert.ok(plugin.author?.name);
});

test('marketplace.json has a description and lists the plugin', () => {
    assert.ok(marketplace.description);
    assert.equal(marketplace.plugins[0].name, plugin.name);
});

test('package.json is not published to npm', () => {
    assert.equal(pkg.bin, undefined);
    assert.equal(pkg.files, undefined);
    assert.equal(pkg.publishConfig, undefined);
});

test('release config does not publish to npm', () => {
    const npm = pluginConfig('@semantic-release/npm');

    assert.ok(Array.isArray(npm));
    assert.equal(npm[1].npmPublish, false);
});

test('release config commits plugin.json, not brigade.json', () => {
    const { assets } = pluginConfig('@semantic-release/git')[1];

    assert.ok(assets.includes('.claude-plugin/plugin.json'));
    assert.ok(!assets.includes('.claude/brigade.json'));
});

test('version script syncs plugin.json', () => {
    assert.match(pkg.scripts.version, /\.claude-plugin\/plugin\.json/);
});
