// The one writer of a ## section of a pull request's description. Check
// choices and Coordinator decisions both use it, so each keeps the rest of the
// body as it is, line ends included (ADR-067). The reader is section in
// plan-review.ts.

// body with the lines of its heading section replaced by what edit gives for
// them. The section runs from the line that is heading to the next ## line, or
// to the end. A body with no section gets one at its end, and edit then gets
// []. Each line goes in and comes out with no line end.
//
// Post: every character outside the section is the same, and section reads
// back the lines that edit gave, blank lines at the end of the section aside.
export function withSection(body: string, heading: string, edit: (lines: string[]) => string[]): string {
  const end = body.includes('\r\n') ? '\r\n' : '\n';
  // Each line with its own end, so the other text stays as it is.
  const lines = body.split(/(?<=\n)/);
  const start = lines.findIndex((line) => line.trimEnd() === heading);
  if (start === -1) {
    const gap = body === '' || body.endsWith(end + end) ? '' : body.endsWith('\n') ? end : end + end;
    return body + gap + [heading, ...edit([])].map((line) => line + end).join('');
  }
  const next = lines.findIndex((line, i) => i > start && line.startsWith('## '));
  const own = lines.slice(start + 1, next === -1 ? undefined : next);
  const bare = (line: string) => line.replace(/\r?\n$/, '');
  // A line that edit keeps also keeps its own end.
  const ends = new Map<string, string[]>();
  for (const line of own) ends.set(bare(line), [...(ends.get(bare(line)) ?? []), line.slice(bare(line).length)]);
  const edited = edit(own.map(bare));
  const content = edited.map((line, i) => {
    const kept = ends.get(line)?.shift();
    const last = next === -1 && i === edited.length - 1;
    return line + (kept === undefined || (kept === '' && !last) ? end : kept);
  });
  const first = lines[start].endsWith('\n') ? lines[start] : lines[start] + end;
  const after = next === -1 ? [] : [...(edited.at(-1)?.trim() === '' ? [] : [end]), ...lines.slice(next)];
  return [...lines.slice(0, start), first, ...content, ...after].join('');
}
