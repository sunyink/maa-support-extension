# MFABD2 自家分支

`sunyink/maa-support-extension` 的默认分支 `mfabd2` 是 MFABD2 自用的插件版本：在上游
`neko-para/maa-support-extension` 的基础上，合入自家改动与尚未被上游合并的 PR 分支。

## 远端与分支

| 远端       | 地址                              | 用途                                      |
| ---------- | --------------------------------- | ----------------------------------------- |
| `upstream` | `neko-para/maa-support-extension` | 上游；tag 拉到本地的 `upstream/` 命名空间 |
| `fork`     | `sunyink/maa-support-extension`   | 自家；`mfabd2` 与自家 tag 推这里          |

功能改动各开分支、以上游为基底（便于单独提 PR），再合入 `mfabd2`。同步上游时把上游的版本 tag
合进 `mfabd2`，不跟上游 `main` 的中间提交。

## 版号

`<完整上游 tag>-MFABD2.beta.N`，例如 `513.5.0-MFABD2.beta.1`，tag 为 `v513.5.0-MFABD2.beta.1`。

- 上游 tag 取当前提交可达的最近一个，原样保留；只 fetch 没合进来的上游新版本不影响版号
- `N` 在同一个上游 tag 下递增，换上游 tag 从 1 开始；同一提交重打沿用原号
- tag 一经推送不删不挪，构建有问题就出下一个号
- 没打 tag 的本地试包版号是 `<上游>-MFABD2.dev.g<六位提交>`

按 SemVer，带预发布后缀的版号比同号的市场版旧，**装自家包要关掉这个插件的自动更新**，
否则会被市场版覆盖。

## 打包

```bash
pnpm i
node scripts/mfabd2/package.mjs --print     # 只看版号
node scripts/mfabd2/package.mjs             # 本地试包
node scripts/mfabd2/package.mjs --release   # 在干净的 mfabd2 上打 tag 并打包；tag 需另行推送
node --test scripts/mfabd2/version.test.mjs # 版号规则测试
```

继承的 `.github/workflows/release.yml` 里发布到市场、Open VSX 与 npm 的步骤已限定只在上游仓库执行。
