/* Pure deposit/reconciliation decisions. No browser, persistence, or UI dependencies. */
(function (root) {
  'use strict'

  function createDepositReconciliationPolicy() {
    const AMOUNT_TOLERANCE = 0.001

    function amountMatches(left, right) {
      return Math.abs(Number(left || 0) - Number(right || 0)) <= AMOUNT_TOLERANCE
    }

    function hasPair(first, second) {
      return first !== null && first !== undefined
        && second !== null && second !== undefined
    }

    function resolveAfterCorrection({ expected, actual, bank }) {
      const hasPhysical = hasPair(actual?.money, actual?.rice)
      const hasBank = hasPair(bank?.money, bank?.rice)
      let status = 'menunggu'
      let stage = 1

      if (hasPhysical) {
        const physicalMatches = amountMatches(actual.money, expected.money)
          && amountMatches(actual.rice, expected.rice)
        if (!physicalMatches) {
          status = 'selisih'
          stage = 1
        } else if (hasBank) {
          const bankMatches = amountMatches(bank.money, actual.money)
            && amountMatches(bank.rice, actual.rice)
          status = bankMatches ? 'terverifikasi' : 'selisih_bank'
          stage = 3
        } else {
          status = 'kas_diterima'
          stage = 2
        }
      }

      const transactionStatus = status === 'terverifikasi'
        ? 'terverifikasi'
        : status === 'kas_diterima' || status === 'selisih_bank'
          ? 'kas_diterima'
          : 'disetor'

      return Object.freeze({ status, stage, transactionStatus, hasPhysical, hasBank })
    }

    return Object.freeze({ amountMatches, resolveAfterCorrection })
  }

  root.__SIZISNUR_DEPOSIT_RECONCILIATION_POLICY_FACTORY = createDepositReconciliationPolicy
})(window)
