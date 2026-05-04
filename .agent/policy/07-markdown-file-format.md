# Markdown File Format

## Line Wrapping

- MUST wrap all markdown text at **120 characters**.
- **Exceptions:** tables, source code blocks, exactly formatted text notation or structured layouts dependent on
  specific spacing.
- MUST NOT leave dangling punctuation (periods, commas, closing quotes) at the start of a line. Punctuation stays
  attached to the preceding word.
- MUST avoid orphan lines (few short words on the last line of a paragraph). Redistribute wrapping of preceding
  lines for balanced appearance.

## Plain Text Legibility

- MUST use blank lines to separate logical sections, paragraphs, and list items (when appropriate).
- MUST place a blank line before every header (except at the very top of a file).
- MUST use consistent indentation for nested lists. Multi-line list items MUST be indented to align with the start
  of the first line.
- MUST use markdown emphasis (`*`, `**`, `_`) sparingly; MUST NOT degrade plain-text readability.

## Smart Formatting

- Agents MUST break lines at natural pauses (after comma or semicolon) when it does not significantly waste space.
- MUST maintain consistent indentation for all elements.
- For multi-line list items, all subsequent lines MUST be indented correctly to maintain hierarchy in plain text.
- Agents MUST use horizontal rules (`---`) to separate major logical sections within a file when it significantly
  improves plain-text scannability.

## Tables

- **Vertical pipe alignment is the single most important table rule.** Every pipe (`|`) in a given column MUST
  occupy the exact same character position on every line of the table -- header row, separator row, data rows,
  and continuation rows. No exceptions. After writing a table, agents MUST verify that every pipe in each column
  falls at the same character offset. If any pipe is off by even one character, the table is malformed.
- Column width is determined by the table's content as a whole, not by any single cell. When most cells in a
  column are similar in length but one or two are significantly longer, the column width SHOULD be set to
  accommodate the typical cells. Outlier cells wrap to continuation lines rather than inflating the column for
  every other row.
- Continuation lines are permitted. When a cell's content exceeds the column width, it wraps to additional
  lines. Continuation lines MUST have pipes at the same positions as every other row. Cells that are not
  continuing MUST be filled with spaces so their pipes remain aligned.
- Header separator rows MUST use dashes spanning the full column width. The dash count MUST match the space
  between the pipes on every other row.
- Every cell MUST be padded with trailing spaces to fill the full column width before the closing pipe. This
  is what keeps pipes aligned -- the padding is not decorative, it is structural.
- Tables are exempt from the 120-character line-wrap rule. Prefer clarity over short lines, but use the
  balanced-width approach above to keep tables from growing gratuitously wide.

## Character Set

- MUST use only characters typeable on a standard US QWERTY keyboard (single key or Shift + key).
- MUST NOT use special symbols, Unicode characters, or characters requiring Alt codes, Option key combinations, or
  compose sequences (e.g., no `§`, `(c)`, `TM`, `--` (em dash), `...` (ellipsis), curly quotes).

