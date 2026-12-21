'use strict'

const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const MODULES = [
  'js/domains/deposits/reconciliation-policy.js',
  'js/infrastructure/repositories/deposit-repository-v5.js',
  'js/application/deposits/sync-after-correction.js',
]

function loadV5DepositModules(context, projectRoot = path.resolve(__dirname, '../..')) {
  const source = MODULES
    .map((file) => fs.readFileSync(path.join(projectRoot, file), 'utf8'))
    .join('\n;\n')
  vm.runInContext(source, context, { timeout: 5000 })
}

module.exports = { loadV5DepositModules }
