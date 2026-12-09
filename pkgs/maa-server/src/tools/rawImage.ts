import * as fs from 'node:fs/promises'
import * as path from 'node:path'

// 与 MaaFramework 绘图文件名的时刻部分一致（format_now_for_filename）：毫秒不补零
export function formatNowForFilename(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}` +
    `-${pad(date.getHours())}.${pad(date.getMinutes())}.${pad(date.getSeconds())}.${date.getMilliseconds()}`
  )
}

const BAD_CHARS = /[<>:"/\\|?*]/g

// 框架把绘图存成 vision/<时刻>_<节点名>_<reco_id>.jpg；原图用同一格式、换成 .png，两者在目录里成对排列
export function rawImageFileName(nodeName: string, recoId: number, date = new Date()) {
  return `${formatNowForFilename(date)}_${nodeName.replace(BAD_CHARS, '_')}_${recoId}.png`
}

type RawSource = () => ArrayBuffer | null | undefined

export type RawImageSaverLogger = {
  warn: (msg: string) => void
}

/**
 * 把识别用的原图（框架在调试模式下编码好的 PNG，无损、无标注）写进日志目录的 vision/。
 *
 * 同一次截图上的多个候选节点拿到的是同一张原图，字节完全相同；这时改用硬链接，
 * 每个识别仍有自己的文件名，不重复占用磁盘。硬链接失败（如跨盘、文件系统不支持）就照常写一份。
 */
export class RawImageSaver {
  private queue: Promise<void> = Promise.resolve()
  private last: { buf: Buffer; file: string } | null = null
  private dirReady = false
  private warnedEmpty = false
  private readonly dir: string
  private readonly logger: RawImageSaverLogger

  constructor(dir: string, logger: RawImageSaverLogger) {
    this.dir = dir
    this.logger = logger
  }

  // 排队执行：不在框架回调里同步读详情或写盘，也保证「和上一张比」的顺序。
  // 调用方是即发即弃的，所以这里永不 reject：失败只记警告、返回 null
  enqueue(nodeName: string, recoId: number, source: RawSource): Promise<string | null> {
    const settled = this.queue
      .then(() => this.save(nodeName, recoId, source))
      .catch(err => {
        this.logger.warn(`save raw image failed: ${nodeName} ${recoId} ${err}`)
        return null
      })
    this.queue = settled.then(() => undefined)
    return settled
  }

  idle() {
    return this.queue
  }

  private async save(nodeName: string, recoId: number, source: RawSource) {
    const raw = source()
    if (!raw || raw.byteLength === 0) {
      if (!this.warnedEmpty) {
        this.warnedEmpty = true
        this.logger.warn(`recognition ${recoId} (${nodeName}) has no raw image; is debug mode on?`)
      }
      return null
    }

    if (!this.dirReady) {
      await fs.mkdir(this.dir, { recursive: true })
      this.dirReady = true
    }

    const buf = Buffer.from(raw)
    const file = path.join(this.dir, rawImageFileName(nodeName, recoId))

    if (this.last && this.last.buf.equals(buf)) {
      try {
        await fs.link(this.last.file, file)
        return file
      } catch {
        // 落到下面照常写一份
      }
    }

    await fs.writeFile(file, buf)
    this.last = { buf, file }
    return file
  }
}
