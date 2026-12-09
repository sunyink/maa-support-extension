export let option: {
  id: string
  port: number
  module: string
  maaLog: string
  debugMode: boolean
  saveDraw: boolean
  saveOnError: boolean
  // 旧版插件不传这一项
  saveRaw?: boolean
}

export function initOptions() {
  option = JSON.parse(Buffer.from(process.argv[2], 'base64').toString())
  console.log(option)
}
