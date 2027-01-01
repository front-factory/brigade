// Hooks module of the plugin: the engine loads it and calls register().
// It is meant to draw the progress of the current feature in a band above the prompt.
// It runs with no Node and no DOM, and import() is refused.

export function register(on) {
    on('ui.render', {
        component: 'AbovePrompt'
    }, ($, e, next) => next(e));
}
