import PDFDocument from 'pdfkit';
import type { EscalationReport, EscalationNote, ComplianceAction } from '../generated/prisma/index.js';

type EscalationWithRelations = EscalationReport & {
  notes: EscalationNote[];
  complianceActions: ComplianceAction[];
};

function escapeCsv(value: string | null | undefined): string {
  if (value == null) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export class ExportService {
  generatePdf(escalation: EscalationWithRelations): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const chunks: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(20).text('FEMS Escalation Report', { align: 'center' });
      doc.moveDown();
      doc.fontSize(10).fillColor('#666').text('Fire Extinguisher Management System – Compliance Report', {
        align: 'center',
      });
      doc.moveDown(1.5);
      doc.fillColor('#000');

      doc.fontSize(12).text(`Report Number: ${escalation.reportNumber}`);
      doc.text(`Status: ${escalation.status}`);
      doc.text(`Risk Level: ${escalation.riskLevel}`);
      doc.text(`Asset: ${escalation.assetCode || escalation.assetId}`);
      doc.text(`Customer ID: ${escalation.customerId}`);
      if (escalation.expirationDate) {
        doc.text(`Expiration Date: ${escalation.expirationDate.toISOString().slice(0, 10)}`);
      }
      if (escalation.assignedTo) doc.text(`Assigned To: ${escalation.assignedTo}`);
      doc.text(`Created: ${escalation.createdAt.toISOString()}`);
      doc.moveDown();

      doc.fontSize(14).text('Reason', { underline: true });
      doc.fontSize(11).text(escalation.reason);
      doc.moveDown();

      if (escalation.description) {
        doc.fontSize(14).text('Description', { underline: true });
        doc.fontSize(11).text(escalation.description);
        doc.moveDown();
      }

      doc.fontSize(14).text('Review Notes', { underline: true });
      doc.moveDown(0.5);
      if (escalation.notes.length === 0) {
        doc.fontSize(11).text('No notes recorded.');
      } else {
        for (const note of escalation.notes) {
          doc
            .fontSize(10)
            .fillColor('#444')
            .text(
              `[${note.createdAt.toISOString().slice(0, 16)}] ${note.createdBy || 'Unknown'}${note.isInternal ? ' (internal)' : ''}:`
            );
          doc.fontSize(11).fillColor('#000').text(note.content);
          doc.moveDown(0.5);
        }
      }
      doc.moveDown();

      doc.fontSize(14).text('Compliance Actions', { underline: true });
      doc.moveDown(0.5);
      if (escalation.complianceActions.length === 0) {
        doc.fontSize(11).text('No compliance actions recorded.');
      } else {
        for (const action of escalation.complianceActions) {
          doc.fontSize(11).text(`• ${action.actionType}: ${action.description}`);
          if (action.outcome) doc.fontSize(10).fillColor('#444').text(`  Outcome: ${action.outcome}`);
          doc.fillColor('#000');
        }
      }

      doc.moveDown(2);
      doc
        .fontSize(9)
        .fillColor('#888')
        .text(
          'This report is for internal compliance review only. No automatic contact with police, fire brigade, or emergency services is performed by this system.',
          { align: 'center' }
        );

      doc.end();
    });
  }

  generateCsv(escalations: EscalationWithRelations[]): string {
    const headers = [
      'reportNumber',
      'status',
      'riskLevel',
      'assetId',
      'assetCode',
      'customerId',
      'reason',
      'expirationDate',
      'assignedTo',
      'notesCount',
      'actionsCount',
      'createdAt',
    ];

    const rows = escalations.map((e) =>
      [
        escapeCsv(e.reportNumber),
        escapeCsv(e.status),
        escapeCsv(e.riskLevel),
        escapeCsv(e.assetId),
        escapeCsv(e.assetCode),
        escapeCsv(e.customerId),
        escapeCsv(e.reason),
        escapeCsv(e.expirationDate?.toISOString().slice(0, 10)),
        escapeCsv(e.assignedTo),
        String(e.notes.length),
        String(e.complianceActions.length),
        escapeCsv(e.createdAt.toISOString()),
      ].join(',')
    );

    return [headers.join(','), ...rows].join('\n');
  }
}
