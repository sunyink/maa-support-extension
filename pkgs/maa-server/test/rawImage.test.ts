import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'
import test from 'node:test'

import { RawImageSaver, formatNowForFilename, rawImageFileName } from '../src/tools/rawImage.ts'

function bytes(...values: number[]) {
  return new Uint8Array(values).buffer
}

async function withSaver(
  fn: (saver: RawImageSaver, dir: string, warns: string[]) => Promise<void>
) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'maa-server-raw-image-'))
  const dir = path.join(root, 'vision')
  const warns: string[] = []
  try {
    await fn(new RawImageSaver(dir, { warn: msg => warns.push(msg) }), dir, warns)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

test('文件名与框架绘图同格式：毫秒不补零、非法字符替换', () => {
  const date = new Date(2026, 11, 8, 9, 5, 7, 42)
  assert.equal(formatNowForFilename(date), '2026.12.08-09.05.07.42')
  assert.equal(rawImageFileName('A_B', 400000123, date), '2026.12.08-09.05.07.42_A_B_400000123.png')
  assert.equal(rawImageFileName('a/b:c', 1, date), '2026.12.08-09.05.07.42_a_b_c_1.png')
})

test('原图按字节原样写盘，目录不存在时自动创建', async () => {
  await withSaver(async (saver, dir) => {
    const file = await saver.enqueue('Node_A', 400000001, () => bytes(1, 2, 3))
    assert.ok(file)
    assert.equal(path.dirname(file), dir)
    assert.match(path.basename(file), /_Node_A_400000001\.png$/)
    assert.deepEqual([...(await readFile(file))], [1, 2, 3])
  })
})

test('与上一张相同的原图用硬链接，不同的照常写', async () => {
  await withSaver(async (saver, dir) => {
    const a = await saver.enqueue('Node_A', 1, () => bytes(9, 9))
    const b = await saver.enqueue('Node_B', 2, () => bytes(9, 9))
    const c = await saver.enqueue('Node_C', 3, () => bytes(7))
    assert.ok(a && b && c)
    assert.equal((await stat(a)).ino, (await stat(b)).ino)
    assert.notEqual((await stat(a)).ino, (await stat(c)).ino)
    assert.equal((await stat(a)).nlink, 2)
    assert.equal((await readdir(dir)).length, 3)
    assert.deepEqual([...(await readFile(b))], [9, 9])
  })
})

test('上一张被删掉时硬链接失败，退回写一份', async () => {
  await withSaver(async saver => {
    const a = await saver.enqueue('Node_A', 1, () => bytes(5))
    assert.ok(a)
    await rm(a)
    const b = await saver.enqueue('Node_B', 2, () => bytes(5))
    assert.ok(b)
    assert.deepEqual([...(await readFile(b))], [5])
  })
})

test('没有原图（调试模式没开）时不写文件，只警告一次', async () => {
  await withSaver(async (saver, dir, warns) => {
    assert.equal(await saver.enqueue('Node_A', 1, () => null), null)
    assert.equal(await saver.enqueue('Node_B', 2, () => new ArrayBuffer(0)), null)
    assert.equal(warns.length, 1)
    await assert.rejects(readdir(dir))
  })
})

test('读详情抛错只记警告、不 reject，也不影响后续排队的写盘', async () => {
  await withSaver(async (saver, _dir, warns) => {
    const failed = saver.enqueue('Node_A', 1, () => {
      throw new Error('boom')
    })
    const ok = saver.enqueue('Node_B', 2, () => bytes(1))
    assert.equal(await failed, null)
    assert.ok(await ok)
    await saver.idle()
    assert.equal(warns.length, 1)
    assert.match(warns[0], /boom/)
  })
})
