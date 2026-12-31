// The copy of a prompt that lets saves for a subagent to run. Nothing
// removes it: .workspace/ is scratch that git ignores.

// The writes it makes. The Io of the resolvers and the Io of lets both fit.
type SaveIo = { mkdirp(path: string): void; writeFile(path: string, text: string): void };

// Writes prompt to <name>.prompt.md in SCRATCH under root, over any earlier
// file, and returns that path relative to root. Pre: name is normalized;
// this function cuts nothing from it.
export function savePrompt(_io: SaveIo, _root: string, _name: string, _prompt: string): string {
  throw new Error('not implemented');
}
