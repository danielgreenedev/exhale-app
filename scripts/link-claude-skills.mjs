// Expose the repo's agent skills (.agents/skills, read by Codex) to Claude Code (.claude/skills).
// Creates one junction (Windows) or symlink (macOS/Linux) per skill. Safe to re-run.
// Usage: npm run skills:link
import { existsSync, lstatSync, mkdirSync, readdirSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const sourceDir = join(root, '.agents', 'skills');
const targetDir = join(root, '.claude', 'skills');

mkdirSync(targetDir, { recursive: true });

for (const name of readdirSync(sourceDir)) {
  const from = join(sourceDir, name);
  if (!existsSync(join(from, 'SKILL.md'))) continue;

  const to = join(targetDir, name);
  let present = false;
  try {
    lstatSync(to);
    present = true;
  } catch {
    // Not linked yet.
  }

  if (present) {
    console.log(`ok      ${name}`);
    continue;
  }

  // 'junction' needs no admin rights on Windows; other platforms ignore the type and create a symlink.
  symlinkSync(from, to, 'junction');
  console.log(`linked  ${name}`);
}
