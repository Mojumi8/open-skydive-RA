import { expect, it, vi } from 'vitest';
import { runtimeCandidates } from '../../electron/services/runtime-setup';
vi.mock('electron', () => ({ app: {} }));
it('finds all supported Windows speech Python launcher versions before falling back to PATH', () => {
  expect(runtimeCandidates('win32', '')).toEqual([
    { command: 'py', args: ['-3.12'] },
    { command: 'py', args: ['-3.11'] },
    { command: 'py', args: ['-3.13'] },
    { command: 'python', args: [] },
  ]);
  expect(runtimeCandidates('linux', '').map((v) => v.command)).toEqual([
    'python3.12',
    'python3.11',
    'python3.13',
    'python3',
  ]);
  expect(runtimeCandidates('win32', 'C:\\Research Tools\\Python\\python.exe')).toEqual([
    { command: 'C:\\Research Tools\\Python\\python.exe', args: [] },
  ]);
});
