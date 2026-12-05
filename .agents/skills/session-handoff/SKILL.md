---
name: session-handoff
description: Update _ai/handoff.md, active _ai/tasks/stage-<N>.md, and docs/decisions.md when finishing a milestone or handing off work between AI models.
---

# Session Handoff Procedure

Use this workflow at the end of a work session or before switching to another AI model/tool:

1. **Review changes made in this session:**
   - Check `git status` and `git diff` so all recorded file paths and changes are accurate.
   - Note which verification commands were actually run (`pnpm typecheck`, `pnpm build`, tests) and their exact results.

2. **Update `_ai/handoff.md`:**
   - **Last Updated:** Date and brief context of the session.
   - **Completed:** Concrete files/features completed and verified.
   - **In Progress / Open Questions:** Any unfinished work or unconfirmed decisions waiting on the user.
   - **Next Recommended Step:** Clear starting point for the next model/session.

3. **Update `_ai/tasks/stage-<N>.md` and `_ai/journey.md`:**
   - Mark completed items in the active stage file inside `_ai/tasks/` without inventing unapproved scope.
   - Update stage statuses in `_ai/journey.md` if a macro stage finishes or starts.

4. **Update `docs/decisions.md` (only if applicable):**
   - Record any new technical or product decisions explicitly confirmed by the user during the session.
