// 自家 fork 打包入口。用法（仓库根目录）：
//   node scripts/mfabd2/package.mjs --print     只算版号
//   node scripts/mfabd2/package.mjs             本地试包：没打过 tag 的提交用 MFABD2.dev.g<六位> 版号
//   node scripts/mfabd2/package.mjs --release   自家构建：须在干净的 mfabd2 上，先从 fork 拉 tag，
//                                               打附注 tag v<上游>-MFABD2.beta.N（不推送）再打包
// 产物：release/maa-support-<版号>.vsix；release/package.json 的版号用完还原
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as path from 'node:path'
import { fileURLToPath } from 'node:url'

import { computeVersion, parseUpstreamTag } from './version.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const args = new Set(process.argv.slice(2))
const printOnly = args.has('--print')
const release = args.has('--release')
const FORK_REMOTE = 'fork'
const FORK_BRANCH = 'mfabd2'

function git(...argv) {
  return execFileSync('git', argv, { cwd: root, encoding: 'utf8' }).trim()
}

function run(cmd, cwd = root) {
  const r = spawnSync(cmd, { cwd, stdio: 'inherit', shell: true })
  if (r.status !== 0) {
    throw new Error(`command failed (${r.status}): ${cmd}`)
  }
}

function fail(msg) {
  console.error(`[mfabd2] ${msg}`)
  process.exit(1)
}

if (release) {
  const branch = git('rev-parse', '--abbrev-ref', 'HEAD')
  if (branch !== FORK_BRANCH) {
    fail(`--release 只能在 ${FORK_BRANCH} 上执行，当前是 ${branch}`)
  }
  if (git('status', '--porcelain') !== '') {
    fail('--release 要求工作树干净')
  }
  // 编号以 fork 上已有的自家 tag 为准
  git('fetch', FORK_REMOTE, '--tags', '--quiet')
}

const sha = git('rev-parse', 'HEAD')
const baseTag = git(
  'describe',
  '--tags',
  '--abbrev=0',
  '--match',
  'upstream/v[0-9]*',
  '--match',
  'v[0-9]*',
  '--exclude',
  '*-MFABD2.*',
  'HEAD'
)
const base = parseUpstreamTag(baseTag)
if (!base) {
  fail(`最近的上游 tag 无法解析：${baseTag}`)
}

const headTags = git('tag', '--points-at', 'HEAD').split('\n').filter(Boolean)
const allTags = git('tag', '-l').split('\n').filter(Boolean)
const v = computeVersion({ base, headTags, allTags, sha, release })

console.log(`[mfabd2] upstream ${baseTag} · commit ${sha.slice(0, 6)} → ${v.version}`)
if (printOnly) {
  process.exit(0)
}

if (release && !v.reused) {
  git(
    'tag',
    '-a',
    v.tag,
    '-m',
    `MFABD2 fork ${v.version} · ${sha.slice(0, 6)}\n\nsource ${sha}\nupstream ${baseTag}`
  )
  console.log(`[mfabd2] 已打 tag ${v.tag}（未推送：git push ${FORK_REMOTE} ${v.tag}）`)
}

const manifest = path.join(root, 'release', 'package.json')
try {
  run(`npm --prefix release pkg set version=${v.version}`)
  run('node scripts/build.mjs')
  run('npx --yes @vscode/vsce package', path.join(root, 'release'))
} finally {
  git('checkout', '--', 'release/package.json')
}

const vsix = path.join(root, 'release', `maa-support-${v.version}.vsix`)
const digest = createHash('sha256').update(readFileSync(vsix)).digest('hex')
console.log(`[mfabd2] ${vsix}`)
console.log(`[mfabd2] sha256 ${digest}`)
if (readFileSync(manifest, 'utf8').includes(v.version)) {
  fail('release/package.json 没有还原')
}
