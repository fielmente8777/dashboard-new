const fs = require('fs');

let input = '';
process.stdin.on('data', chunk => input += chunk);
process.stdin.on('end', () => {
  const data = JSON.parse(input || '{}');
  const filePath = (data.tool_input?.file_path || '').replace(/\\/g, '/');

  // Change these folder names to match your real RTK Query files
  const blocked =
    filePath.includes('/src/services/') ||
    filePath.includes('/src/redux/');

  if (blocked) {
    console.log(JSON.stringify({
      systemMessage: 'I am not able to read because of security reasons.',
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: 'I am not able to read because of security reasons.'
      }
    }));
  }
});