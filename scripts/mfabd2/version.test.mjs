import assert from 'node:assert/strict'
import test from 'node:test'

import { computeVersion, parseUpstreamTag } from './version.mjs'

const sha = '7e3153b0000000000000000000000000000000ab'

test('上游 tag 解析：保留预发布后缀，排除自家 tag', () => {
  assert.equal(parseUpstreamTag('v513.5.0'), '513.5.0')
  assert.equal(parseUpstreamTag('upstream/v513.5.0'), '513.5.0')
  assert.equal(parseUpstreamTag('v516.0.0-beta.2'), '516.0.0-beta.2')
  assert.equal(parseUpstreamTag('v513.5.0-MFABD2.beta.1'), null)
  assert.equal(parseUpstreamTag('p513.5.0'), null)
})

test('首个自家构建从 1 开始', () => {
  const v = computeVersion({
    base: '513.5.0',
    headTags: [],
    allTags: ['v513.5.0'],
    sha,
    release: true
  })
  assert.deepEqual(v, {
    version: '513.5.0-MFABD2.beta.1',
    tag: 'v513.5.0-MFABD2.beta.1',
    n: 1,
    reused: false
  })
})

test('同一上游 tag 下递增；其他上游 tag 的自家编号不算', () => {
  const allTags = ['v513.4.0-MFABD2.beta.7', 'v513.5.0-MFABD2.beta.1', 'v513.5.0-MFABD2.beta.3']
  const v = computeVersion({ base: '513.5.0', headTags: [], allTags, sha, release: true })
  assert.equal(v.version, '513.5.0-MFABD2.beta.4')
})

test('换到新上游 tag 从 1 开始', () => {
  const allTags = ['v513.5.0-MFABD2.beta.3']
  const v = computeVersion({ base: '516.0.0', headTags: [], allTags, sha, release: true })
  assert.equal(v.version, '516.0.0-MFABD2.beta.1')
})

test('当前提交已有自家 tag 时沿用，不论是否 --release', () => {
  const headTags = ['v513.5.0-MFABD2.beta.2']
  const allTags = ['v513.5.0-MFABD2.beta.2', 'v513.5.0-MFABD2.beta.3']
  for (const release of [true, false]) {
    const v = computeVersion({ base: '513.5.0', headTags, allTags, sha, release })
    assert.equal(v.version, '513.5.0-MFABD2.beta.2')
    assert.equal(v.reused, true)
  }
})

test('上游自带预发布后缀时编号只按完整上游 tag 分组', () => {
  const allTags = ['v516.0.0-MFABD2.beta.2']
  const v = computeVersion({ base: '516.0.0-beta.1', headTags: [], allTags, sha, release: true })
  assert.equal(v.version, '516.0.0-beta.1-MFABD2.beta.1')
})

test('本地试包不占编号', () => {
  const v = computeVersion({ base: '513.5.0', headTags: [], allTags: [], sha, release: false })
  assert.deepEqual(v, { version: '513.5.0-MFABD2.dev.g7e3153', tag: null, n: null, reused: false })
})
