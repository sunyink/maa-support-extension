// MFABD2 自家 fork 的版号规则（与自家 MFAAvalonia 同一套）：
//   <完整上游 tag 去掉 v>-MFABD2.beta.<N>
// - 上游 tag：当前提交可达的最近一个上游版本 tag，原样保留（含上游自己的预发布后缀）；
//   只 fetch、没合进来的上游新 tag 不影响版号
// - N：同一个上游 tag 下自家递增；当前提交已有自家 tag 时沿用（重打包不换号）；
//   换到另一个上游 tag 从 1 开始
// - 没打 tag 的本地试包用 <上游>-MFABD2.dev.g<六位提交>，不占编号

export const FORK_MARK = 'MFABD2'

const UPSTREAM_TAG = /^(?:upstream\/)?v(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/

export function parseUpstreamTag(tag) {
  const m = UPSTREAM_TAG.exec(tag)
  if (!m || m[1].includes(`-${FORK_MARK}.`)) {
    return null
  }
  return m[1]
}

function forkTagPattern(base) {
  const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^v${escaped}-${FORK_MARK}\\.beta\\.(\\d+)$`)
}

export function forkTagName(base, n) {
  return `v${base}-${FORK_MARK}.beta.${n}`
}

/**
 * @param {object} p
 * @param {string} p.base 上游版本（不带 v）
 * @param {string[]} p.headTags 当前提交上的全部 tag
 * @param {string[]} p.allTags 仓库里全部 tag（应先从 fork 拉取）
 * @param {string} p.sha 当前提交完整哈希
 * @param {boolean} p.release 是否为打 tag 的正式自家构建
 */
export function computeVersion({ base, headTags, allTags, sha, release }) {
  const pattern = forkTagPattern(base)
  const numOf = tag => {
    const m = pattern.exec(tag)
    return m ? Number(m[1]) : null
  }

  const own = headTags.map(numOf).filter(n => n !== null)
  if (own.length > 0) {
    const n = Math.max(...own)
    return { version: `${base}-${FORK_MARK}.beta.${n}`, tag: forkTagName(base, n), n, reused: true }
  }

  if (!release) {
    return {
      version: `${base}-${FORK_MARK}.dev.g${sha.slice(0, 6)}`,
      tag: null,
      n: null,
      reused: false
    }
  }

  const used = allTags.map(numOf).filter(n => n !== null)
  const n = (used.length > 0 ? Math.max(...used) : 0) + 1
  return { version: `${base}-${FORK_MARK}.beta.${n}`, tag: forkTagName(base, n), n, reused: false }
}
