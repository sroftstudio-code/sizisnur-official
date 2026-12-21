'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')

const repositoryRoot = path.resolve(__dirname, '../..')
const roots = ['pb_hooks', 'pb_migrations']
const files = roots.flatMap((directory) => {
  const absolute = path.join(repositoryRoot, directory)
  return fs.readdirSync(absolute)
    .filter((name) => name.endsWith('.js'))
    .map((name) => path.join(absolute, name))
})

let failed = false
for (const file of files) {
  const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' })
  if (result.status !== 0) {
    failed = true
    process.stderr.write(`\n[syntax error] ${path.relative(repositoryRoot, file)}\n`)
    process.stderr.write(result.stderr || result.stdout)
  }
}

if (failed) process.exitCode = 1
else process.stdout.write(`PocketBase hooks/migrations syntax check passed (${files.length} files).\n`)
