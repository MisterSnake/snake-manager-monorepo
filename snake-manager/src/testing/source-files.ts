/** What the specs use of Node, whose types the project does not have. */
interface FileSystem {
  readFileSync(path: string, encoding: 'utf8'): string;
  readdirSync(path: string, options: { recursive: true }): string[];
}
const node = (globalThis as unknown as { process: { getBuiltinModule(name: 'fs'): FileSystem } }).process;

/** The text of a file of the editor, by its path from `snake-manager/`. */
export function readSource(path: string): string {
  return node.getBuiltinModule('fs').readFileSync(path, 'utf8');
}

/** The paths of every file under a folder, with forward slashes. */
export function sourceFiles(folder: string): string[] {
  return node.getBuiltinModule('fs').readdirSync(folder, { recursive: true }).map(path => `${folder}/${path.replaceAll('\\', '/')}`);
}
