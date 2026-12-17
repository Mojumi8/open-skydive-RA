import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
const base = process.cwd();
const raw = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, base);
const host = {
  getCompilationSettings: () => parsed.options,
  getScriptFileNames: () => parsed.fileNames,
  getScriptVersion: () => '0',
  getScriptSnapshot: (file) =>
    ts.sys.fileExists(file) ? ts.ScriptSnapshot.fromString(ts.sys.readFile(file)) : undefined,
  getCurrentDirectory: () => base,
  getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
  fileExists: ts.sys.fileExists,
  readFile: ts.sys.readFile,
  readDirectory: ts.sys.readDirectory,
};
const service = ts.createLanguageService(host);
let count = 0;
for (const file of parsed.fileNames) {
  if (!file.startsWith(base + path.sep) || file.includes('node_modules')) continue;
  for (const change of service.organizeImports({ type: 'file', fileName: file }, {}, {})) {
    let text = fs.readFileSync(change.fileName, 'utf8');
    for (const edit of [...change.textChanges].sort((a, b) => b.span.start - a.span.start))
      text =
        text.slice(0, edit.span.start) + edit.newText + text.slice(edit.span.start + edit.span.length);
    fs.writeFileSync(change.fileName, text);
    count++;
  }
}
console.log('Organized imports in', count, 'files.');
