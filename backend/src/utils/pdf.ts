import PDFDocument from 'pdfkit';
import { logger } from './logger.js';

export interface TicketPdfData {
  ticketId: string;
  eventName: string;
  participantName: string;
  date: string;
  time: string;
  venue: string;
  category: string;
  seatLabel: string;
  price: number;
  currency: string;
  qrDataUrl: string;
  orderId: string;
}

/**
 * Generate an e-ticket PDF (SRS §9.3 / §9.4).
 * Returns a Node Buffer ready to stream to the client.
 */
export async function generateTicketPdf(data: TicketPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const chunks: Buffer[] = [];

      doc.on('data', (c) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header band
      doc.save();
      doc.rect(0, 0, doc.page.width, 90).fill('#0f172a');
      doc.fillColor('#ffffff').fontSize(22).font('Helvetica-Bold');
      doc.text('BILLET ÉLECTRONIQUE', 40, 32, { width: doc.page.width - 80 });
      doc.fontSize(11).font('Helvetica').fillColor('#cbd5e1');
      doc.text('Plateforme de Billetterie — Festival Culturel', 40, 58);
      doc.restore();

      doc.y = 120;

      // Event title
      doc.fillColor('#0f172a').fontSize(20).font('Helvetica-Bold');
      doc.text(data.eventName, 40, doc.y, { width: 360 });

      doc.moveDown(0.5);
      doc.fontSize(11).font('Helvetica').fillColor('#475569');
      doc.text(`N° billet : ${data.ticketId}`, 40, doc.y, { width: 360 });
      doc.text(`Commande : ${data.orderId}`, 40, doc.y, { width: 360 });

      doc.moveDown(0.8);

      const rows: [string, string][] = [
        ['Participant', data.participantName],
        ['Date', data.date],
        ['Heure', data.time],
        ['Lieu', data.venue],
        ['Catégorie', data.category],
        ['Place', data.seatLabel],
        ['Prix', `${data.price.toFixed(2)} ${data.currency}`],
      ];

      doc.font('Helvetica-Bold').fontSize(11);
      rows.forEach(([label, value]) => {
        const y = doc.y;
        doc.fillColor('#94a3b8').text(label.toUpperCase(), 40, y, { width: 130 });
        doc.fillColor('#0f172a').font('Helvetica').text(value, 170, y, { width: 230 });
        doc.font('Helvetica-Bold');
        doc.moveDown(0.6);
      });

      // QR code on the right
      doc.image(data.qrDataUrl, doc.page.width - 200, 130, { width: 150, height: 150 });
      doc.fontSize(9).fillColor('#64748b');
      doc.text(
        'Scannez ce QR Code à l’entrée pour valider votre billet.',
        doc.page.width - 200,
        290,
        { width: 160 },
      );

      // Footer
      doc.save();
      doc.rect(0, doc.page.height - 60, doc.page.width, 60).fill('#f1f5f9');
      doc.fillColor('#64748b').fontSize(9).font('Helvetica');
      doc.text(
        'Ce billet est personnel et incessible sauf via la plateforme. Toute reproduction est interdite. ' +
          'Conservez ce document jusqu’à la fin de l’événement.',
        40,
        doc.page.height - 50,
        { width: doc.page.width - 80, align: 'center' },
      );
      doc.restore();

      doc.end();
    } catch (err) {
      logger.error('PDF generation failed', { err });
      reject(err);
    }
  });
}
