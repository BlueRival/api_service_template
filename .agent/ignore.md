# AI Agent Ignore List

The following files and directories should be ignored by AI agents to optimize context window usage and prevent indexing
of non-essential files.

## Patterns

### Standard build/dependencies

- `node_modules`
- `dist`
- `package-lock.json`
- `.git`
- `.DS_Store`

### IDE/Tooling config

- `.idea`
- `.vscode`
- `.husky`
- `.github`
- `.env`
- `*.log`
- `coverage`
