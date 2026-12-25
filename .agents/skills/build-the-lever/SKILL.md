---
name: build-the-lever
description: >-
  Use before performing manual, multi-step, or potentially repeatable tasks in
  this project (such as asset/media processing, data seeding or imports, bulk
  transformations, build/verify routines, or sync chores) to first evaluate
  whether to write a reusable script instead of doing the work by hand.
---

# Build the Lever

Before performing a task manually, pause and ask: **"Could this need to be done again in the future?"**

If the answer is yes (or even likely), **build the lever first**: write a clean, reusable script to perform the work, then run that script to complete the task.

## When to Build a Script

Prefer writing a script when the task:
- Involves multiple steps, commands, or transformations that may be repeated later (e.g., processing media/assets, generating or syncing data, bulk edits, seeding, migrations, build/verification checks).
- Is error-prone when done manually (ordering dependencies, formatting, repetitive copy-paste).
- Closely resembles an existing script in the repo that can be generalized with arguments or flags.

Skip scripting only when the task is genuinely a trivial, one-off action where a script would add unnecessary overhead.

## Procedure

1. **Check for existing levers**: Look in `scripts/` and `package.json` (`"scripts"`) first to see if a helper already exists or can be extended rather than duplicated.
2. **Place and name clearly**:
   - Put reusable project scripts in `scripts/` at the repository root with a descriptive name (e.g., `scripts/process-media.sh`, `scripts/import-exercises.mjs`).
   - Wire frequently used scripts into `package.json` `"scripts"` when helpful.
3. **Make it reusable**:
   - Accept inputs via CLI arguments or environment variables instead of hardcoding one-off values.
   - Aim for idempotency so re-running the script is safe.
   - Include a brief usage comment or `--help` output, and fail fast with clear error messages if prerequisites are missing.
   - Stick to runtimes/tools already available in the project rather than adding heavy dependencies.
4. **Run and verify**:
   - Execute the script to perform the current task (don't leave an untested script behind).
   - Verify the resulting files or state match what was requested.
   - Mark executable scripts with `chmod +x` if invoked directly.
5. **Surface the lever**: Note the script path and how to invoke it in your final summary so future runs reuse it.
