// The copy of a prompt that lets saves for a subagent to run. Nothing
// removes it: .workspace/ is scratch that git ignores.
import { join } from 'node:path';
import { SCRATCH } from './io.ts';

// The writes they make. The Io of the resolvers and the Io of lets both fit.
type SaveIo = { mkdirp(path: string): void; writeFile(path: string, text: string): void };

// Writes prompt to <name>.prompt.md in SCRATCH under root, over any earlier
// file, and returns that path relative to root. Pre: name is normalized;
// this function cuts nothing from it.
export function savePrompt(io: SaveIo, root: string, name: string, prompt: string): string {
  const path = `${SCRATCH}/${name}.prompt.md`;
  io.mkdirp(join(root, SCRATCH));
  io.writeFile(join(root, path), prompt);
  return path;
}

// Writes text, what a session that goes on gets, to <name>.messages.md in
// SCRATCH under root, over any earlier file, and returns that path relative to
// root. name is the one that savePrompt gets for the same session.
export function saveMessages(_io: SaveIo, _root: string, _name: string, _text: string): string {
  throw new Error('not implemented');
}
