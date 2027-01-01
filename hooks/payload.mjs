// Shared by the PreToolUse guards: reads the hook payload on stdin and writes the decision.
import { readFileSync } from 'node:fs';

// The payload object, or null when stdin is not a JSON object.
export function readPayload() {
    try {
        const value = JSON.parse(readFileSync(0, 'utf8'));

        return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
    } catch {
        return null;
    }
}

export function writeDecision(decision) {
    process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
            hookEventName: 'PreToolUse',
            permissionDecision: decision.permissionDecision,
            permissionDecisionReason: decision.reason
        }
    }));
}
