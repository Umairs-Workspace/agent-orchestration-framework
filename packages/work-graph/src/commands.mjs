// Ordered package-owned contribution; core supplies the descriptor collaborators.
export function createWorkGraphContribution({ show, map, check, document, record }) {
  const commands = [show, map, check, document, record];
  const ids = ['work:controls-show', 'work:controls-map', 'work:controls-check', 'work:controls-document', 'work:controls-record'];
  if (commands.some((command, index) => command?.id !== ids[index])) throw new TypeError('Work-graph contribution requires all five package command descriptors.');
  return Object.freeze({ name: '@aof/work-graph', commands: Object.freeze(commands) });
}
