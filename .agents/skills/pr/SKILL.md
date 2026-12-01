---
name: pr
description: "Use whenever creating, opening, or updating a pull request (\"create PR\", \"open PR\", \"make a PR\", \"gh pr create\", \"gh pr edit\"), or when writing or rewriting a PR title or body. Load before running any PR command."
metadata:
  credits:
    skill: show-me
    author: Dex Horthy
    organisation: Humanlayer
    url: "https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md"
---

Use this template for writing the PR body:

```markdown
## Summary

<diagram, diff-sketch, or tree>

## Evidence

- **Before:** <screenshot/output/failing test run>
  **After:** <screenshot/output/passing test run>

## Data Schema Changes

<only when stored data, backup format, or analytics events change; see AGENTS.md>

## Merge Risk

**Merge risk: <low|medium|high>**

**Alignment:** <poor ⚠️ | decent 👀 | good ✅>
<gaps that raise risk, bullets>

**Impact:** <large ⚠️ | medium 👀 | small ✅>
<gaps that raise risk, bullets>

**Verification:** <poor ⚠️ | decent 👀 | good ✅>
<gaps that raise risk, bullets>

**Rollback cost:** <high ⚠️ | medium 👀 | low ✅>
<gaps that raise risk, bullets>

**Error detection:** <poor ⚠️ | decent 👀 | good ✅ | N/A ✅>
<gaps that raise risk, bullets>
```

## Sections

Skip all preambles and keep prose brief. Use the user's domain language from `GLOSSARY.md`.

### Summary

Pick the smallest view that makes the key point clear.

- Show logic or an algorithm as pseudocode:

```text
on(save)
  if content is unchanged
    return cached result
  write new content
  return fresh result
```

- Show runtime control flow as a call tree:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

- Show UI structure as a component tree, including state and module boundaries that matter:

```text
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

- Show file responsibility or a broad refactor as a shallow file tree:

```text
src/
├── commands/       # parses user actions
├── sessions/       # owns session state
└── transport/      # sends API requests
```

- Show component interaction, control flow, or data flow with Mermaid:

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Daemon
    User->>UI: choose command
    UI->>Daemon: send expanded prompt
    Daemon-->>UI: stream result
```

- Use `diff` when the point is what changes and the surrounding shape already exists. Match the diff shape to the topic.

For a component change:

```diff
 <SessionPage>
   useSessionEvents()
   <SessionToolbar>
+    <RunSkillButton />
   <SessionTimeline>
+    <SkillResultCard />
```

For a file-layout change:

```diff
 src/
 ├── commands/
+│   └── show-me.ts       # expands the slash command
 ├── sessions/
-└── transport.ts
+└── transport/
+    ├── client.ts
+    └── stream.ts
```

For a call-tree or call-stack change:

```diff
 submitForm
   createSession
     persistPrompt
+    expandSkillMention
     launchAgent
-  navigateToSession
+  navigateToSession
+    subscribeToEvents
```

For a state or control-flow change:

```diff
 on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write new content
+  invalidate cache
```

- Show the whole block when most of it is new, when omitted context would hide ownership or order, or when the user needs a copyable target shape:

```ts
function expandSkill(command: string): string {
  const skillName = command.slice(1);
  return `use the ${skillName} skill`;
}
```

#### Guidance

Place each visual next to the short text it supports. Keep only the calls, files, props, states, and boundaries needed to answer the user's current question or the options to resolve the current discussion point.

You may use one of these, you may use several, it is unlikely you will use all of them. Use your judgement and don't overwhelm the user.

### Evidence

Concrete evidence that the change works. Show a before and after.

Screenshots are S-tier. Visual change: screenshot required, video too when motion. See [pr-proof skill](../pr-proof/SKILL.md).

Execution-based evidence is A-tier. Test results, console output. Show the exact test that now fails and passes, using pseudocode.

### Data Schema Changes

Required when the PR changes stored data, the backup export or import format, or analytics events. Start with `⚠️ Needs human review`. Per change: a `diff` of the type or schema, then what old data and older app versions do with it. Omit the section when nothing changes. A human approves it before merge.

### Merge Risk

Rate each category, then give one overall risk: low, medium, or high. Under each verdict list only the gaps that raise risk. Bullets, short, link relevant files. Add no bullets under a ✅ verdict that has no gaps.

Categories, with what "low risk" means:

- **Alignment (poor ⚠️ / decent 👀 / good ✅):** Code matches the description and the source issue, when present. Behavior assumptions and drive-bys are documented.
- **Impact (large ⚠️ / medium 👀 / small ✅):** Scope is contained and away from sensitive code paths.
  - Consider blast radius: the potential impact or scope of the changes. Consider all possibilities. Examples: layout shift, breakages for consumers, mobile responsiveness.
  - Sensitive areas carry outsized risk regardless of diff size: auth, permissions, payments, PII, secrets, data migrations, dependency bumps, infra and config changes. Flag any that are touched. Call out anything that widens access, weakens validation, or logs sensitive data.
- **Verification (poor ⚠️ / decent 👀 / good ✅):** Behavior is verified, where applicable.
  - Changes to the user experience **need** end-to-end proof as screenshots or recordings. See [Evidence](#evidence).
  - Changes that could meaningfully affect performance **need** profiling.
  - Prefer before-and-after evidence to standalone proof. Missing coverage is a failure.
  - Edge cases are tested, or documented when they are not. When only documentation exists, review the code closely and link the user to it.
- **Rollback cost (high ⚠️ / medium 👀 / low ✅):** The change is reversible once merged. Think one-way vs. two-way doors. You can walk back through two-way doors, not one-way doors. Destructive actions and hard-to-reverse decisions are one-way doors.
- **Error detection (poor ⚠️ / decent 👀 / good ✅ / N/A ✅):** Critical flows are monitored. If this breaks in production, someone finds out before users report it. Look for swallowed errors or fallbacks that hide breakage.

#### Overall risk

Score each verdict: ⚠️ = 3, 👀 = 2, ✅ = 1. Weights:

| Category | Weight |
| --- | --- |
| Impact | 2 |
| Verification | 2 |
| Rollback cost | 1.5 |
| Error detection | 1 |
| Alignment | 1 |

Score = Σ(score × weight) / Σ(weights).

- low: below 1.5
- medium: 1.5 to below 2.25
- high: 2.25 or above

Keep the numerical score and its calculation out of the PR body.
