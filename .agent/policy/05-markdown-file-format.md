# Rule: Markdown File Format

## Line Wrapping

- **Width:** Wrap all markdown text at **120 characters**.
- **Exceptions:**
    - Tables.
    - Source code blocks.
    - Exactly formatted text notation or structured layouts that depend on specific spacing.
- **Punctuation:** Never leave dangling punctuation at the start of a line. Punctuation (periods, commas,
  closing quotes, etc.) must always remain attached to the preceding word.
- **Balance:** Avoid "orphan" lines where only a few words (especially short ones) are left on the last line of a
  paragraph. Redistribute the wrapping of the preceding lines if necessary to achieve a more balanced appearance.

## Plain Text Legibility

- **Whitespace:** Use blank lines to separate logical sections, paragraphs, and list items (when appropriate) to
  prevent "walls of text."
- **Headers:** Ensure there is a blank line before every header (except at the very top of a file).
- **Lists:** Use consistent indentation for nested lists. Multi-line list items should be indented to align with
  the start of the first line of the item.
- **Emphasis:** Use markdown emphasis (`*`, `**`, `_`) sparingly and in ways that do not degrade plain-text
  readability.

## Smart Formatting

- **Sentences:** Aim to break lines at natural pauses (like after a comma or semicolon) if it doesn't significantly
  waste space.
- **Consistency:** Maintain consistent indentation for all elements.
- **Lists:** For multi-line list items, ensure that all subsequent lines are indented correctly to maintain the
  hierarchy in plain text.
- **Section Breaks:** Use horizontal rules (`---`) to separate major logical sections within a single file if it
  significantly improves plain-text scannability.
