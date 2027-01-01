#!/usr/bin/env node
// Edit guard (PreToolUse on Edit, Write, MultiEdit and NotebookEdit): the main session (the sous-chef) never writes code.
// In the project it may only write the documentation (`README.md`, Markdown under `docs/` and `.claude/context/`),
// `.claude/settings.json` and `.claude/settings.local.json`: a settings change needs the user's own approval, which a
// subagent does not get. The permission prompt of Claude Code still applies.
// Reads the hook payload on stdin; `agent_id` is set only inside a subagent (`agent_type` is also set with `--agent`).
import { homedir, tmpdir } from 'node:os';
import {
    join, resolve, sep
} from 'node:path';
import { pathToFileURL } from 'node:url';
import { readPayload, writeDecision } from './payload.mjs';

const REASON = 'The sous-chef never writes code: brief brigade:commis instead.';
const fold = (path) => (process.platform === 'win32' ? path.toLowerCase() : path);

const inside = (path, folder) => {
    const target = fold(resolve(path));
    const base = fold(resolve(folder));

    return target === base || target.startsWith(base.endsWith(sep) ? base : base + sep);
};

export function decideEdit({ agentId, filePath, home, tmp, project }) {
    if (typeof agentId === 'string' && agentId !== '') {
        return null;
    }

    const hasPath = typeof filePath === 'string' && filePath !== '';

    // The project may itself live under tmp or ~/.claude: its files are never an exception.
    const inProject = hasPath && typeof project === 'string' && project !== '' && inside(filePath, project);

    const isSettings = inProject && [
        'settings.json',
        'settings.local.json'
    ].some((name) => fold(resolve(filePath)) === fold(resolve(project, '.claude', name)));

    const isDoc = inProject && (
        fold(resolve(filePath)) === fold(resolve(project, 'README.md'))
        || fold(resolve(filePath)).endsWith(fold('.md')) && [
            'docs',
            join('.claude', 'context')
        ].some((folder) => inside(filePath, join(project, folder)))
    );

    if (isSettings || isDoc) {
        return null;
    }

    if (hasPath && !inProject && (inside(filePath, join(home, '.claude')) || inside(filePath, tmp))) {
        return null;
    }

    return {
        permissionDecision: 'deny',
        reason: REASON
    };
}

// BRIGADE_EDIT_GUARD=off (personal, in .claude/settings.local.json) turns the guard off.
export function guardOff(env = process.env) {
    return env.BRIGADE_EDIT_GUARD === 'off';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && !guardOff()) {
    const payload = readPayload() ?? {};

    const decision = decideEdit({
        agentId: payload.agent_id,
        filePath: payload.tool_input?.file_path ?? payload.tool_input?.notebook_path,
        home: homedir(),
        tmp: tmpdir(),
        project: process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd()
    });

    if (decision) {
        writeDecision(decision);
    }
}
