/**
 * Linux-only build adapter for electron-builder26.18.1. Reuse its own native
 * uninstaller reader (also used by its macOS fallback) rather than executing
 * the generated Windows stub. This changes the packaging process only.
 */
const { readFile, stat } = require('node:fs/promises');
const { join, dirname, basename, resolve } = require('node:path');
if (process.platform === 'linux') {
  const root = resolve(__dirname, '..');
  const metadata = require(join(root, 'package.json'));
  const version = require('electron-builder/package.json').version;
  if (version !== '26.18.1')
    throw new Error(
      'Review the Linux NSIS adapter before changing the pinned electron-builder version.',
    );
  const { WineVmManager } = require('app-builder-lib/out/vm/WineVm.js');
  const { UninstallerReader } = require('app-builder-lib/out/targets/nsis/nsisUtil.js');
  const original = WineVmManager.prototype.execWine;
  const expected = join(root, 'release', `${metadata.productName} Setup ${metadata.version}.exe`);
  WineVmManager.prototype.execWine = async function (request) {
    if (
      resolve(request.file) === expected &&
      !(request.appArgs || []).length &&
      request.options?.env?.__COMPAT_LAYER === 'RunAsInvoker'
    ) {
      if ((await stat(expected)).size > 10_000_000)
        throw new Error('Expected a small NSIS uninstaller-generation stub.');
      const output = join(dirname(expected), `${basename(expected, 'exe')}__uninstaller.exe`);
      await UninstallerReader.exec(expected, output);
      const bytes = await readFile(output);
      if (bytes.length < 4096 || bytes.subarray(0, 2).toString() !== 'MZ')
        throw new Error('The native NSIS reader returned an invalid uninstaller.');
      console.log(
        '  • NSIS uninstaller extracted with electron-builder native reader (no Windows execution).',
      );
      return '';
    }
    return original.call(this, request);
  };
}
