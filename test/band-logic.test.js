import assert from 'node:assert/strict';
import { test } from 'node:test';

import { stage } from '../hooks/band-logic.mjs';

const SPEC = '# Spec\n';

const plan = (...lines) => [
    '# Plan',
    '',
    ...lines,
    ''
].join('\n');

test('no spec gives no stage', () => {
    assert.equal(stage({
        spec: null,
        plan: plan('- [ ] 1. a'),
        commis: true
    }), null);
});

test('no plan gives Spec, with or without a commis', () => {
    for (const commis of [
        false,
        true
    ]) {
        assert.deepEqual(stage({
            spec: SPEC,
            plan: null,
            commis
        }), {
            current: 'Spec',
            ticked: 0,
            total: 0
        });
    }
});

test('nothing ticked gives Plan, and Build once a commis runs', () => {
    const texts = {
        spec: SPEC,
        plan: plan('- [ ] 1. a', '- [ ] 2. b')
    };

    assert.deepEqual(stage({
        ...texts,
        commis: false
    }), {
        current: 'Plan',
        ticked: 0,
        total: 2
    });

    assert.deepEqual(stage({
        ...texts,
        commis: true
    }), {
        current: 'Build',
        ticked: 0,
        total: 2
    });
});

test('one ticked step gives Build', () => {
    assert.deepEqual(stage({
        spec: SPEC,
        plan: plan('- [x] 1. a', '- [ ] 2. b'),
        commis: false
    }), {
        current: 'Build',
        ticked: 1,
        total: 2
    });
});

test('all ticked gives Review, with or without a commis', () => {
    for (const commis of [
        false,
        true
    ]) {
        assert.deepEqual(stage({
            spec: SPEC,
            plan: plan('- [x] 1. a', '- [x] 2. b'),
            commis
        }), {
            current: 'Review',
            ticked: 2,
            total: 2
        });
    }
});

test('a plan with no step gives Plan', () => {
    assert.deepEqual(stage({
        spec: SPEC,
        plan: plan('Nothing yet'),
        commis: true
    }), {
        current: 'Plan',
        ticked: 0,
        total: 0
    });
});

test('indented steps are not counted', () => {
    assert.deepEqual(stage({
        spec: SPEC,
        plan: plan('- [ ] 1. a', '  - [x] detail'),
        commis: false
    }), {
        current: 'Plan',
        ticked: 0,
        total: 1
    });
});

test('CRLF texts work', () => {
    assert.deepEqual(stage({
        spec: '# Spec\r\n',
        plan: '# Plan\r\n\r\n- [x] 1. a\r\n- [ ] 2. b\r\n',
        commis: false
    }), {
        current: 'Build',
        ticked: 1,
        total: 2
    });
});
