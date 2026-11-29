#!/usr/bin/env node
// SessionStart hook: injects the Brigade bootstrap skill and the working context of the project.
// Prints the standard `hookSpecificOutput.additionalContext` JSON: the `using-brigade` skill, the options of
// `.claude/brigade.json`, the current branch, the feature folder of the branch (with its goal and next step), the number
// of open audits and the team decisions. `systemMessage` (shown to the user) is the banner with the plugin version.
// It never fails the session: it exits 0 and each part is dropped on its own on error.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = fileURLToPath(new URL('..', import.meta.url));

function version(pluginRoot) {
    try {
        const { version: value } = JSON.parse(readFileSync(join(pluginRoot, '.claude-plugin', 'plugin.json'), 'utf8'));

        return typeof value === 'string' && value ? value : null;
    } catch {
        return null;
    }
}

function bootstrap(pluginRoot) {
    try {
        const text = readFileSync(join(pluginRoot, 'skills', 'using-brigade', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');

        return text.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
    } catch {
        return null;
    }
}

const OPTIONS = [
    'defaultBranch',
    'baseBranch',
    'packageManager',
    'testCommand',
    'buildCommand',
    'lintCommand',
    'commitFormat',
    'codeLanguage',
    'docsLanguage'
];

// The known options of the flat 2.0 file, or `legacy` for a 1.x manifest (`answers` or `files`).
function options(root) {
    try {
        const value = JSON.parse(readFileSync(join(root, '.claude', 'brigade.json'), 'utf8'));

        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
            return null;
        }

        const isObject = (item) => item !== null && typeof item === 'object';

        return {
            legacy: isObject(value.answers) || isObject(value.files),
            entries: OPTIONS.filter((key) => typeof value[key] === 'string' && value[key] !== '').map((key) => [
                key,
                value[key]
            ])
        };
    } catch {
        return null;
    }
}

function decisions(root) {
    try {
        return readFileSync(join(root, '.claude', 'context', 'decisions.md'), 'utf8')
            .replace(/<!--[\s\S]*?-->/g, '')
            .split(/\r?\n/)
            .filter(line => line.trim());
    } catch {
        return [];
    }
}

function branch(root) {
    try {
        return execFileSync('git', [
            'branch',
            '--show-current'
        ], {
            cwd: root,
            encoding: 'utf8',
            timeout: 2000,
            stdio: [
                'ignore',
                'pipe',
                'ignore'
            ]
        }).trim();
    } catch {
        return '';
    }
}

function featureLine(root, name) {
    try {
        const dir = name.replaceAll('/', '-');
        const base = join(root, '.claude', 'context', 'features', dir);
        let text = `Feature: .claude/context/features/${dir}/.`;

        readdirSync(base);

        try {
            const lines = readFileSync(join(base, 'spec.md'), 'utf8').split(/\r?\n/);
            const heading = lines.findIndex(line => line.trim() === '## Goal');
            const goal = heading < 0 ? undefined : lines.slice(heading + 1).find(line => line.trim());

            if (goal && !goal.startsWith('#')) {
                text += ` Goal: ${goal.trim().replace(/\.$/, '')}.`;
            }
        } catch {
            // No spec: the folder is enough.
        }

        try {
            const step = readFileSync(join(base, 'plan.md'), 'utf8').split(/\r?\n/).find(line => line.startsWith('- [ ]'));

            if (step) {
                text += ` Next step: ${step.slice(5).trim().replace(/\.$/, '')}.`;
            }
        } catch {
            // No plan: the folder is enough.
        }

        return text;
    } catch {
        return null;
    }
}

function openAudits(root) {
    try {
        const dir = join(root, '.claude', 'context', 'audits');

        return readdirSync(dir).filter(file => file.endsWith('.md') && file !== '_template.md').filter(file => {
            try {
                return readFileSync(join(dir, file), 'utf8').split(/\r?\n/).some(line => line.trim() === 'Status: open');
            } catch {
                return false;
            }
        }).length;
    } catch {
        return 0;
    }
}

export function message(root, pluginRoot = process.env.CLAUDE_PLUGIN_ROOT || HERE) {
    const current = version(pluginRoot);
    const set = options(root);
    const lines = [];
    const skill = bootstrap(pluginRoot);

    if (skill) {
        lines.push('<brigade>', skill, '</brigade>');
    }

    if (set?.legacy) {
        lines.push('A Brigade 1.x install is in this project: propose /brigade:brigade-migrate before any other work.');
    } else if (set?.entries.length > 0) {
        lines.push('Project options (.claude/brigade.json):', ...set.entries.map(([
            key,
            value
        ]) => `- ${key}: ${value}`));
    } else {
        lines.push('Brigade is not set up in this project: propose /brigade:brigade-init before any other work.');
    }

    const name = branch(root);

    if (name) {
        lines.push(`Branch: ${name}.`);

        const feature = featureLine(root, name);

        if (feature) {
            lines.push(feature);
        }
    }

    const audits = openAudits(root);

    if (audits > 0) {
        lines.push(`Open audits: ${audits} (.claude/context/audits/).`);
    }

    const rules = decisions(root);

    if (rules.length > 0) {
        lines.push('Team decisions (.claude/context/decisions.md):', ...rules);
    }

    let suffix = ' (not set up: run /brigade:brigade-init)';

    if (set?.legacy) {
        suffix = ' (1.x install: run /brigade:brigade-migrate)';
    } else if (set?.entries.length > 0) {
        suffix = '';
    }

    return {
        context: lines.join('\n'),
        banner: `${current ? `Brigade v${current}` : 'Brigade'}${suffix}`
    };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        let cwd;

        try {
            cwd = JSON.parse(readFileSync(0, 'utf8'))?.cwd;
        } catch {
            // No payload: the project dir is enough.
        }

        const { context, banner } = message(process.env.CLAUDE_PROJECT_DIR || cwd || process.cwd());

        process.stdout.write(JSON.stringify({
            hookSpecificOutput: {
                hookEventName: 'SessionStart',
                additionalContext: context
            },
            systemMessage: banner
        }));
    } catch {
        // Nothing to say rather than a failed session.
    }
}
