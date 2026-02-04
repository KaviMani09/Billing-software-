const clampCurrency = (value) => {
  if (Number.isNaN(value) || !Number.isFinite(value)) {
    return 0
  }
  return Math.max(0, Number(value))
}

const calcDiscount = (base, { type = 'percent', value = 0 } = {}) => {
  const safeBase = clampCurrency(base)
  const safeValue = clampCurrency(value)
  if (safeBase === 0 || safeValue === 0) {
    return 0
  }
  if (type === 'fixed') {
    return Math.min(safeValue, safeBase)
  }
  return (safeBase * safeValue) / 100
}

const calcTax = (base, { type = 'percent', value = 0 } = {}) => {
  const safeBase = clampCurrency(base)
  const safeValue = clampCurrency(value)
  if (safeBase === 0 || safeValue === 0) {
    return 0
  }
  if (type === 'fixed') {
    return safeValue
  }
  return (safeBase * safeValue) / 100
}

export const computeInvoiceTotals = (invoice) => {
  const items = invoice.items || []
  let subtotal = 0
  let itemDiscountTotal = 0
  let itemTaxTotal = 0

  const normalizedItems = items.map((item, index) => {
    const quantity = clampCurrency(item.quantity || 0)
    const unitPrice = clampCurrency(item.unitPrice || 0)
    const lineSubtotal = quantity * unitPrice

    const discount = calcDiscount(lineSubtotal, {
      type: item.discountType || 'percent',
      value: item.discountValue ?? 0,
    })

    const taxableBase = Math.max(0, lineSubtotal - discount)

    const tax = calcTax(taxableBase, {
      type: item.taxType || 'percent',
      value: item.taxValue ?? 0,
    })

    const lineTotal = Math.max(0, taxableBase + tax)

    subtotal += lineSubtotal
    itemDiscountTotal += discount
    itemTaxTotal += tax

    return {
      ...item,
      position: item.position ?? index + 1,
      quantity,
      unitPrice,
      lineSubtotal: Number(lineSubtotal.toFixed(2)),
      lineDiscount: Number(discount.toFixed(2)),
      lineTax: Number(tax.toFixed(2)),
      lineTotal: Number(lineTotal.toFixed(2)),
    }
  })

  const netAfterItemDiscount = Math.max(0, subtotal - itemDiscountTotal)

  const invoiceDiscount = calcDiscount(netAfterItemDiscount, {
    type: invoice.discountType || 'percent',
    value: invoice.discountValue ?? 0,
  })

  const baseAfterInvoiceDiscount = Math.max(0, netAfterItemDiscount - invoiceDiscount)

  const invoiceTax = calcTax(baseAfterInvoiceDiscount, {
    type: invoice.taxType || 'percent',
    value: invoice.taxValue ?? 0,
  })

  const grandTotal = Math.max(0, baseAfterInvoiceDiscount + invoiceTax)

  return {
    items: normalizedItems,
    subtotal: Number(subtotal.toFixed(2)),
    itemDiscountTotal: Number(itemDiscountTotal.toFixed(2)),
    itemTaxTotal: Number(itemTaxTotal.toFixed(2)),
    invoiceDiscount: Number(invoiceDiscount.toFixed(2)),
    invoiceTax: Number(invoiceTax.toFixed(2)),
    totalDiscount: Number((itemDiscountTotal + invoiceDiscount).toFixed(2)),
    totalTax: Number((itemTaxTotal + invoiceTax).toFixed(2)),
    grandTotal: Number(grandTotal.toFixed(2)),
    netAfterItemDiscount: Number(netAfterItemDiscount.toFixed(2)),
    baseAfterInvoiceDiscount: Number(baseAfterInvoiceDiscount.toFixed(2)),
  }
}


