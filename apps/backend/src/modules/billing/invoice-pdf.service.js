const PDFDocument = require('pdfkit');
function formatRs(paise) {
  return `Rs. ${((paise || 0) / 100).toFixed(2)}`;
}

function drawMedicalLogo(doc, cx, cy, radius) {
  doc.save();
  // Outer gold ring & soft mint circle
  doc.circle(cx, cy, radius).fillAndStroke('#f0fdf4', '#b78628');
  // Green medical cross
  const arm = radius * 0.68;
  const thick = radius * 0.26;
  doc.fillColor('#0f6b4b');
  doc.rect(cx - thick / 2, cy - arm, thick, arm * 2).fill();
  doc.rect(cx - arm, cy - thick / 2, arm * 2, thick).fill();
  // Subtle gold center line
  doc.strokeColor('#fde68a').lineWidth(1).moveTo(cx, cy - arm * 0.65).lineTo(cx, cy + arm * 0.65).stroke();
  doc.restore();
  doc.fillColor('#000000').strokeColor('#000000');
}

function formatDate(d) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatExpiry(d) {
  if (!d) return '';
  const dt = new Date(d);
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yy = String(dt.getFullYear()).slice(-2);
  return `${mm}/${yy}`;
}

function numberToIndianWords(num) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (n) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ' ' + ones[n % 10] : ''}`);
  const threeDigits = (n) => {
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? ones[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`;
  };

  if (num === 0) return 'Zero';
  let n = Math.floor(num);
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;

  const parts = [];
  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (n) parts.push(threeDigits(n));
  return parts.join(' ').trim();
}

function amountInWords(paise) {
  const rupees = Math.floor(paise / 100);
  const remPaise = paise % 100;
  let str = `INR ${numberToIndianWords(rupees)}`;
  if (remPaise > 0) {
    str += ` and ${numberToIndianWords(remPaise)} Paise`;
  }
  return `${str} Only.`;
}

function generateInvoicePdfBuffer(sale, settings, format = 'A4') {
  return new Promise((resolve, reject) => {
    const isThermal = format === 'THERMAL';
    const doc = new PDFDocument({
      size: isThermal ? [226, 650] : 'A4',
      margin: isThermal ? 10 : 28,
    });

    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (isThermal) {
      drawMedicalLogo(doc, 113, 24, 14);
      doc.y = 42;
      doc.fontSize(10).font('Helvetica-Bold').text(settings.shopName, { align: 'center' });
      doc.fontSize(7).font('Helvetica').text(settings.address, { align: 'center' });
      doc.text(`Ph: ${settings.phone} | GSTIN: ${settings.gstin}`, { align: 'center' });
      doc.text(`DL No: ${settings.drugLicenseNo}`, { align: 'center' });
      doc.moveDown(0.5);
      doc.text('------------------------------------------');
      doc.fontSize(8).text(`Inv: ${sale.invoiceNo}   Date: ${formatDate(sale.invoiceDate)}`);
      doc.text(`Customer: ${sale.customer?.name || sale.patientName || 'Walk-in'}`);
      if (sale.doctorName) doc.text(`Doctor: ${sale.doctorName}`);
      doc.text('------------------------------------------');

      doc.font('Helvetica-Bold').fontSize(7).text('Item               Qty   Rate    Amt');
      doc.font('Helvetica');
      for (const item of sale.items) {
        doc.text(item.medicine.name.slice(0, 22));
        doc.text(
          `  B:${item.batch.batchNo} Exp:${formatExpiry(item.batch.expiryDate)}  x${item.quantity}  ${(
            item.unitPricePaise / 100
          ).toFixed(2)}  ${(item.lineTotalPaise / 100).toFixed(2)}`
        );
      }
      doc.text('------------------------------------------');
      const thermalGross = sale.items.reduce((s, i) => s + i.quantity * i.unitPricePaise, 0);
      doc.text(`Gross: ${formatRs(thermalGross)}`);
      if (sale.discountPaise > 0) {
        doc.text(`Discount (-): -${formatRs(sale.discountPaise)}`);
      }
      doc.text(`Taxable: ${formatRs(sale.subtotalPaise)}`);
      if (sale.igstPaise > 0) {
        doc.text(`IGST: ${formatRs(sale.igstPaise)}`);
      } else {
        doc.text(`CGST: ${formatRs(sale.cgstPaise)}   SGST: ${formatRs(sale.sgstPaise)}`);
      }
      if (sale.roundOffPaise !== 0) doc.text(`Round Off: ${formatRs(sale.roundOffPaise)}`);
      doc.font('Helvetica-Bold').fontSize(10).text(`TOTAL: ${formatRs(sale.totalPaise)}`);
      doc.font('Helvetica').fontSize(7);
      const modes = sale.payments.map((p) => `${p.paymentMode}: ${formatRs(p.amountPaise)}`).join(', ');
      doc.text(`Paid via: ${modes}`);
      doc.moveDown(0.5);
      doc.text('Thank you! Visit Again.', { align: 'center' });
    } else {
      // Clean modern A4 Medical Bill / Invoice
      const left = 28;
      const right = 567;
      const width = right - left;

      // Outer header card with soft emerald top band
      const topBoxY = 28;
      doc.rect(left, topBoxY, width, 54).fillAndStroke('#f0fdf4', '#cbd5e1');
      doc.rect(left, topBoxY + 54, width, 66).fillAndStroke('#ffffff', '#cbd5e1');

      drawMedicalLogo(doc, left + 26, topBoxY + 27, 18);

      const headerTextX = left + 52;
      doc.fillColor('#0f3d2e').fontSize(15).font('Helvetica-Bold').text(settings.shopName, headerTextX, topBoxY + 9);
      doc.fillColor('#374151').fontSize(8).font('Helvetica').text(
        `${settings.address}  |  Ph: ${settings.phone}`,
        headerTextX,
        topBoxY + 28,
        { width: width - 140 }
      );
      doc.text(
        `GSTIN: ${settings.gstin}  |  DL No: ${settings.drugLicenseNo}`,
        headerTextX,
        topBoxY + 40
      );

      // Clean "INVOICE" pill badge on top-right
      doc.roundedRect(right - 92, topBoxY + 12, 80, 22, 4).fillAndStroke('#0f6b4b', '#0f6b4b');
      doc.fillColor('#ffffff').fontSize(9).font('Helvetica-Bold').text('MEDICAL BILL', right - 92, topBoxY + 19, {
        width: 80,
        align: 'center',
      });

      doc.strokeColor('#cbd5e1').moveTo(355, topBoxY + 54).lineTo(355, topBoxY + 120).stroke();

      // Customer block
      doc.fillColor('#6b7280').fontSize(7.5).font('Helvetica-Bold').text('BILLED TO', left + 10, topBoxY + 61);
      doc.fillColor('#111827').fontSize(10.5).font('Helvetica-Bold').text(
        sale.customer?.name || sale.patientName || 'Walk-in Customer',
        left + 10,
        topBoxY + 73
      );
      doc.fillColor('#374151').fontSize(8).font('Helvetica');
      if (sale.customer?.address) doc.text(sale.customer.address, left + 10, topBoxY + 87, { width: 310 });
      doc.text(
        `Phone: ${sale.customer?.phone || 'N/A'}${sale.customer?.gstin ? `  |  GSTIN: ${sale.customer.gstin}` : ''}`,
        left + 10,
        topBoxY + 98
      );
      if (sale.doctorName) doc.text(`Prescribed By: ${sale.doctorName}`, left + 10, topBoxY + 108);

      // Invoice meta block
      doc.fillColor('#4b5563').fontSize(8).font('Helvetica-Bold').text('Invoice No:', 365, topBoxY + 62);
      doc.fillColor('#111827').font('Helvetica-Bold').text(sale.invoiceNo, 432, topBoxY + 62);
      doc.fillColor('#4b5563').font('Helvetica-Bold').text('Date:', 365, topBoxY + 76);
      doc.fillColor('#111827').font('Helvetica').text(formatDate(sale.invoiceDate), 432, topBoxY + 76);
      doc.fillColor('#4b5563').font('Helvetica-Bold').text('Tax Type:', 365, topBoxY + 90);
      doc.fillColor('#111827').font('Helvetica').text(sale.supplyType === 'INTER_STATE' ? 'Inter-State (IGST)' : 'Intra-State (CGST+SGST)', 432, topBoxY + 90);
      doc.fillColor('#4b5563').font('Helvetica-Bold').text('Payment:', 365, topBoxY + 104);
      doc.fillColor('#0f6b4b').font('Helvetica-Bold').text(sale.paymentStatus, 432, topBoxY + 104);

      // Items Table
      const tableTop = topBoxY + 126;
      doc.rect(left, tableTop, width, 22).fillAndStroke('#0f6b4b', '#0f6b4b');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(7.5);
      const cols = [
        { label: 'Sr', x: left + 4 },
        { label: 'Item Description', x: left + 22 },
        { label: 'Batch No', x: left + 142 },
        { label: 'Exp', x: left + 190 },
        { label: 'HSN', x: left + 224 },
        { label: 'Qty', x: left + 256 },
        { label: 'MRP', x: left + 280 },
        { label: 'Rate', x: left + 314 },
        { label: 'Disc', x: left + 348 },
        { label: 'Taxable', x: left + 378 },
        { label: 'GST%', x: left + 418 },
        { label: 'CGST', x: left + 446 },
        { label: 'SGST', x: left + 478 },
        { label: 'Total', x: left + 508 },
      ];
      cols.forEach((c) => doc.text(c.label, c.x, tableTop + 7));

      let rowY = tableTop + 26;
      doc.font('Helvetica').fontSize(7.5);
      const hsnSummary = {};

      sale.items.forEach((item, idx) => {
        if (idx % 2 === 1) {
          doc.rect(left, rowY - 3, width, 16).fill('#f8faf9');
        }
        doc.fillColor('#111827');

        const hsn = item.medicine.hsnCode || '3004';
        const key = `${hsn}_${item.gstRateBps}`;
        if (!hsnSummary[key]) {
          hsnSummary[key] = { hsn, rateBps: item.gstRateBps, taxable: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 };
        }
        hsnSummary[key].taxable += item.taxablePaise;
        hsnSummary[key].cgst += item.cgstPaise;
        hsnSummary[key].sgst += item.sgstPaise;
        hsnSummary[key].igst += item.igstPaise;
        hsnSummary[key].totalTax += item.taxPaise;

        doc.text(String(idx + 1), cols[0].x, rowY);
        doc.text(item.medicine.name.slice(0, 24), cols[1].x, rowY);
        doc.text(item.batch.batchNo, cols[2].x, rowY);
        doc.text(formatExpiry(item.batch.expiryDate), cols[3].x, rowY);
        doc.text(hsn, cols[4].x, rowY);
        doc.text(String(item.quantity), cols[5].x, rowY);
        doc.text((item.mrpPaise / 100).toFixed(2), cols[6].x, rowY);
        doc.text((item.unitPricePaise / 100).toFixed(2), cols[7].x, rowY);
        doc.text((item.discountPaise / 100).toFixed(2), cols[8].x, rowY);
        doc.text((item.taxablePaise / 100).toFixed(2), cols[9].x, rowY);
        doc.text(`${(item.gstRateBps / 100).toFixed(0)}%`, cols[10].x, rowY);
        doc.text((item.cgstPaise / 100).toFixed(2), cols[11].x, rowY);
        doc.text((item.sgstPaise / 100).toFixed(2), cols[12].x, rowY);
        doc.text((item.lineTotalPaise / 100).toFixed(2), cols[13].x, rowY);
        rowY += 16;
      });

      const summaryTop = Math.max(rowY + 20, 420);
      doc.strokeColor('#cbd5e1').rect(left, tableTop, width, summaryTop - tableTop).stroke();

      // HSN/SAC Summary Table & Totals Box
      const summaryHeight = 115;
      doc.rect(left, summaryTop, width, summaryHeight).stroke();
      doc.moveTo(355, summaryTop).lineTo(355, summaryTop + summaryHeight).stroke();

      doc.rect(left, summaryTop, 355 - left, 18).fillAndStroke('#f8faf9', '#cbd5e1');
      doc.fillColor('#374151').font('Helvetica-Bold').fontSize(7.5);
      doc.text('HSN/SAC', left + 6, summaryTop + 6);
      doc.text('Taxable', left + 65, summaryTop + 6);
      doc.text('CGST', left + 125, summaryTop + 6);
      doc.text('SGST', left + 185, summaryTop + 6);
      doc.text('Total Tax', left + 250, summaryTop + 6);

      let hsnY = summaryTop + 23;
      doc.fillColor('#111827').font('Helvetica').fontSize(7.5);
      Object.values(hsnSummary).forEach((h) => {
        doc.text(h.hsn, left + 6, hsnY);
        doc.text((h.taxable / 100).toFixed(2), left + 65, hsnY);
        doc.text((h.cgst / 100).toFixed(2), left + 125, hsnY);
        doc.text((h.sgst / 100).toFixed(2), left + 185, hsnY);
        doc.text((h.totalTax / 100).toFixed(2), left + 250, hsnY);
        hsnY += 13;
      });

      // Right totals
      const grossTotalPaise = sale.items.reduce((s, i) => s + i.quantity * i.unitPricePaise, 0);
      doc.fillColor('#374151').fontSize(8.5).font('Helvetica');
      doc.text('Gross Amount:', 365, summaryTop + 8);
      doc.text(formatRs(grossTotalPaise), 480, summaryTop + 8, { align: 'right', width: 78 });
      doc.fillColor('#0f6b4b').text('Discount (-):', 365, summaryTop + 22);
      doc.text(`- ${formatRs(sale.discountPaise)}`, 480, summaryTop + 22, { align: 'right', width: 78 });
      doc.fillColor('#374151').text('Taxable Value:', 365, summaryTop + 36);
      doc.text(formatRs(sale.subtotalPaise), 480, summaryTop + 36, { align: 'right', width: 78 });
      if (sale.igstPaise > 0) {
        doc.text('IGST:', 365, summaryTop + 50);
        doc.text(formatRs(sale.igstPaise), 480, summaryTop + 50, { align: 'right', width: 78 });
      } else {
        doc.text('CGST:', 365, summaryTop + 50);
        doc.text(formatRs(sale.cgstPaise), 480, summaryTop + 50, { align: 'right', width: 78 });
        doc.text('SGST:', 365, summaryTop + 64);
        doc.text(formatRs(sale.sgstPaise), 480, summaryTop + 64, { align: 'right', width: 78 });
      }
      doc.text('Round Off (+/-):', 365, summaryTop + 78);
      doc.text(formatRs(sale.roundOffPaise), 480, summaryTop + 78, { align: 'right', width: 78 });

      doc.rect(355, summaryTop + 92, right - 355, 23).fillAndStroke('#f0fdf4', '#cbd5e1');
      doc.fillColor('#0f6b4b').font('Helvetica-Bold').fontSize(10);
      doc.text('Invoice Total:', 365, summaryTop + 98);
      doc.text(formatRs(sale.totalPaise), 480, summaryTop + 98, { align: 'right', width: 78 });

      // Amount in words + footer
      const wordsY = summaryTop + summaryHeight;
      doc.strokeColor('#cbd5e1').rect(left, wordsY, width, 24).stroke();
      doc.fillColor('#374151').font('Helvetica-Bold').fontSize(8).text('Amount In Words:', left + 8, wordsY + 8);
      doc.fillColor('#111827').font('Helvetica').text(amountInWords(sale.totalPaise), left + 98, wordsY + 8);

      const footerY = wordsY + 24;
      doc.rect(left, footerY, width, 60).stroke();
      doc.fillColor('#374151').fontSize(7.5).font('Helvetica-Bold').text('Terms & Conditions:', left + 8, footerY + 6);
      doc.font('Helvetica').text('1. Once goods sold cannot be taken back without original invoice.', left + 8, footerY + 18);
      doc.text('2. Check batch number & expiry before leaving the counter.', left + 8, footerY + 29);
      const modes = sale.payments.map((p) => `${p.paymentMode}: ${formatRs(p.amountPaise)}`).join(' | ');
      doc.text(`Payment: ${modes}`, left + 8, footerY + 43);

      doc.fillColor('#0f3d2e').font('Helvetica-Bold').text(`For ${settings.shopName}`, 390, footerY + 8, { align: 'right', width: 165 });
      doc.fillColor('#4b5563').font('Helvetica').text('Authorized Signatory', 390, footerY + 42, { align: 'right', width: 165 });
    }

    doc.end();
  });
}

module.exports = { generateInvoicePdfBuffer };
