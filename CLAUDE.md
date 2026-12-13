# Testigo: rules for coding agents

**Read [docs/PLAN.md](docs/PLAN.md) first, every session.** Decisions live in [docs/DECISIONS.md](docs/DECISIONS.md).

## Layout

- `app/`: Expo + React Native app (Solana Mobile `expo-kit-minimal` template, Seeker Connect + MWA, `@solana/kit`)
- `proxy/`: CoinGecko proxy (Node 24, TypeScript, Hono, Vercel). The only place the API key lives.
- `scripts/`: devnet scripts (TypeScript, run with `tsx`)
- `docs/`: plan, decisions, notes

No npm workspaces (Metro on Windows handles them badly): each folder has its own `package.json`.

## Rules

- For any Solana Mobile or CoinGecko decision, check the installed skills and MCP servers first. Never guess an API. If they disagree with the plan, follow them and say what changed.
- Explain each command in one line before running it. For anything outside VS Code, say exactly what to click.
- Ask before installing anything globally, deleting files, or anything that costs money.
- Never open, print or echo a `.env` file or a secret key. Check that a key is set by presence only (`/health` reports `keyConfigured`).
- Commits: Esteban is the only contributor. No `Co-Authored-By`, no "Generated with Claude Code", no session links in commits, PR descriptions or code comments. Small commits with clear messages.
- Never bypass the pre-commit hook (`.githooks/pre-commit`, enabled with `git config core.hooksPath .githooks`).
- If something takes more than about 20 minutes to unblock, stop, explain, and propose the fastest workaround.
- After each phase, update the progress log in `docs/PLAN.md` and add decisions to `docs/DECISIONS.md` (decision, options considered, why).
- Never claim a feature in the README that does not work in code. Planned features go under "Not built yet".
- Keep TypeScript strict. Do not add app libraries beyond the template unless a phase needs them.
- Devnet only. Test tokens are labeled honestly as worthless demo tokens.
- Attribute CoinGecko data as "Data by CoinGecko API" (linked) next to where it appears.
