# Pixy Design

Pixy-specific design decisions that a model cannot read from the code. For everything else, follow the [Apple HIG](https://developer.apple.com/design/human-interface-guidelines), [Material 3](https://m3.material.io), and [WCAG](https://www.w3.org/WAI/standards-guidelines/wcag/).

- Marketing assets (store screenshots, website, social cards): [docs/marketing-design.md](docs/marketing-design.md)
- Demo characters for assets and fixtures: [docs/demo-characters/](docs/demo-characters/README.md)
- App facts and claims: [docs/app-facts.json](docs/app-facts.json)

## What goes where

- A rule that code can check goes into code: a lint rule, a type, a token, or a check script. Its error message teaches the rule.
  - To allow a component or icon only in some folders, add it to `componentScopes` in [`oxlint.config.ts`](oxlint.config.ts).
- How a component behaves goes into its JSDoc.
- This file keeps only what a model reading the code gets wrong:
  - a choice between similar options,
  - a rule that existing code breaks, so copying it spreads the mistake,
  - taste that no file states,
  - a process step outside the code.

## Basics

- Use the components that exist. If you need a new one, ask first, or build it and name it in the PR description.
- Make every control accessible: role, label, and state. The full row is pressable. Each gesture also has a button or an accessibility action.
- Gray: page and header use `background`. A row or card on the page uses `menuListItemBackground`. A text field uses `textInputBackground`. Values are platform system colors, fixed in [`grouped.ts`](src/constants/colors/grouped.ts). Never use a `neutral` gray for a page, header, row, or field.
- A box inside a row, like an icon tile, uses the page color `background`, so it reads as a cut-out of the page. A box on the page itself uses `chipBackground`. Example: `TagIconButton` `placement`.
- Motion is soft and eased, never bouncy. Use `DURATION` and `getEasing` from [`motion.ts`](src/constants/motion.ts). Recap story choreography may time itself.
- Render text with `Heading`, `Label`, or `Copy` ([`typography.tsx`](src/components/typography.tsx)), the [Geist type scale](https://vercel.com/geist/typography). Label is one line, Copy can wrap. Only Geist sizes: never set `fontSize` by hand. Many screens still do: do not copy them.

## Copywriting

- A label tells what happens: "Save Tag", not "Continue".
- An error tells the user how to fix the problem.

## Components

- Errors, warnings, and notices: [`InlineAlert`](src/components/inline-alert.tsx), not colored text or `TextInfo`.
- Add action in a picker grid: copy [`AddPersonTile`](src/features/logger/slides/slide-people.tsx).
- Selectable emotion, tag, or person: [`Chip`](src/components/chip.tsx). Gray fill on white screen, selected chip inverted.
  - Selection never changes chip size: same font weight, no extra glyph.
  - Selected look is the same for every chip. Category or tag color stays in the icon or dot only.
  - Press scale and color change share one timing. Never animate them apart.
  - Action next to chips, such as Edit: `Chip` with `isToggle={false}`.
  - Add action in a chip group, such as "I missed a tag": [`AddChip`](src/components/chip.tsx), never a dashed `Chip` or own outline. On the sky: `surface="sky"`.
- Text input: pick by job. Lint blocks raw `TextInput` in features.
  - Search: [`SearchInput`](src/components/search-input.tsx). iOS screen with native header bar: `headerSearchBarOptions`.
  - One line on its own, like an email: [`TextField`](src/components/text-field.tsx).
  - One line in a form list, like a name: [`TextFieldRow`](src/components/text-field-row.tsx) inside `MenuList`.
  - Several lines: [`TextArea`](src/components/text-area.tsx).
  - One-line fields are capsules like `Button`. `TextArea` uses `RADIUS.lg`. No border. Never pass fill, radius, or placeholder color.
- Sleep quality of one night: [`SleepQualityMeter`](src/features/logger/slides/slide-sleep-button.tsx), never own bars or dots.
- Buttons on the sky or a photo (onboarding, recap stories): primary `Button type="primary"`, secondary `Button type="glass"`. Never a gray `tertiary` there.
  - `glass` is a see-through white fill. Liquid glass turns opaque white on the light sky.
  - Put the buttons at the bottom edge of the screen. Two buttons share one row with equal width: secondary left, primary right.
- Floating controls over content (float buttons, input pills, toolbars): Liquid Glass on iOS 26 with `GlassView`, plain fill plus `SHADOW.float` elsewhere. Use [`FloatButton`](src/components/float-button.tsx) for a single button. Lint rule `pixy-standards/float-surface-glass` checks it.
  - A control copied from another screen takes the surface of its new place. Check it on iOS 26 before the PR.
- One icon has one meaning. Color themes use `Palette`, menstruation uses `Droplet`.
- A state icon has one glyph per state, at one size. A different state changes the fill or detail, not the icon count or size. Selection and Day view use the same state icon.
- Modals
  - Screen in `src/app`: route modal, [`getModalRouteOptions`](src/components/modal-route-options.ts) + [`RouteModalHeader`](src/components/route-modal-header.tsx).
  - Form or picker over the current screen: [`SheetModal`](src/components/sheet-modal.tsx) + [`ModalHeader`](src/components/modal-header.tsx).
  - Screen that keeps the native bar: [`getModalBarOptions`](src/components/modal-bar-options.tsx).
  - A form with unsaved edits uses [`useDiscardGuard`](src/hooks/use-discard-guard.ts).
- Mood outlines (pixels, marks, bands): `scale[rating].border` ([`scales.ts`](src/constants/colors/scales.ts)), never a fixed white or black.

## Layout

- Spacing uses `SPACE` steps from [`space.ts`](src/constants/space.ts). Many screens still use literals: do not copy them.
- The parent sets space between children with flex `gap`, not margins on siblings.
- Do not put a horizontal scroller in a horizontal parent (pager, carousel). Android takes the swipe.
- A swap keeps the size. Measure width, height, and padding before and after.
- A spacing request for one element changes that element only, not a shared component or token.

## Copying a reference

- Measure every element of the reference: spacing, size, corner radius, font family and weight, color, contrast, and line count.
- Put a table in the PR or prototype with reference value, our value, and match per element.
- List what you did not measure as unchecked. Never claim a match for an unmeasured part.

## HTML prototypes

- If Tailscale is available, share it with `tailscale serve`, so the user can open it remotely. Otherwise give the LAN URL.
- Open it in the default browser.
- Put the settings bar at the top and make it sticky.
- Add a dark mode switch.
- Use [demo characters](docs/demo-characters/README.md) with real-looking photos and entries.
- Use a realistic data volume, for example 50 people and 50 tags, not 3.

## Settings

- Use system settings when possible: notifications, language, appearance.
- Before you add an in-app setting, read the Apple HIG and Material guidance and look at 2 or 3 reference apps. Cite this research in the PR.
