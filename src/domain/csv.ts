import { FriendlyInputError, type CsvRow, type ParsedCsv } from "./types";

const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;
const DEFAULT_MAX_ROWS = 10_000;

export interface CsvLimits {
  maxBytes?: number;
  maxRows?: number;
}

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

function parseCells(text: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let field = "";
  let quoted = false;
  let afterQuote = false;

  const pushField = () => {
    record.push(field);
    field = "";
    afterQuote = false;
  };

  const pushRecord = () => {
    pushField();
    records.push(record);
    record = [];
  };

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
          afterQuote = true;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (afterQuote) {
      if (character === ",") {
        pushField();
      } else if (character === "\n") {
        pushRecord();
      } else if (character === "\r" && text[index + 1] === "\n") {
        pushRecord();
        index += 1;
      } else if (character !== " " && character !== "\t") {
        throw new FriendlyInputError(
          "One CSV has text after a closing quote; export it again and choose both files.",
        );
      }
      continue;
    }

    if (character === '"' && field.length === 0) {
      quoted = true;
    } else if (character === ",") {
      pushField();
    } else if (character === "\n") {
      pushRecord();
    } else if (character === "\r" && text[index + 1] === "\n") {
      pushRecord();
      index += 1;
    } else {
      field += character;
    }
  }

  if (quoted) {
    throw new FriendlyInputError(
      "One CSV has an unfinished quoted cell; export it again and choose both files.",
    );
  }

  if (field.length > 0 || record.length > 0 || afterQuote) {
    pushRecord();
  }

  return records;
}

function isBlankRecord(record: string[]): boolean {
  return record.every((cell) => cell.trim() === "");
}

export function parseCsv(
  fileName: string,
  input: string,
  limits: CsvLimits = {},
): ParsedCsv {
  const maxBytes = limits.maxBytes ?? DEFAULT_MAX_BYTES;
  const maxRows = limits.maxRows ?? DEFAULT_MAX_ROWS;
  const text = input.replace(/^\uFEFF/, "");

  if (byteLength(text) > maxBytes) {
    throw new FriendlyInputError(
      "One CSV is larger than 2 MB; export a smaller file and choose both files again.",
    );
  }

  const records = parseCells(text);
  const headerIndex = records.findIndex((record) => !isBlankRecord(record));

  if (headerIndex < 0) {
    throw new FriendlyInputError(
      "One CSV is empty; export it with headers and choose both files again.",
    );
  }

  const headers = records[headerIndex]?.map((header) => header.trim()) ?? [];
  if (headers.length === 0 || headers.some((header) => header === "")) {
    throw new FriendlyInputError(
      "One CSV has a blank header; name every column and choose both files again.",
    );
  }

  const foldedHeaders = headers.map((header) => header.toLocaleLowerCase());
  if (new Set(foldedHeaders).size !== headers.length) {
    throw new FriendlyInputError(
      "One CSV has duplicate headers; make each header unique and choose both files again.",
    );
  }

  const dataRecords = records
    .slice(headerIndex + 1)
    .map((record, index) => ({
      record,
      rowNumber: headerIndex + index + 2,
    }))
    .filter(({ record }) => !isBlankRecord(record));

  if (dataRecords.length > maxRows) {
    throw new FriendlyInputError(
      "One CSV has more than 10,000 rows; export a smaller file and choose both files again.",
    );
  }

  const rows: CsvRow[] = dataRecords.map(({ record, rowNumber }) => {
    if (record.length !== headers.length) {
      throw new FriendlyInputError(
        `CSV row ${rowNumber} has a different number of cells; fix that row and choose both files again.`,
      );
    }

    return {
      rowNumber,
      values: Object.fromEntries(
        headers.map((header, index) => [header, record[index] ?? ""]),
      ),
    };
  });

  return { fileName, headers, rows };
}
