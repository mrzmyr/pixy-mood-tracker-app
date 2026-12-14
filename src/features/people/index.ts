export type { ContactList, ContactSummary, PeopleSources } from "./sources";
export { PeopleList } from "./components/people-list";
export { PeopleListSheet } from "./components/people-list-sheet";
export { PersonAvatar } from "./components/person-avatar";
export { PersonChip } from "./components/person-chip";
export { getPersonMenuActions, usePersonMenu } from "./hooks/use-person-menu";
export { usePeopleAdded } from "./hooks/use-people-added";
export type {
  PersonMenuAction,
  PersonMenuActionId,
} from "./hooks/use-person-menu";
export { getInitials } from "./initials";
export { getShortNames, toShortNames } from "./short-names";
export { getLetterSection } from "./contact-import";
export { movePerson } from "./people-order";
export { TILE_RING_GAP, TILE_RING_WIDTH } from "./tile";
export {
  deleteAllAvatars,
  getAvatarUri,
  readAvatarBase64,
  writeAvatarFromBase64,
} from "./avatars";
export { setPeopleSourcesOverride } from "./sources";
export { getPeopleLimit } from "./people-limit";
export { ROLE_PRESETS, RoleSchema, type RolePreset } from "./role-presets";
export * from "./people-provider";
