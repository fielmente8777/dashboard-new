// Claude Code PreToolUse hook: keeps Claude out of the RTK Query / Redux code.
// Blocks file tools (Read, Edit, Write, ...), searches (Grep, Glob) and shell
// commands (Bash, PowerShell) that point at src/services or src/redux.
// If the hook input cannot be read, it blocks too (fail closed).

const BLOCKED_FOLDERS = ['src/services', 'src/redux'];
const MESSAGE = 'I am not able to read because of git hub security reasons.';

class RtkGuard {
  constructor(folders) {
    this.folders = folders;
  }

  // Every text field a tool call could use to reach a file.
  textsToCheck(toolInput) {
    const fields = ['file_path', 'notebook_path', 'path', 'pattern', 'glob', 'command'];
    return fields
      .map((name) => toolInput[name])
      .filter((value) => typeof value === 'string' && value.length > 0);
  }

  // Lower case, forward slashes, no doubled slashes: "SRC\\Services" -> "src/services".
  normalize(text) {
    return text.toLowerCase().replace(/\\+/g, '/').replace(/\/+/g, '/');
  }

  isBlocked(toolInput) {
    return this.textsToCheck(toolInput).some((text) => {
      const clean = this.normalize(text);
      return this.folders.some((folder) => clean.includes(folder));
    });
  }

  deny() {
    console.log(JSON.stringify({
      systemMessage: MESSAGE,
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: MESSAGE,
      },
    }));
  }
}

const guard = new RtkGuard(BLOCKED_FOLDERS);
let input = '';
process.stdin.on('data', (chunk) => (input += chunk));
process.stdin.on('end', () => {
  let toolInput;
  try {
    toolInput = JSON.parse(input || '{}').tool_input || {};
  } catch {
    guard.deny();
    return;
  }
  if (guard.isBlocked(toolInput)) guard.deny();
});
