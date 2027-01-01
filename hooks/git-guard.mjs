#!/usr/bin/env node
// Git guard (PreToolUse on Bash): only `brigade:aboyeur` writes to git.
// Reads the hook payload on stdin; role rights apply only inside a subagent (`agent_id` present): `agent_type` alone,
// which `claude --agent` sets on the session itself, counts as the main session (see audit Q1).
// A write is judged on the branch of the folder it targets (`git -C`, `cd`); a folder that cannot be read is asked.
import { statSync } from 'node:fs';
import {
    isAbsolute, resolve, sep
} from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, projectOptions } from './options.mjs';
import { readPayload, writeDecision } from './payload.mjs';

const words = (list) => new Set(list.split(' '));

const READ = words('status diff log show blame rev-parse ls-files ls-tree grep describe shortlog cat-file merge-base rev-list for-each-ref show-ref ls-remote fetch check-ignore check-attr check-ref-format diff-tree diff-index diff-files name-rev cherry range-diff whatchanged help version var count-objects verify-commit verify-tag merge-tree show-branch annotate fsck verify-pack show-index');
const ASK = words('push merge rebase');
const ON_PROTECTED = words('commit cherry-pick revert am pull reset rm');

// The git role: the plugin reports the scoped name, the bare name is a fallback.
const GIT_AGENTS = new Set([
    'brigade:aboyeur',
    'aboyeur'
]);

// Known safe writes for aboyeur; any other write subcommand (aliases included) is asked.
const SAFE = new Set([
    ...ON_PROTECTED,
    ...words('add restore switch checkout branch tag stash mv init clone submodule notes worktree')
]);

// Known writes that the checks of `writes()` and `decide()` do not handle one by one: aboyeur is asked.
const WRITE = words('update-ref update-index read-tree write-tree commit-tree hash-object apply replace prune prune-packed pack-refs repack gc fast-import unpack-objects index-pack checkout-index mktag mktree merge-file sparse-checkout maintenance bisect rerere filter-branch clean format-patch citool gui');

// Subcommands whose read or write depends on their arguments.
const FORMS = words('branch tag remote reflog worktree stash config symbolic-ref');

// An unknown subcommand is not known to write: only aboyeur treats it as a write.
const known = (sub) => READ.has(sub) || SAFE.has(sub) || ASK.has(sub) || WRITE.has(sub) || FORMS.has(sub);

const RANK = {
    allow: 0,
    ask: 1,
    deny: 2
};

// Quoted text (commit messages) must not be read as commands: each string becomes `"<index>"` in `code`,
// and is kept in `quoted` to read the folder paths back.
function strip(command) {
    const quoted = [];
    const code = command.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, (text) => `"${quoted.push(text) - 1}"`);

    return {
        code,
        quoted
    };
}

// The path a shell word stands for, or null when it is only known at run time (variable, glob, `~`, escape...).
function literalPath(word, quoted) {
    if (word.startsWith('~') || /[$`*?[\]{}\\<>"']/.test(word.replace(/"\d+"/g, ''))) {
        return null;
    }

    let known = true;

    const path = word.replace(/"(\d+)"/g, (_, index) => {
        const text = quoted[index];
        const inner = text.slice(1, -1);

        if (text.startsWith('\'')) {
            return inner;
        }

        known &&= !/[$`]/.test(inner);

        return inner.replace(/\\([\\"])/g, '$1');
    });

    return known ? path : null;
}

// Git Bash writes `C:/x` as `/c/x`; its other `/` paths (`/tmp`...) cannot be mapped on Windows.
function nativePath(path) {
    if (process.platform !== 'win32' || !path.startsWith('/') || path.startsWith('//')) {
        return path;
    }

    const drive = path.match(/^\/([A-Za-z])(\/.*)?$/);

    return drive ? `${drive[1].toUpperCase()}:${drive[2] ?? '/'}` : null;
}

// The folder reached from `base` (null: unknown) through `path`, or null when it cannot be determined.
function enter(base, path, exists) {
    const target = path === null ? null : nativePath(path);

    if (target === null || (base === null && !isAbsolute(target))) {
        return null;
    }

    const dir = resolve(base ?? sep, target);

    return exists(dir) ? dir : null;
}

const UNKNOWN = {
    sub: '?',
    rest: '',
    dir: null
};
const MAX_DEPTH = 3;

const VALUED_OPTIONS = new Set([
    '-C',
    '-c',
    '--git-dir',
    '--work-tree',
    '--namespace',
    '--super-prefix',
    '--config-env'
]);
const SHELL_ARG = '("(?:[^"\\\\]|\\\\.)*"|\'[^\']*\'|[^;&|\\n]+)';

// Heredoc bodies are data, not commands: cut them out before any parsing.
// An unquoted delimiter (`<<EOF`) still runs `$(...)` and backticks in its body: those bodies are returned apart.
// Only `<<` in code counts: not in quotes, not in `$((...))`, but yes in a `$(...)` inside double quotes.
function heredocs(command) {
    const bodies = [];
    const pending = [];

    const stack = [
        {
            kind: 'code',
            depth: 0
        }
    ];
    let text = '';

    for (let i = 0; i < command.length; i++) {
        const char = command[i];
        const top = stack[stack.length - 1];

        text += char;

        if (char === '\n' && pending.length > 0) {
            let at = i + 1;

            for (const { dash, quote, word } of pending) {
                const body = [];

                while (at < command.length) {
                    const end = command.indexOf('\n', at) === -1 ? command.length : command.indexOf('\n', at);
                    const line = command.slice(at, end);

                    at = end + 1;

                    if ((dash ? line.replace(/^\t+/, '') : line) === word) {
                        break;
                    }

                    body.push(line);
                }

                if (!quote) {
                    bodies.push(body.join('\n'));
                }
            }

            pending.length = 0;
            i = at - 1;
        } else if (char === '\\' && top.kind !== 'arith') {
            text += command[i + 1] ?? '';
            i++;
        } else if (top.kind === 'arith') {
            top.depth += char === '(' ? 1 : char === ')' ? -1 : 0;

            if (top.depth === 0) {
                stack.pop();
            }
        } else if (char === '$' && command[i + 1] === '(') {
            const arith = command[i + 2] === '(';

            stack.push({
                kind: arith ? 'arith' : 'code',
                depth: arith ? 2 : 1
            });

            text += arith ? '((' : '(';
            i += arith ? 2 : 1;
        } else if (top.kind === 'dq') {
            if (char === '"') {
                stack.pop();
            }
        } else if (char === '"') {
            stack.push({
                kind: 'dq'
            });
        } else if (char === '\'') {
            const end = command.indexOf('\'', i + 1) === -1 ? command.length - 1 : command.indexOf('\'', i + 1);

            text += command.slice(i + 1, end + 1);
            i = end;
        } else if (char === '(') {
            top.depth++;
        } else if (char === ')') {
            top.depth--;

            if (top.depth === 0 && stack.length > 1) {
                stack.pop();
            }
        } else if (char === '<' && command[i + 1] === '<' && command[i - 1] !== '<' && command[i + 2] !== '<') {
            const [
                , dash,
                quote,
                word
            ] = command.slice(i + 2).match(/^(-?)[ \t]*(["']?)([\w-]+)\2/) ?? [];

            if (word) {
                pending.push({
                    dash,
                    quote,
                    word
                });
            }

            text += '<';
            i++;
        }
    }

    return {
        text,
        bodies
    };
}

// Text run by `$(...)` and backticks, taken before strip() blanks quotes.
function substitutions(command) {
    const texts = [];
    const bare = command.replace(/'[^']*'/g, '\'\'');

    for (let at = bare.indexOf('$('); at !== -1; at = bare.indexOf('$(', at + 2)) {
        let depth = 1;
        let end = at + 2;

        for (; end < bare.length && depth > 0; end++) {
            depth += bare[end] === '(' ? 1 : bare[end] === ')' ? -1 : 0;
        }

        texts.push(bare.slice(at + 2, depth === 0 ? end - 1 : end));
    }

    for (const [
        , inner
    ] of bare.matchAll(/`([^`]*)`/g)) {
        texts.push(inner);
    }

    return texts;
}

// Text run by `$(...)`, backticks, `sh -c` and `eval`, taken before strip() blanks quotes.
function nestedTexts(command) {
    const texts = substitutions(command);
    const unquote = (arg) => (/^["']/.test(arg) ? arg.slice(1, -1).replace(/\\"/g, '"') : arg);

    for (const [
        , arg
    ] of command.matchAll(new RegExp(`\\b(?:(?:ba|z|da)?sh\\s+(?:-\\w+\\s+)*-\\w*c|eval)\\s+${SHELL_ARG}`, 'g'))) {
        texts.push(unquote(arg));
    }

    return texts;
}

// Skips the global options (`-C <path>`, `-c k=v`, `--no-pager`...) to find the subcommand.
function parseGit(text) {
    const tokens = text.trim().split(/\s+/).filter(Boolean);
    const moves = [];
    let elsewhere = false;
    let i = 0;

    while (i < tokens.length && tokens[i].startsWith('-')) {
        if (tokens[i] === '-C') {
            moves.push(tokens[i + 1] ?? '');
        }

        elsewhere ||= /^--(git-dir|work-tree)(=|$)/.test(tokens[i]);
        i += VALUED_OPTIONS.has(tokens[i]) ? 2 : 1;
    }

    // A subcommand built at run time (`$(...)`, `$SUB`, backticks) or quoted (blanked by strip()) cannot be analysed.
    if (/^[$`"]/.test(tokens[i] ?? '')) {
        return UNKNOWN;
    }

    if (!/^[\w-]+$/.test(tokens[i] ?? '')) {
        return null;
    }

    return {
        sub: tokens[i],
        rest: tokens.slice(i + 1).join(' ').replace(/"\d+"/g, '""'),
        moves,
        elsewhere
    };
}

// Grouping, keywords and wrapper commands that may come before `git` in a segment.
const LEADING = /^(?:[(!]|\{(?=\s)|(?:then|else|elif|do|if|while|until)\b|env\s+(?:(?:-u\s+\S+|-\S+|\w+=\S+)\s+)*|(?:command|exec|time|nohup|nice|sudo)\s+(?:(?:-n\s+\d+|-\S+)\s+)*|timeout\s+(?:(?:-[ks]\s+\S+|--(?:kill-after|signal)\s+\S+|-\S+)\s+)*\d[\w.]*\s+|stdbuf\s+(?:(?:-[ioe]\s+\S+|-\S+)\s+)*|\w+=\S+\s+)\s*/;

function unwrap(segment) {
    let text = segment.trim();

    for (let rest = text.replace(LEADING, ''); rest !== text; rest = text.replace(LEADING, '')) {
        text = rest;
    }

    return text;
}

function gitSegment(segment) {
    return unwrap(segment).match(/^(?:xargs\s+(?:\S+\s+)*?)?(?:\S*\/)?git(?:\s+(.*))?$/);
}

// `cd`, `pushd` and `popd`, behind the words that may precede a command.
const CHANGES_FOLDER = /^(?:builtin\s+|\\)?(?:cd|pushd|popd)(?:\s|$)/;

// The git commands of the code, each with the folder it runs in (`dir`, null when unknown).
// Only a plain `cd <dir>`, outside any subshell or pipe, chained by `&&`, `;` or a newline is followed.
function directCommands(code, quoted, { start, depth, exists }) {
    // A substitution given as a folder would be split apart: keep it as a variable. It is still scanned as nested text.
    const text = code.replace(/((?:^|\s)(?:-C|cd)\s+[^\s;&|()`$]*)(?:\$\((?:[^()]|\([^()]*\))*\)|`[^`]*`)/g, '$1$$_');
    const parts = text.split(/(&&|\|\||;|\||\n|[()]|(?<![>&<])&(?![>&]))/);

    const commands = [];
    let dir = start;
    let moved = false;
    // `GIT_DIR=...` overrides any folder; a `cd` after `&&` may not have run once the chain ends.
    let redirected = false;
    let conditional = false;
    let parens = 0;
    let before = [];

    for (let i = 0; i < parts.length; i += 2) {
        const segment = parts[i].trim();
        const after = parts[i + 1];

        if (segment !== '') {
            if (conditional && (before.includes(';') || before[0] === '\n')) {
                dir = null;
                conditional = false;
            }

            // `cd x && a & b`: the chain holding the `cd` ran in the background, not in this shell.
            if (moved && before.includes('&')) {
                dir = null;
            }

            const command = unwrap(segment);
            const unquoted = command.replace(/"(\d+)"/g, (_, index) => quoted[index]);

            redirected ||= /(^|\s)GIT_(DIR|WORK_TREE)=/.test(segment);

            if (CHANGES_FOLDER.test(command) || /^eval\s[\s\S]*\b(cd|pushd|popd)\b/.test(unquoted)) {
                const [
                    , word
                ] = segment.match(/^cd\s+([^-\s]\S*)$/) ?? [];

                const followed = word !== undefined && depth === 0 && parens === 0
                    && !before.some((separator) => /^(\|\||\||&|\))$/.test(separator))
                    && [
                        undefined,
                        '&&',
                        ';',
                        '\n'
                    ].includes(after);

                dir = followed ? enter(dir, literalPath(word, quoted), exists) : null;
                conditional ||= before.includes('&&');
                moved = true;
            }

            const match = gitSegment(segment);
            const git = match && parseGit(match[1] ?? '');

            if (git) {
                const target = (git.moves ?? []).reduce((base, move) => enter(base, literalPath(move, quoted), exists), dir);

                commands.push({
                    ...git,
                    dir: redirected || git.elsewhere ? null : target
                });
            }

            before = [];
        }

        if (after !== undefined) {
            before.push(after);
            parens = Math.max(0, parens + (after === '(' ? 1 : after === ')' ? -1 : 0));
        }
    }

    return {
        commands,
        moved: moved || redirected
    };
}

function gitCommands(command, folder, depth = 0) {
    if (depth > MAX_DEPTH) {
        return /\bgit\b/.test(command) ? [
            UNKNOWN
        ] : [];
    }

    const { text, bodies } = heredocs(command);

    const { code, quoted } = strip(text);

    const direct = directCommands(code, quoted, {
        ...folder,
        depth
    });

    // Where a nested command runs is not tracked: unknown once the outer command changes folder.
    const inner = {
        ...folder,
        start: direct.moved ? null : folder.start
    };

    const nested = [
        ...nestedTexts(text),
        ...bodies.flatMap(substitutions)
    ].flatMap((nestedText) => gitCommands(nestedText, inner, depth + 1));

    return [
        ...direct.commands,
        ...nested
    ];
}

// `git config`: a read is a listing, a `--get*` or a single key. Anything else, or anything unclear, is a write.
function configWrites(rest) {
    const tokens = rest.split(/\s+/).filter(Boolean);

    const valued = new Set([
        '--file',
        '-f',
        '--blob',
        '--type',
        '--default'
    ]);
    const positional = [];

    for (let i = 0; i < tokens.length; i++) {
        if (valued.has(tokens[i])) {
            i++;
        } else if (!tokens[i].startsWith('-')) {
            positional.push(tokens[i]);
        }
    }

    if (tokens.some((token) => /^(--unset(-all)?|--add|--replace-all|--edit|-e|--rename-section|--remove-section)$/.test(token))
        || /^(set|unset|edit|rename-section|remove-section)$/.test(positional[0] ?? '')) {
        return true;
    }

    if (tokens.some((token) => /^(--get[\w-]*|--list|-l)$/.test(token)) || /^(get|list)$/.test(positional[0] ?? '')) {
        return false;
    }

    return positional.length !== 1;
}

// `git symbolic-ref`: reading one name; two names (set) or a delete is a write.
function symbolicRefWrites(rest) {
    const tokens = rest.split(/\s+/).filter(Boolean);

    return tokens.some((token) => token.startsWith('-') && !/^(-q|--quiet|--short|--recurse|--no-recurse)$/.test(token))
        || tokens.filter((token) => !token.startsWith('-')).length !== 1;
}

// True when `rest` holds one of the flags (a regex source), as a whole word.
const flag = (rest, names, end = '\\s|$') => new RegExp(`(^|\\s)(${names})(${end})`).test(rest);

// `rest` without the separate-token value of `--sort <key>` / `--format <fmt>`, which is not a name.
const withoutListValues = (rest) => rest.replace(/(^|\s)--(sort|format)\s+\S+/g, '$1');

// Subcommands read when their arguments match; any other form is a write.
const READ_FORMS = {
    reflog: /^(?!(expire|delete)\b)/,
    remote: /^((-v|--verbose)?\s*$|(get-url|show)\b)/,
    worktree: /^list\b/,
    stash: /^(list|show)\b/
};

// `git branch`, `tag`, `remote`... only read when listing: no mutating flag, no name to create.
function writes({ sub, rest, shell }, agent) {
    if (shell) {
        return true;
    }

    if (READ.has(sub)) {
        return false;
    }

    if (sub !== '?' && !known(sub)) {
        return GIT_AGENTS.has(agent);
    }

    if (sub === 'branch') {
        if (flag(rest, '-\\w*[dDmMcCuft]\\w*|--delete|--move|--copy|--force|--track|--set-upstream-to|--unset-upstream|--edit-description', '\\s|=|$')) {
            return true;
        }

        return !flag(rest, '-l|-a|-r|-v+|--list|--all|--remotes|--verbose|--show-current|--contains|--merged|--no-merged|--points-at') && /(^|\s)[^-\s]/.test(withoutListValues(rest));
    }

    if (sub === 'tag') {
        if (flag(rest, '-\\w*[dasfumF]\\w*|--delete|--annotate|--sign|--force|--local-user|--message|--file')) {
            return true;
        }

        return !flag(rest, '-l|-n\\d*|--list|--contains|--points-at|--merged|--no-merged') && /(^|\s)[^-\s]/.test(withoutListValues(rest));
    }

    if (Object.hasOwn(READ_FORMS, sub)) {
        return !READ_FORMS[sub].test(rest);
    }

    if (sub === 'config') {
        return configWrites(rest);
    }

    if (sub === 'symbolic-ref') {
        return symbolicRefWrites(rest);
    }

    return true;
}

// Commands that cannot be undone: always denied.
function irreversible({ sub, rest }) {
    return (sub === 'reset' && /--hard/.test(rest))
        || (sub === 'push' && /(^|\s)(--force|--force-with-lease|-f)\b/.test(rest))
        || (sub === 'clean' && /(^|\s)-\w*f/.test(rest))
        // Commands that delete refs or history for good.
        || (sub === 'update-ref' && /(^|\s)-d\b/.test(rest))
        || sub === 'filter-branch'
        || (sub === 'reflog' && /^(expire|delete)\b/.test(rest))
        || (sub === 'gc' && /--prune/.test(rest));
}

// Commands that discard work or delete a ref, but can be recovered: the user confirms.
function discards({ sub, rest }) {
    return (sub === 'branch' && /(^|\s)-D\b/.test(rest))
        // Commands that destroy uncommitted work.
        || (sub === 'checkout' && flag(rest, '--|-f|--force|\\.'))
        || (sub === 'restore' && (!flag(rest, '--staged|-S') || flag(rest, '--worktree|-W')))
        || (sub === 'switch' && flag(rest, '--discard-changes|-f|--force'))
        || (sub === 'stash' && /^(drop|clear)\b/.test(rest))
        || (sub === 'tag' && flag(rest, '-\\w*d\\w*|--delete'))
        || (sub === 'worktree' && (/^prune\b/.test(rest) || (/^remove\b/.test(rest) && flag(rest, '-f|--force'))));
}

// Branches the next commands may write on after a `switch` or `checkout`: the created branch, otherwise null (unknown).
// A plain `switch` or `checkout <x>` is not followed (`x` may be a file), and a name that cannot be read (`$VAR`, `-`...) is unknown too.
function branchesAfter({ sub, rest }, branches) {
    if (sub !== 'switch' && sub !== 'checkout') {
        return branches;
    }

    const tokens = rest.split(/\s+/).filter(Boolean);
    const create = tokens.findIndex((token) => (sub === 'switch' ? /^(-[cC]|--(force-)?create|--orphan)$/ : /^(-[bB]|--orphan)$/).test(token));
    const name = tokens[create + 1] ?? '';

    return create === -1 || /^$|^-|[$`"'*?[\\]/.test(name) ? null : [
        name
    ];
}

// A plain alias is judged as the command it stands for (one level, no loop); a shell alias cannot be analysed.
function resolveAlias(git, aliasOf) {
    if (git.sub === '?' || known(git.sub)) {
        return git;
    }

    const value = aliasOf(git.sub);

    if (value === null || value === undefined) {
        return git;
    }

    if (value.startsWith('!')) {
        return {
            ...git,
            shell: true
        };
    }

    const resolved = parseGit(`${value} ${git.rest}`) ?? UNKNOWN;

    // An alias of an alias is not followed: it cannot be analysed.
    if (resolved.sub !== '?' && !known(resolved.sub) && (aliasOf(resolved.sub) ?? null) !== null) {
        return UNKNOWN;
    }

    // A folder set by the alias itself is not followed.
    return {
        ...resolved,
        dir: resolved.moves?.length > 0 || resolved.elsewhere ? null : git.dir
    };
}

// `branch` is the branch of `cwd`; `branchOf` gives the one of any other folder, `repoOf` the worktree it belongs to.
export function decide({ command, agent, branch: initial, protectedBranches, aliasOf = () => null, cwd = '.', branchOf = () => null, repoOf = (dir) => dir, exists = () => true }) {
    let decision = {
        permissionDecision: 'allow',
        reason: ''
    };

    const raise = (permissionDecision, reason) => {
        if (RANK[permissionDecision] > RANK[decision.permissionDecision] || decision.reason === '') {
            decision = {
                permissionDecision,
                reason
            };
        }
    };

    const start = resolve(cwd);

    const found = gitCommands(command, {
        start,
        exists
    })
        .map((git) => resolveAlias(git, aliasOf))
        .filter((git) => writes(git, agent));

    if (found.length === 0) {
        return null;
    }

    const cache = new Map();

    const cached = (kind, dir, read) => {
        const key = `${kind}:${dir}`;

        if (!cache.has(key)) {
            cache.set(key, read(dir));
        }

        return cache.get(key);
    };

    // The commands run in order: a `switch` changes the branch the next ones write on, in its own worktree.
    const switched = new Map();
    // A switch in an unknown folder may have changed any of them.
    let lost = false;

    const branchesIn = (dir) => {
        const worktree = switched.size > 0 ? cached('repo', dir, repoOf) : null;

        if (switched.has(worktree)) {
            return switched.get(worktree);
        }

        if (lost) {
            return null;
        }

        return [
            dir === start && initial !== undefined ? initial : cached('branch', dir, branchOf)
        ];
    };

    for (const git of found) {
        const switching = git.sub === 'switch' || git.sub === 'checkout';
        // Only a write of aboyeur on a protected branch depends on the branch: no lookup otherwise.
        const needed = git.dir !== null && GIT_AGENTS.has(agent) && ON_PROTECTED.has(git.sub);
        const here = needed ? branchesIn(git.dir) : null;
        const hit = here?.find((name) => protectedBranches?.includes(name));

        if (switching && git.dir === null) {
            lost = true;
            switched.clear();
        } else if (switching) {
            switched.set(cached('repo', git.dir, repoOf), branchesAfter(git, null));
        }

        if (git.shell) {
            raise('ask', 'Shell alias, cannot be analysed: confirm.');
        } else if (!GIT_AGENTS.has(agent)) {
            raise('deny', 'Only brigade:aboyeur writes to git: delegate to it, after the user\'s go.');
        } else if (irreversible(git)) {
            raise('deny', `git ${git.sub}: irreversible command, not allowed.`);
        } else if (discards(git)) {
            raise('ask', `git ${git.sub}: discards work or deletes a ref, confirm.`);
        } else if (git.sub === '?') {
            raise('ask', 'Nested git command that cannot be analysed: confirm.');
        } else if (ASK.has(git.sub)) {
            raise('ask', `git ${git.sub} always needs the user's confirmation.`);
        } else if ((git.sub === 'tag' || git.sub === 'branch') && flag(git.rest, '-\\w*f\\w*|--force')) {
            raise('ask', `git ${git.sub} --force moves an existing ${git.sub}: confirm.`);
        } else if (ON_PROTECTED.has(git.sub) && protectedBranches === null) {
            raise('ask', 'Protected branches unknown (none in .claude/brigade.json and none detected): confirm.');
        } else if (ON_PROTECTED.has(git.sub) && git.dir === null) {
            raise('ask', 'Target folder cannot be analysed: confirm.');
        } else if (ON_PROTECTED.has(git.sub) && here === null) {
            raise('ask', 'Branch unknown after a switch or checkout that cannot be analysed: confirm.');
        } else if (ON_PROTECTED.has(git.sub) && hit !== undefined) {
            raise('ask', `"${hit}" is a protected branch: confirm before writing on it.`);
        } else if (!SAFE.has(git.sub)) {
            raise('ask', `git ${git.sub}: not in the known safe list, confirm.`);
        } else {
            raise('allow', 'aboyeur: git write on an unprotected branch.');
        }
    }

    return decision;
}

function currentBranch(cwd) {
    try {
        return git(cwd, [
            'symbolic-ref',
            '--short',
            'HEAD'
        ]);
    } catch {
        return '';
    }
}

// The root of the worktree holding `dir`, or `dir` itself outside a repo.
function worktreeRoot(dir) {
    try {
        return git(dir, [
            'rev-parse',
            '--show-toplevel'
        ]);
    } catch {
        return dir;
    }
}

function isFolder(path) {
    try {
        return statSync(path).isDirectory();
    } catch {
        return false;
    }
}

// The value of `alias.<name>`, or null when there is none.
function aliasValue(cwd, name) {
    if (!/^[\w-]+$/.test(name)) {
        return null;
    }

    try {
        return git(cwd, [
            'config',
            '--get',
            `alias.${name}`
        ]);
    } catch {
        return null;
    }
}

// The protected branches: the default and the reference branch of the project options (.claude/brigade.json over the
// detected ones). `null` when they are unknown (1.x manifest, nothing found): the guard asks.
// BRIGADE_UNPROTECT_REFERENCE_BRANCH=1 (personal, in .claude/settings.local.json) lifts the reference branch only.
export function protectedBranches(root, env = process.env) {
    const { source, values } = projectOptions(root);

    if (source === 'legacy') {
        return null;
    }

    const lifted = env.BRIGADE_UNPROTECT_REFERENCE_BRANCH === '1';

    const names = [
        ...new Set([
            values.defaultBranch,
            lifted ? null : values.baseBranch
        ].filter(Boolean))
    ];

    return names.length > 0 ? names : null;
}

// BRIGADE_GIT_GUARD=off (personal, in .claude/settings.local.json) turns the guard off: only the permissions of Claude Code apply.
// The deny rules of settings.json (reset --hard, force push, clean -f) still apply.
export function guardOff(env = process.env) {
    return env.BRIGADE_GIT_GUARD === 'off';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && !guardOff()) {
    const parsed = readPayload();
    const valid = parsed !== null;
    const input = valid ? parsed : {};
    const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

    // An unreadable payload must not crash the hook (exit 1 lets the command through).
    const decision = valid
        ? decide({
            command: input.tool_input?.command ?? '',
            agent: input.agent_id ? (input.agent_type ?? '') : '',
            cwd: input.cwd || root,
            branchOf: currentBranch,
            repoOf: worktreeRoot,
            exists: isFolder,
            // The project options cost several git calls: only read them for a command that mentions git.
            protectedBranches: /\bgit\b/.test(input.tool_input?.command ?? '') ? protectedBranches(root) : null,
            aliasOf: (name) => aliasValue(input.cwd || root, name)
        })
        : {
            permissionDecision: 'ask',
            reason: 'Hook payload unreadable: confirm.'
        };

    if (decision) {
        writeDecision(decision);
    }
}
