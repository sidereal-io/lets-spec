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
export function withSection(_body: string, _heading: string, _edit: (lines: string[]) => string[]): string {
  throw new Error('not implemented');
}
