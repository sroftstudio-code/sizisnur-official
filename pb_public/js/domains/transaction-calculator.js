/*
 * Transaction calculator domain.
 * Owns payment calculation, input normalization, and transaction-line validation.
 * All formatting/number conversion and period policies are injected by the composition root.
 */
(function (root) {
  'use strict'

  function createTransactionCalculatorDomain(dependencies) {
    if (!dependencies) {
      throw new Error('SiZisNur transaction calculator dependencies are required')
    }
    const {
      getRules,
      money,
      kilos,
      toNumber,
      toKg,
      currentPeriod,
      transactionCategories: TRANSACTION_CATEGORIES,
      maxInputLines: MAX_TRANSACTION_INPUT_LINES,
    } = dependencies
    if ([getRules, money, kilos, toNumber, toKg, currentPeriod].some((dependency) => typeof dependency !== 'function')) {
      throw new Error('SiZisNur transaction calculator ports are incomplete')
    }
    if (!Array.isArray(TRANSACTION_CATEGORIES) || !Number.isInteger(MAX_TRANSACTION_INPUT_LINES)) {
      throw new Error('SiZisNur transaction calculator policy dependencies are invalid')
    }

    function transactionLineKey(category, type = 'uang') {
      return category === 'Zakat Fitrah' ? `Zakat Fitrah|${type === 'beras' ? 'beras' : 'uang'}` : String(category || '')
    }

    function estimateZakat(category, type, units, assetsValue = 0, haulComplete = 'no', kafaratType = 'yamin', rule = getRules(), options = {}) {
      const cfg = rule || {}
      const count = Math.max(1, Number(units || 1))
      const goldPrice = Math.max(0, Number(cfg.goldPricePerGram ?? 1078608.56))
      const nisabGold = Math.max(0, Number(cfg.nisabGoldGram ?? 85))
      const nisabAnnual = goldPrice * nisabGold
      const nisabMonthly = nisabAnnual / 12
      const professionNisabMonthly = Math.max(0, Number(cfg.professionNisabMonthly ?? nisabMonthly))
      const professionNisabAnnual = professionNisabMonthly * 12
      const zakatRate = Math.max(0, Number(cfg.zakatRate ?? 2.5)) / 100
      const assets = Math.max(0, Number(assetsValue || 0))
      let due = 0
      let detail = ''
      let eligible = false
      let meals = 0
      let selectedType = type === 'beras' ? 'beras' : 'uang'

      switch (category) {
        case 'Zakat Fitrah':
          due = count * (selectedType === 'beras' ? Number(cfg.riceRate ?? 2.5) : Number(cfg.moneyRate ?? 45000))
          eligible = true
          detail = `${count} jiwa × tarif fitrah lembaga`
          break
        case 'Zakat Maal':
          selectedType = 'uang'
          eligible = haulComplete === 'yes' && assets >= nisabAnnual
          due = eligible ? assets * zakatRate : 0
          detail = `Nisab ${money(nisabAnnual)} (85 gram emas × harga acuan); wajib bila harta bersih mencapai nisab dan haul satu tahun terpenuhi`
          break
        case 'Zakat Profesi': {
          selectedType = 'uang'
          const annualIncome = options.professionPeriod === 'annual'
          const professionNisab = annualIncome ? professionNisabAnnual : professionNisabMonthly
          eligible = assets >= professionNisab
          due = eligible ? assets * zakatRate : 0
          detail = `${annualIncome ? 'Akumulasi penghasilan setahun' : 'Penghasilan bulanan'} dibandingkan nisab ${annualIncome ? 'tahunan' : 'bulanan'} ${money(professionNisab)}${annualIncome ? '' : ' (nisab tahunan ÷ 12)'}; kadar ${Number(cfg.zakatRate ?? 2.5)}%`
          break
        }
        case 'Fidyah':
          selectedType = 'uang'
          due = count * Number(cfg.fidyahRate ?? 65000)
          eligible = true
          detail = `${count} hari puasa × tarif fidyah lembaga per hari`
          break
        case 'Kafarat': {
          selectedType = 'uang'
          const isYamin = kafaratType === 'yamin'
          const needsPriorStageConfirmation = ['puasa', 'zihar'].includes(kafaratType)
          const feedingConfirmed = isYamin || options.kafaratFeedingConfirmed === 'yes'
          const mealCount = isYamin ? 10 : (needsPriorStageConfirmation && feedingConfirmed ? 60 : 0)
          meals = count * mealCount
          const mealRate = Number(cfg.kafaratMealRate ?? cfg.kafaratRate ?? 0)
          due = meals * mealRate
          eligible = mealCount > 0 && mealRate > 0
          detail = isYamin
            ? `${count} kasus × 10 porsi makan × ${money(mealRate)} per orang (opsi kafarat sumpah)`
            : needsPriorStageConfirmation && feedingConfirmed
              ? `${count} kasus × 60 porsi makan × ${money(mealRate)} per orang; opsi ini dipilih setelah tidak mampu menunaikan tahapan sebelumnya`
              : 'Opsi memberi makan 60 orang baru dihitung bila tidak mampu menunaikan tahapan sebelumnya. Pastikan kondisi kasus sesuai dan konsultasikan kepada pembimbing agama.'
          break
        }
        default:
          selectedType = 'uang'
          due = 0
          eligible = false
          detail = 'Infak/sedekah bersifat sukarela, tidak memiliki nilai kewajiban minimum.'
      }

      // Semua kategori dengan kewajiban terhitung memakai aturan yang sama:
      // pembayaran minimal harus memenuhi kewajiban dan kelebihannya dialihkan ke Infak/Sedekah.
      const splitExcessEligible = ['Zakat Fitrah', 'Zakat Maal', 'Zakat Profesi', 'Fidyah', 'Kafarat'].includes(category) && due > 0
      return {
        category, type: selectedType, count, due: Math.max(0, due), detail, eligible,
        nisabAnnual, nisabMonthly, professionNisabAnnual, professionNisabMonthly, meals, splitExcessEligible,
        unitLabel: selectedType === 'beras' ? 'kg' : 'Rp',
        note: category === 'Kafarat' && Number(cfg.kafaratMealRate ?? cfg.kafaratRate ?? 0) <= 0
          ? 'Tarif biaya makan kafarat belum diatur Admin lembaga; nominal belum dapat dihitung.'
          : category === 'Kafarat' && ['puasa', 'zihar'].includes(kafaratType) && options.kafaratFeedingConfirmed !== 'yes'
            ? 'Jumlah 60 orang tidak otomatis dihitung. Pilih konfirmasi tahapan hanya setelah dipastikan tidak mampu menunaikan tahapan kafarat sebelumnya.'
            : '',
      }
    }

    function transactionFormEstimate(data, rules = getRules()) {
      const category = data.category || 'Zakat Fitrah'
      const type = category === 'Zakat Fitrah' && data.type === 'beras' ? 'beras' : 'uang'
      const units = Math.max(1, Number(data.jiwa || 1))
      const assets = toNumber(data.assetsValue || 0)
      const estimate = estimateZakat(category, type, units, assets, data.haulComplete || 'no', data.kafaratType || 'yamin', rules, { professionPeriod: data.professionPeriod || 'monthly', kafaratFeedingConfirmed: data.kafaratFeedingConfirmed || 'no' })
      const paid = type === 'beras' ? toKg(data.value || 0) : toNumber(data.value || 0)
      const excess = estimate.due > 0 ? Math.max(0, paid - estimate.due) : 0
      const shortfall = estimate.due > 0 ? Math.max(0, estimate.due - paid) : 0
      return { ...estimate, type, paid, excess, shortfall }
    }

    function parseTransactionLineData(data = {}) {
      const indexed = new Map()
      Object.entries(data || {}).forEach(([key, value]) => {
        const match = key.match(/^lines\[(\d+)\]\[([A-Za-z]+)\]$/)
        if (!match) return
        const index = Number(match[1])
        if (!indexed.has(index)) indexed.set(index, {})
        indexed.get(index)[match[2]] = value
      })
      if (indexed.size) return [...indexed.entries()].sort((a, b) => a[0] - b[0]).map(([index, line]) => ({ ...line, _index: index }))
      // Compatibility for old saved drafts/tests that still use the original single-line field names.
      if (data && (data.category || data.value !== undefined)) return [{ ...data, _index: 0 }]
      return []
    }

    function lineEstimate(line, rules = getRules()) {
      return transactionFormEstimate({
        category: line.category || 'Zakat Fitrah', type: line.type || 'uang', jiwa: line.jiwa || 1,
        assetsValue: line.assetsValue || 0, value: line.value || 0, haulComplete: line.haulComplete || 'no',
        kafaratType: line.kafaratType || 'yamin', professionPeriod: line.professionPeriod || 'monthly',
        kafaratFeedingConfirmed: line.kafaratFeedingConfirmed || 'no',
      }, rules)
    }

    function transactionPaymentFromData(data, rules = getRules(), period = currentPeriod()) {
      const rows = parseTransactionLineData(data)
      if (!rows.length) throw new Error('Tambahkan minimal satu jenis pembayaran.')
      if (rows.length > MAX_TRANSACTION_INPUT_LINES) throw new Error(`Satu transaksi maksimal memuat ${MAX_TRANSACTION_INPUT_LINES} rincian jenis pembayaran.`)
      const seenCombinations = new Set()
      rows.forEach((row, index) => {
        const category = String(row.category || '').trim()
        if (!TRANSACTION_CATEGORIES.some(([value]) => value === category)) throw new Error(`Pilih jenis zakat yang valid pada baris ${index + 1}.`)
        if (category === 'Zakat Fitrah' && period?.isRamadan !== true) throw new Error('Zakat Fitrah hanya tersedia pada periode khusus bulan Ramadhan. Pilih jenis pembayaran lain untuk periode ini.')
        const type = category === 'Zakat Fitrah' && row.type === 'beras' ? 'beras' : 'uang'
        const key = transactionLineKey(category, type)
        if (seenCombinations.has(key)) {
          const detail = category === 'Zakat Fitrah' ? `Zakat Fitrah media ${type === 'beras' ? 'Beras' : 'Uang'}` : category
          throw new Error(`${detail} sudah memiliki rincian. Setiap jenis pembayaran hanya boleh diinput satu kali.`)
        }
        seenCombinations.add(key)
      })
      const lines = []
      const lineIndexes = new Map()
      const addOrAccumulateLine = (line) => {
        const key = transactionLineKey(line.category, line.type)
        const existingIndex = lineIndexes.get(key)
        if (existingIndex !== undefined) lines[existingIndex].value += line.value
        else { lineIndexes.set(key, lines.length); lines.push(line) }
      }
      const breakdown = []
      let paidMoney = 0, paidRice = 0, dueMoney = 0, dueRice = 0
      let excessMoney = 0, excessRice = 0, excessAllocatedMoney = 0, excessAllocatedRice = 0
      let fitrahUnits = 0, otherUnits = 0
      rows.forEach((row, index) => {
        const category = String(row.category || '').trim()
        const result = lineEstimate(row, rules)
        if (!Number.isFinite(result.paid) || result.paid <= 0) throw new Error(`Nominal pembayaran pada baris ${index + 1} harus lebih besar dari nol.`)
        if (result.due > 0 && result.paid + 0.001 < result.due) {
          const unit = result.type === 'beras' ? 'kg' : 'Rp'
          const dueText = result.type === 'beras' ? kilos(result.due) : money(result.due)
          const paidText = result.type === 'beras' ? kilos(result.paid) : money(result.paid)
          throw new Error(`Pembayaran ${category} pada rincian ${index + 1} belum memenuhi kewajiban. Minimal ${dueText}; nilai yang diinput ${paidText}. Pembayaran tidak boleh kurang.`)
        }
        const quantityBased = ['Zakat Fitrah', 'Fidyah', 'Kafarat'].includes(category)
        const quantity = quantityBased ? Number(row.jiwa || 1) : 1
        if (!Number.isInteger(quantity) || quantity < 1) throw new Error(`Jumlah jiwa / unit pada baris ${index + 1} harus bilangan bulat positif.`)
        const assetsBased = ['Zakat Maal', 'Zakat Profesi'].includes(category)
        const assetsValue = assetsBased ? toNumber(row.assetsValue || 0) : 0
        if (assetsBased && assetsValue <= 0) throw new Error(`Nilai harta bersih / penghasilan pada baris ${index + 1} harus lebih besar dari nol.`)
        if (result.type === 'beras') { paidRice += result.paid; dueRice += result.due; excessRice += result.excess }
        else { paidMoney += result.paid; dueMoney += result.due; excessMoney += result.excess }
        if (category === 'Zakat Fitrah') fitrahUnits += quantity
        else otherUnits += quantity
        // Kelebihan dari semua kategori dengan kewajiban positif hanya dapat
        // dialihkan ke Infak/Sedekah, tidak ditambahkan ke nilai zakat asal.
        const splitExcess = result.splitExcessEligible && result.excess > 0.001
        const zakatValue = splitExcess ? result.due : result.paid
        const unitLabel = category === 'Zakat Fitrah' ? 'jiwa' : category === 'Fidyah' ? 'hari' : category === 'Kafarat' ? 'kasus' : category === 'Zakat Profesi' ? (row.professionPeriod === 'annual' ? 'tahun penghasilan' : 'bulan penghasilan') : category === 'Zakat Maal' ? 'perhitungan harta' : ''
        addOrAccumulateLine({ category, type: result.type, value: zakatValue, quantity: unitLabel ? quantity : null, unitLabel, assetsValue })
        if (splitExcess) {
          addOrAccumulateLine({ category: 'Infak/Sedekah', type: result.type, value: result.excess, quantity: null, unitLabel: '' })
          if (result.type === 'beras') excessAllocatedRice += result.excess
          else excessAllocatedMoney += result.excess
        }
        breakdown.push({
          category, type: result.type, quantity, assetsValue, due: result.due,
          paid: result.paid, excess: result.excess, excessAllocated: splitExcess ? result.excess : 0,
          detail: result.detail, eligible: result.eligible, note: result.note || '',
          haulComplete: category === 'Zakat Maal' ? (row.haulComplete || 'no') : 'no',
          professionPeriod: category === 'Zakat Profesi' ? (row.professionPeriod || 'monthly') : 'monthly',
          kafaratType: category === 'Kafarat' ? (row.kafaratType || 'yamin') : 'yamin',
          kafaratFeedingConfirmed: category === 'Kafarat' ? (row.kafaratFeedingConfirmed || 'no') : 'no',
        })
      })
      const jiwa = fitrahUnits || otherUnits || 1
      const estimate = {
        due: dueMoney, dueMoney, dueRice, paid: paidMoney, paidMoney, paidRice,
        excess: excessMoney, excessMoney, excessRice, excessAllocated: excessAllocatedMoney,
        excessAllocatedMoney, excessAllocatedRice, category: breakdown.map((item) => item.category).join(', '),
        type: paidRice > 0 && paidMoney === 0 ? 'beras' : 'uang', breakdown,
      }
      return {
        lines, breakdown, jiwa, value: paidMoney, valueRice: paidRice, paidMoney, paidRice,
        excessAllocated: excessAllocatedMoney, excessAllocatedMoney, excessAllocatedRice,
        estimate,
      }
    }

    return Object.freeze({
      transactionLineKey,
      estimateZakat,
      transactionFormEstimate,
      parseTransactionLineData,
      lineEstimate,
      transactionPaymentFromData,
    })
  }

  root.__SIZISNUR_TRANSACTION_CALCULATOR_FACTORY = createTransactionCalculatorDomain
})(window)
