import { useRouter } from "expo-router";
import { useRef } from "react";
import { PickerSheet } from "@/components/picker-sheet";
import type { PickerItem } from "@/components/picker-sheet";
import { t } from "@/lib/translation";
import { getLetterSection } from "../contact-import";
import { getPeopleLimit } from "../people-limit";
import type { Person } from "../people-provider";
import { getShortNames } from "../short-names";
import { PersonAvatar } from "./person-avatar";

/**
 * Active people A to Z by letter, names without a letter under `#` last.
 * Archived people follow in one "Archive" section when `includeArchived`.
 * Labels are first names; namesakes get their last initial.
 */
const getPeopleItems = (
  people: Person[],
  includeArchived: boolean
): PickerItem[] => {
  const shortNames = getShortNames(people);
  const toItem = (person: Person, section: string): PickerItem => ({
    key: person.id,
    label: shortNames.get(person.id) ?? person.name,
    fullLabel: person.name,
    section,
    leading: <PersonAvatar person={person} size={32} />,
  });
  const active = people
    .flatMap((person) =>
      person.isArchived === true
        ? []
        : [{ person, section: getLetterSection(person.name) }]
    )
    .sort(
      (a, b) =>
        Number(a.section === "#") - Number(b.section === "#") ||
        a.section.localeCompare(b.section) ||
        a.person.name.localeCompare(b.person.name)
    )
    .map(({ person, section }) => toItem(person, section));
  if (!includeArchived) {
    return active;
  }
  const archived = people
    .filter((person) => person.isArchived === true)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((person) => toItem(person, t("people_archive")));
  return [...active, ...archived];
};

/**
 * Full list of people with search and a selection circle per row. "Add
 * Person" on top closes the list, then opens the person form; hidden at
 * `MAX_PEOPLE`. `testID` prefixes the ids inside the sheet.
 */
export const PeopleListSheet = ({
  isOpen,
  people,
  picked,
  onToggle,
  onClose,
  includeArchived = false,
  testID,
}: {
  isOpen: boolean;
  people: Person[];
  picked: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onClose: () => void;
  includeArchived?: boolean;
  testID: string;
}) => {
  const router = useRouter();
  // iOS presents one sheet at a time: open the form once the list is gone.
  const isAddPending = useRef(false);

  return (
    <PickerSheet
      visible={isOpen}
      title={t("people")}
      items={isOpen ? getPeopleItems(people, includeArchived) : []}
      selected={picked}
      onToggle={onToggle}
      onClose={onClose}
      onDismiss={() => {
        if (isAddPending.current) {
          isAddPending.current = false;
          router.push("/people/create");
        }
      }}
      testID={testID}
      add={
        getPeopleLimit(people).reached
          ? undefined
          : {
              label: t("people_add"),
              testID: `${testID}-add`,
              onPress: () => {
                isAddPending.current = true;
                onClose();
              },
            }
      }
    />
  );
};
