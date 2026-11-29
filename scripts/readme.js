#!/usr/bin/env node

/**
 * 按仓库主人改写 README 里的账号。
 *
 * 徽章与卡片的地址必须带账号才能出图，GitHub 渲染时也没法读环境变量，
 * 所以账号只能落在文件里；但它只该跟着仓库走。fork 或改名后跑一次本脚本，
 * 四处地址一次对上，文案不动。
 */

import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { GREEN, PROJECT_ROOT, RED, printColor } from "./lib/format.js";
import { originRemote } from "./lib/git.js";
import { normalizeFullName } from "./lib/repo.js";

const README_PATH = path.join(PROJECT_ROOT, "README.md");

/**
 * 把 README 里依附账号的地址改写成 fullName 的账号与仓库名。
 *
 * 只动四类参数位，正文里出现的账号不碰；已经一致时返回 null，调用方据此跳过写文件。
 */
export function syncReadme(text, fullName) {
  const [owner, repo] = String(fullName ?? "").split("/");
  if (!owner || !repo) {
    return null;
  }
  const updated = text
    // 自建卡片：<owner>.github.io/<repo>/contributions.svg，子域名只能是小写
    .replace(
      /(https?:\/\/)[^/"'\s]+\.github\.io\/[^/"'\s]+/g,
      `$1${owner.toLowerCase()}.github.io/${repo}`,
    )
    // 访问量计数：page_id=<owner>.<repo>
    .replace(/(page_id=)[^&"'\s]+/g, `$1${owner}.${repo}`)
    // 第三方统计卡：username=<owner>
    .replace(/([?&]username=)[^&"'\s]+/g, `$1${owner}`)
    // 连续贡献天数：user=<owner>
    .replace(/([?&]user=)[^&"'\s]+/g, `$1${owner}`);
  return updated === text ? null : updated;
}

export function syncReadmeFile() {
  const fullName = normalizeFullName(originRemote());
  if (!fullName) {
    printColor("❌ 读不到仓库主人，检查本仓库的 origin 是否指向 GitHub 仓库", RED);
    return 1;
  }
  const before = fs.readFileSync(README_PATH, "utf8");
  const after = syncReadme(before, fullName);
  if (after === null) {
    printColor(`✅ README 里的账号已是 ${fullName}`, GREEN);
    return 0;
  }
  fs.writeFileSync(README_PATH, after);
  printColor(`✅ 已把 README 里的账号同步为 ${fullName}`, GREEN);
  return 0;
}

export const invokedDirectly =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  process.exitCode = syncReadmeFile();
}
