/* Adapter for the existing V5 in-memory schema. The database reference is resolved per call. */
(function (root) {
  'use strict'

  function createDepositRepositoryV5({ getDatabase, getTransactionIds, getEffectiveTotals }) {
    if (typeof getDatabase !== 'function'
      || typeof getTransactionIds !== 'function'
      || typeof getEffectiveTotals !== 'function') {
      throw new TypeError('DepositRepositoryV5 requires database, transaction ID, and totals adapters')
    }

    function findLinkedToTransaction(transaction) {
      if (!transaction?.id || !transaction.tenantId) return []
      const db = getDatabase()
      return db.deposits.filter((deposit) => deposit.tenantId === transaction.tenantId
        && getTransactionIds(deposit).includes(transaction.id))
    }

    function expectedTotals(deposit) {
      const db = getDatabase()
      const transactionIds = new Set(getTransactionIds(deposit))
      const transactions = db.transactions.filter((transaction) => transaction.tenantId === deposit.tenantId
        && transactionIds.has(transaction.id))
      return transactions.reduce((totals, transaction) => {
        const effective = getEffectiveTotals(transaction)
        totals.money += Number(effective.money || 0)
        totals.rice += Number(effective.rice || 0)
        return totals
      }, { money: 0, rice: 0 })
    }

    function findTransactions(deposit) {
      const db = getDatabase()
      return getTransactionIds(deposit).map((transactionId) =>
        db.transactions.find((transaction) => transaction.id === transactionId && transaction.tenantId === deposit.tenantId),
      ).filter(Boolean)
    }

    return Object.freeze({ findLinkedToTransaction, expectedTotals, findTransactions })
  }

  root.__SIZISNUR_DEPOSIT_REPOSITORY_V5_FACTORY = createDepositRepositoryV5
})(window)
