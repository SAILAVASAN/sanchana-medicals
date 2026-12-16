/**
 * Generates sequential document numbers inside an active Prisma transaction.
 * Format: PREFIX-YYYY-00001 (e.g., INV-2026-00001)
 */
async function nextDocumentNumber(tx, docType, defaultPrefix) {
  const year = String(new Date().getFullYear());
  const existing = await tx.invoiceSequence.findUnique({
    where: { docType_fiscalYear: { docType, fiscalYear: year } },
  });

  let updated;
  if (!existing) {
    updated = await tx.invoiceSequence.create({
      data: {
        docType,
        prefix: defaultPrefix,
        fiscalYear: year,
        lastNumber: 1,
      },
    });
  } else {
    updated = await tx.invoiceSequence.update({
      where: { id: existing.id },
      data: { lastNumber: { increment: 1 } },
    });
  }

  const padded = String(updated.lastNumber).padStart(5, '0');
  return `${updated.prefix}-${year}-${padded}`;
}

module.exports = { nextDocumentNumber };
