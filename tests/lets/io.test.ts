import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { realIo } from '../../lets/src/io.ts';
import { tempDir } from '../support/lets.ts';

test('the real execFile survives a command that exits without reading its input', async () => {
  const io = realIo();
  assert.deepEqual(await io.execFile('true', [], { input: 'x'.repeat(1 << 20) }), {
    stdout: '',
    stderr: '',
    code: 0,
  });
  for (let i = 0; i < 20; i++) assert.equal((await io.execFile('true', [])).code, 0);
  assert.equal((await io.execFile('cat', [], { input: 'it\'s "q"\n' })).stdout, 'it\'s "q"\n');
});

test('the real execFile stops a command that runs past its deadline', async () => {
  const began = Date.now();
  const result = await realIo().execFile('sleep', ['30'], { timeoutMs: 200 });
  assert.equal(result.timedOut, true);
  assert.ok(Date.now() - began < 10000);
});

test('the real execFile returns at its deadline when a child of the command keeps its output open', async () => {
  const began = Date.now();
  const result = await realIo().execFile('sh', ['-c', '(sleep 30) & sleep 30'], {
    timeoutMs: 200,
  });
  assert.equal(result.timedOut, true);
  assert.ok(Date.now() - began < 10000);
});

test('the real execFile reports no timeout for a command that finishes in time', async () => {
  assert.deepEqual(await realIo().execFile('echo', ['hi'], { timeoutMs: 10000 }), {
    stdout: 'hi\n',
    stderr: '',
    code: 0,
  });
});

test('the real execFile runs in the env it is given', async () => {
  const { stdout } = await realIo().execFile('sh', ['-c', 'echo "$ONLY"'], {
    env: { ONLY: 'this', PATH: process.env.PATH },
  });
  assert.equal(stdout, 'this\n');
});

for (const [name, source, limit] of [
  [
    'combined streams',
    "process.stdout.write('x'.repeat(60)); process.stderr.write('x'.repeat(60));",
    100,
  ],
  ['stderr', "process.stderr.write('x'.repeat(200));", 100],
  ['multibyte', "process.stdout.write('😀'.repeat(30));", 100],
] as const) {
  test(`the real execFile bounds ${name}`, async () => {
    const result = await realIo().execFile(process.execPath, ['-e', source], {
      maxBytes: limit,
      killSignal: 'SIGKILL',
      timeoutMs: 5000,
    });
    assert.equal(result.outputLimitExceeded, true);
    assert.notEqual(result.code, null);
  });
}
test('the real execFile counts raw bytes before decoding', async () => {
  const result = await realIo().execFile(
    process.execPath,
    ['-e', 'process.stdout.write(Buffer.alloc(20, 255));'],
    { maxBytes: 20 },
  );
  assert.equal(result.code, 0);
  assert.equal(result.outputLimitExceeded, undefined);
});
test('the real execFile honors limits above its default buffer ceiling', async () => {
  const result = await realIo().execFile(
    process.execPath,
    ['-e', "process.stdout.write(Buffer.alloc(65 * 1024 * 1024, 'x'));"],
    { maxBytes: 66 * 1024 * 1024, timeoutMs: 10000 },
  );
  assert.equal(result.code, 0);
  assert.equal(result.stdout.length, 65 * 1024 * 1024);
});
test('the real execFile reports signal termination', async () => {
  const result = await realIo().execFile(process.execPath, [
    '-e',
    "process.kill(process.pid, 'SIGTERM');",
  ]);
  assert.equal(result.signal, 'SIGTERM');
});
for (const mode of ['deadline', 'overflow']) {
  test(`the real execFile kills SIGTERM-resistant children on ${mode}`, async () => {
    const source =
      "process.on('SIGTERM', () => {}); setTimeout(() => process.exit(0), 1500); " +
      (mode === 'overflow'
        ? "setInterval(() => process.stdout.write('x'.repeat(100)), 10);"
        : 'setInterval(() => {}, 1000);');
    const result = await realIo().execFile(process.execPath, ['-e', source], {
      timeoutMs: mode === 'deadline' ? 300 : 5000,
      maxBytes: 100,
      killSignal: 'SIGKILL',
    });
    assert.equal(mode === 'deadline' ? result.timedOut : result.outputLimitExceeded, true);
    assert.equal(result.signal, 'SIGKILL');
  });
}

test('the real execFile reports output decoding failures without escaping its callback', async (t) => {
  const original = Buffer.prototype.toString;
  const marker = Buffer.from('decode-failure-fixture');
  t.mock.method(Buffer.prototype, 'toString', function (
    this: Buffer, encoding?: BufferEncoding, start?: number, end?: number,
  ) {
    if (this.equals(marker)) throw new RangeError('simulated ERR_STRING_TOO_LONG');
    return original.call(this, encoding, start, end);
  });
  const result = await realIo().execFile(process.execPath, [
    '-e', "process.stdout.write('decode-failure-fixture');",
  ], { maxBytes: 1024, timeoutMs: 5000 });
  assert.equal(result.outputLimitExceeded, true);
  assert.notEqual(result.code, null);
});

// A shell command that starts a child, which writes file 2 seconds later,
// then does rest.
const childWrites = (file: string, rest: string) => `(sleep 2; echo late > '${file}') & ${rest}`;

// Resolves after the child would have written its file.
const pastTheChild = () => new Promise((done) => setTimeout(done, 2500));

test('with group, the real execFile stops a child of the command at its deadline', { skip: process.platform === 'win32' }, async (t) => {
  const file = join(tempDir(t), 'late');
  const result = await realIo().execFile('sh', ['-c', childWrites(file, 'sleep 30')], { timeoutMs: 300, group: true });
  assert.equal(result.timedOut, true);
  await pastTheChild();
  assert.equal(existsSync(file), false);
});

test('with group, the real execFile stops a child that keeps the output open after the program has exited, and keeps its exit code and output', { skip: process.platform === 'win32' }, async (t) => {
  const file = join(tempDir(t), 'late');
  const began = Date.now();
  const result = await realIo().execFile('sh', ['-c', childWrites(file, 'echo done; exit 7')], { timeoutMs: 10_000, group: true });
  assert.equal(result.code, 7);
  assert.equal(result.stdout, 'done\n');
  assert.equal(result.timedOut, undefined);
  assert.ok(Date.now() - began < 2000);
  await pastTheChild();
  assert.equal(existsSync(file), false);
});

test('with group, the real execFile stops a worker whose output goes elsewhere once the command exits, and keeps its exit code', { skip: process.platform === 'win32' }, async (t) => {
  const file = join(tempDir(t), 'late');
  const helper = `(sleep 2; echo late > '${file}') > /dev/null 2>&1 < /dev/null & echo started; exit 0`;
  const result = await realIo().execFile('sh', ['-c', helper], { timeoutMs: 10_000, group: true });
  assert.equal(result.code, 0);
  assert.equal(result.stdout, 'started\n');
  assert.equal(result.timedOut, undefined);
  await pastTheChild();
  assert.equal(existsSync(file), false);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  test(`with group, a ${signal} that stops lets stops the command's group too`, { skip: process.platform === 'win32' }, async (t) => {
    const dir = tempDir(t);
    const [started, file] = [join(dir, 'started'), join(dir, 'late')];
    const command = `touch '${started}'; ${childWrites(file, 'sleep 30')}`;
    const source = `import { realIo } from ${JSON.stringify(pathToFileURL(join(import.meta.dirname, '../../lets/src/io.ts')).href)};
await realIo().execFile('sh', ['-c', ${JSON.stringify(command)}], { timeoutMs: 60_000, group: true });`;
    const lets = spawn(process.execPath, ['--input-type=module', '-e', source], { stdio: 'ignore' });
    const exited = new Promise<NodeJS.Signals | null>((done) => lets.on('exit', (_code, sig) => done(sig)));
    while (!existsSync(started)) await new Promise((done) => setTimeout(done, 20));
    lets.kill(signal);
    assert.equal(await exited, signal);
    await pastTheChild();
    assert.equal(existsSync(file), false);
  });
}

test('with group, the real execFile stops a child of the command at its output limit, before it returns', { skip: process.platform === 'win32' }, async (t) => {
  const file = join(tempDir(t), 'late');
  const result = await realIo().execFile('sh', ['-c', childWrites(file, 'head -c 1000 /dev/zero; sleep 30')], { timeoutMs: 10_000, maxBytes: 100, group: true });
  assert.equal(result.outputLimitExceeded, true);
  await pastTheChild();
  assert.equal(existsSync(file), false);
});

test('with group, the real execFile runs a command as without it', async () => {
  assert.deepEqual(await realIo().execFile('sh', ['-c', 'echo out; echo err >&2; exit 3'], { timeoutMs: 10_000, group: true }), {
    stdout: 'out\n',
    stderr: 'err\n',
    code: 3,
  });
  assert.equal((await realIo().execFile('cat', [], { input: 'in\n', group: true })).stdout, 'in\n');
  const missing = await realIo().execFile('no-such-program-for-lets', [], { group: true });
  assert.equal(missing.code, null);
  assert.match(missing.stderr, /no-such-program-for-lets/);
});

test('with group, the real execFile reports a program or argument that Node refuses as one that cannot start', async () => {
  for (const [cmd, args] of [['', []], ['echo', ['a\0b']]] as [string, string[]][]) {
    const refused = await realIo().execFile(cmd, args, { group: true });
    assert.equal(refused.code, null);
    assert.notEqual(refused.stderr, '');
  }
});
