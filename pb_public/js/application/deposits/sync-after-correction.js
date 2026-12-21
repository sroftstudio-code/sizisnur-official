/* Coordinates correction effects on linked deposit records through explicit ports. */
(function (root) {
  'use strict'

  function createDepositCorrectionSync({ repository, policy, now, actorId, ensureLedgerEntry, onStatusChange }) {
    if (!repository || !policy
      || typeof now !== 'function'
      || typeof actorId !== 'function'
      || typeof ensureLedgerEntry !== 'function'
      || typeof onStatusChange !== 'function') {
      throw new TypeError('DepositCorrectionSync requires repository, policy, clock, actor, ledger, and audit ports')
    }

    function syncAfterCorrection(transaction, correction) {
      repository.findLinkedToTransaction(transaction).forEach((deposit) => {
        const expected = repository.expectedTotals(deposit)
        const before = {
          status: deposit.status,
          stage: deposit.stage,
          declaredMoney: deposit.declaredMoney,
          declaredRice: deposit.declaredRice,
          actualMoney: deposit.actualMoney,
          actualRice: deposit.actualRice,
          bankMoney: deposit.bankMoney,
          bankRice: deposit.bankRice,
        }

        deposit.declaredMoney = expected.money
        deposit.declaredRice = expected.rice
        deposit.expectedUpdatedAt = now()
        deposit.expectedUpdatedBy = actorId() || null
        deposit.lastCorrectionId = correction.id
        if (!Array.isArray(deposit.correctionHistory)) deposit.correctionHistory = []
        deposit.correctionHistory.push({
          correctionId: correction.id,
          at: deposit.expectedUpdatedAt,
          before,
          after: { declaredMoney: expected.money, declaredRice: expected.rice },
        })

        const next = policy.resolveAfterCorrection({
          expected,
          actual: { money: deposit.actualMoney, rice: deposit.actualRice },
          bank: { money: deposit.bankMoney, rice: deposit.bankRice },
        })
        deposit.status = next.status
        deposit.stage = next.stage

        repository.findTransactions(deposit).forEach((linked) => {
          if (['paid', 'disetor', 'kas_diterima', 'terverifikasi'].includes(linked.status)) {
            linked.status = next.transactionStatus
          }
        })

        if (next.status === 'terverifikasi') ensureLedgerEntry(deposit)
        if (before.status !== next.status || before.stage !== next.stage) {
          onStatusChange({
            deposit,
            correction,
            before,
            next,
            expected,
          })
        }
      })
    }

    return Object.freeze({ syncAfterCorrection })
  }

  root.__SIZISNUR_DEPOSIT_CORRECTION_SYNC_FACTORY = createDepositCorrectionSync
})(window)
