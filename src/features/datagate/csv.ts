import type { LogItem } from "@/features/logs";
import type { Tag } from "@/features/tags";
import type { Person } from "@/features/people";

const HEADERS = [
  "ID",
  "Date",
  "Time",
  "Date (ISO)",
  "Created At",
  "Rating",
  "Emotions",
  "Tags",
  "People",
  "Note",
  "Sleep Quality",
  "Menstruation Flow",
  "Location",
  "Latitude",
  "Longitude",
  "Photos",
];

const escapeCell = (value: string) => {
  // Quoting alone does not prevent spreadsheet formulas. Keep user text inert.
  // https://community.owasp.org/attacks/CSV_Injection
  // Negative numbers should not be escaped as formulas
  const isNegativeNumber = /^-?\d+\.?\d*$/u.test(value.trim());
  const needsPrefix =
    !isNegativeNumber &&
    (/^[=+@-]/u.test(value.trimStart()) || /^[\t\r\n]/u.test(value));
  const text = needsPrefix ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
};

/**
 * One row per entry, with stored rating/emotion keys and current tag names.
 * CSV is for spreadsheets; JSON remains the lossless, importable backup.
 * UTF-8 BOM preserves Unicode in Excel. Cells follow RFC 4180 quoting:
 * https://www.rfc-editor.org/rfc/rfc4180#section-2
 */
export const createCsv = ({
  items,
  tags,
  people,
}: {
  items: LogItem[];
  tags: Tag[];
  people: Person[];
}) => {
  const tagNames = new Map(tags.map((tag) => [tag.id, tag.title]));
  const personNames = new Map(people.map((person) => [person.id, person.name]));

  const rows = items.map((item) => {
    const dateTime = new Date(item.dateTime);
    const date = dateTime.toLocaleDateString("en-US", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const time = dateTime.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });

    return [
      item.id,
      date,
      time,
      item.dateTime,
      item.createdAt,
      item.rating,
      item.emotions.join("; "),
      item.tags.map((tag) => tagNames.get(tag.id) ?? tag.id).join("; "),
      item.people
        .map((person) => personNames.get(person.id) ?? person.id)
        .join("; "),
      item.message ?? "",
      item.sleep?.quality ?? "",
      item.menstruation?.flow ?? "",
      item.location?.name ?? "",
      item.location?.latitude?.toString() ?? "",
      item.location?.longitude?.toString() ?? "",
      item.photos.length.toString(),
    ]
      .map(escapeCell)
      .join(",");
  });

  return `\uFEFF${[HEADERS.map(escapeCell).join(","), ...rows].join("\r\n")}\r\n`;
};
