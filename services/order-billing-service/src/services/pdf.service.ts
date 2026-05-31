import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { Invoice, Order, OrderItem } from '../generated/prisma/index.js';

const INVOICES_DIR = path.resolve(process.cwd(), 'invoices');

export function ensureInvoicesDir(): void {
  if (!fs.existsSync(INVOICES_DIR)) {
    fs.mkdirSync(INVOICES_DIR, { recursive: true });
  }
}

interface InvoicePdfInput {
  invoice: Invoice;
  order: Order;
  items: OrderItem[];
}

export async function generateInvoicePdf(input: InvoicePdfInput): Promise<string> {
  ensureInvoicesDir();

  const filename = `${input.invoice.invoiceNumber}.pdf`;
  const filePath = path.join(INVOICES_DIR, filename);
  const pdfUrl = `/invoices/${filename}`;

  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    const accent = '#C0392B';
    const dark = '#2C3E50';
    const muted = '#7F8C8D';

    doc.rect(0, 0, doc.page.width, 110).fill(accent);
    doc.fillColor('#FFFFFF').fontSize(26).font('Helvetica-Bold').text(input.invoice.companyName, 50, 40);
    doc.fontSize(10).font('Helvetica').text('Fire Safety Equipment & Services', 50, 72);

    doc.fillColor(dark).fontSize(28).font('Helvetica-Bold').text('INVOICE', 400, 45, { align: 'right', width: 145 });
    doc.fontSize(10).font('Helvetica').fillColor(muted)
      .text(`# ${input.invoice.invoiceNumber}`, 400, 78, { align: 'right', width: 145 });

    doc.moveDown(4);
    const infoY = 130;

    doc.fillColor(dark).fontSize(11).font('Helvetica-Bold').text('Bill To', 50, infoY);
    doc.font('Helvetica').fontSize(10).fillColor('#34495E')
      .text(input.invoice.customerName, 50, infoY + 18)
      .text(input.invoice.customerEmail || '', 50, infoY + 33)
      .text(input.invoice.customerPhone || '', 50, infoY + 48)
      .text(input.invoice.customerAddress || '', 50, infoY + 63, { width: 220 });

    doc.fillColor(dark).fontSize(11).font('Helvetica-Bold').text('From', 320, infoY);
    doc.font('Helvetica').fontSize(10).fillColor('#34495E')
      .text(input.invoice.companyName, 320, infoY + 18)
      .text(input.invoice.companyAddress, 320, infoY + 33, { width: 220 })
      .text(input.invoice.companyPhone, 320, infoY + 63)
      .text(input.invoice.companyEmail, 320, infoY + 78);

    doc.fillColor(dark).font('Helvetica-Bold').fontSize(10)
      .text(`Invoice Date: ${input.invoice.invoiceDate.toISOString().slice(0, 10)}`, 50, infoY + 110)
      .text(`Due Date: ${input.invoice.dueDate.toISOString().slice(0, 10)}`, 50, infoY + 125)
      .text(`Order: ${input.order.orderNumber}`, 50, infoY + 140)
      .text(`Payment: ${input.invoice.paymentMethod}`, 320, infoY + 110)
      .text(`Status: ${input.invoice.paymentStatus}`, 320, infoY + 125);

    const tableTop = infoY + 175;
    doc.rect(50, tableTop, 495, 24).fill('#ECF0F1');
    doc.fillColor(dark).font('Helvetica-Bold').fontSize(10)
      .text('Item', 58, tableTop + 7)
      .text('Qty', 300, tableTop + 7)
      .text('Unit Price', 360, tableTop + 7)
      .text('Total', 470, tableTop + 7);

    let rowY = tableTop + 30;
    doc.font('Helvetica').fontSize(10).fillColor('#2C3E50');

    for (const item of input.items) {
      doc.text(item.productName, 58, rowY, { width: 230 })
        .text(String(item.quantity), 300, rowY)
        .text(formatMoney(Number(item.unitPrice)), 360, rowY)
        .text(formatMoney(Number(item.lineTotal)), 470, rowY);
      rowY += 22;
      doc.moveTo(50, rowY - 6).lineTo(545, rowY - 6).strokeColor('#ECF0F1').stroke();
    }

    rowY += 10;
    doc.font('Helvetica').fontSize(10)
      .text('Subtotal', 360, rowY)
      .text(formatMoney(Number(input.invoice.subtotal)), 470, rowY);
    rowY += 18;
    doc.text(`Tax (${Number(input.invoice.taxRate)}%)`, 360, rowY)
      .text(formatMoney(Number(input.invoice.taxAmount)), 470, rowY);
    rowY += 22;
    doc.rect(340, rowY - 4, 205, 28).fill(accent);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(12)
      .text('Total Due', 360, rowY + 4)
      .text(formatMoney(Number(input.invoice.totalAmount)), 470, rowY + 4);

    doc.fillColor(muted).font('Helvetica').fontSize(9)
      .text('Thank you for choosing FireSafe Solutions. Please retain this invoice for your records.', 50, 720, { width: 495, align: 'center' })
      .text('Authorized Signature: ___________________________', 50, 760)
      .text('Questions? Contact our billing team at ' + input.invoice.companyEmail, 50, 785, { width: 495, align: 'center' });

    doc.end();
    stream.on('finish', () => resolve());
    stream.on('error', reject);
  });

  return pdfUrl;
}

function formatMoney(amount: number): string {
  return `RWF ${amount.toLocaleString('en-RW', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

export function getInvoiceFilePath(invoiceNumber: string): string {
  return path.join(INVOICES_DIR, `${invoiceNumber}.pdf`);
}

export { INVOICES_DIR };
