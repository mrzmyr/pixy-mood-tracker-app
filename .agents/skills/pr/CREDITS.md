# Credits

The **Summary** section's menu of visuals (pseudocode, call trees, component trees, file trees, Mermaid, diffs) and its placement guidance come from [Dex Horthy](https://github.com/dexhorthy)'s [`show-me`](https://github.com/humanlayer/humanlayer) skill, reproduced almost word for word and aimed at a diff instead of a live conversation. `pr` does not depend on `show-me` as a skill (it isn't part of this repo, and a hard dependency would break standalone installs), so the content is copied in rather than pointed at; this file is the attribution a dependency would otherwise have carried.

Source: [mattpocock/skills `skills/engineering/pr`](https://github.com/mattpocock/skills/tree/4588b32/skills/engineering/pr), MIT ([LICENSE](LICENSE)).

The **Merge Risk** section (categories, verdicts, weights, thresholds) comes from the `merge-risk` skill in [warpdotdev/common-skills](https://github.com/warpdotdev/common-skills/blob/main/.agents/skills/merge-risk/SKILL.md), MIT, Copyright (c) 2026 Denver Technologies, Inc. ([LICENSE](LICENSE)). It replaces the earlier Merge Danger section. `merge-risk` itself credits Matt Pocock's `pr` skill. Changes: merged into the PR body template, scoring shown as a table, link to Evidence added.
