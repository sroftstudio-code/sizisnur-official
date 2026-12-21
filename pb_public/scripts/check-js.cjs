'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const root = path.resolve(__dirname, '..')
const runtimeRoots = ['js']
const runtimeFiles = ['service-worker.js']

function collectJavaScript(directory) {
  const files = []
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...collectJavaScript(absolute))
    else if (/\.js$/i.test(entry.name)) files.push(absolute)
  }
  return files
}

const files = [
  ...runtimeRoots.flatMap((directory) => collectJavaScript(path.join(root, directory))),
  ...runtimeFiles.map((file) => path.join(root, file)),
]

let failed = false
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
  if (result.status !== 0) {
    failed = true
    process.stderr.write(`\n[syntax error] ${path.relative(root, file)}\n`)
    process.stderr.write(result.stderr || result.stdout)
  }
}

if (failed) process.exitCode = 1
else process.stdout.write(`JavaScript syntax check passed (${files.length} runtime files).\n`)
