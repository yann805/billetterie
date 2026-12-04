/**
 * Seed script — creates initial admin/agent accounts and demo events.
 * Run with: npm run seed
 */
import { connectDB, closeDB } from '../src/config/db.js';
import { User, Event, EventCategory, Seat, Festival } from '../src/models/index.js';
import { hashPassword } from '../src/utils/password.js';
import { logger } from '../src/utils/logger.js';

async function seed(): Promise<void> {
  await connectDB();

  logger.info('Seeding database...');

  // ---- Users ----------------------------------------------------------
  const users = [
    {
      firstName: 'Super',
      lastName: 'Admin',
      email: 'superadmin@billetterie.test',
      password: 'SuperAdmin123!',
      role: 'superadmin',
    },
    {
      firstName: 'Admin',
      lastName: 'Principal',
      email: 'admin@billetterie.test',
      password: 'Admin123!',
      role: 'admin',
    },
    {
      firstName: 'Agent',
      lastName: 'Contrôle',
      email: 'agent@billetterie.test',
      password: 'Agent123!',
      role: 'agent',
    },
    {
      firstName: 'Acheteur',
      lastName: 'Test',
      email: 'client@billetterie.test',
      password: 'Client123!',
      role: 'customer',
    },
  ];

  const createdUsers = [];
  for (const u of users) {
    const existing = await User.findOne({ email: u.email });
    const passwordHash = await hashPassword(u.password);
    if (existing) {
      existing.passwordHash = passwordHash;
      existing.role = u.role as any;
      existing.isActive = true;
      existing.isEmailVerified = true;
      await existing.save();
      createdUsers.push(existing);
      logger.info(`Reset demo user: ${u.email} (${u.role}) — password: ${u.password}`);
      continue;
    }
    const user = await User.create({
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      passwordHash,
      role: u.role,
      isActive: true,
      isEmailVerified: true,
    });
    createdUsers.push(user);
    logger.info(`Created user: ${u.email} (${u.role}) — password: ${u.password}`);
  }

  const adminUser = createdUsers.find((u) => u.email === 'admin@billetterie.test')!;
  const agentUser = createdUsers.find((u) => u.email === 'agent@billetterie.test')!;

  // ---- Festival -------------------------------------------------------
  const festival = await Festival.findOneAndUpdate(
    { slug: 'festival-des-lumieres-2026' },
    {
      name: 'Festival des Lumières 2026',
      slug: 'festival-des-lumieres-2026',
      description: 'Un festival culturel majeur célébrant musique, danse et théâtre.',
      startDate: new Date('2026-12-01'),
      endDate: new Date('2026-12-07'),
      venue: 'Palais de la Culture',
      city: 'Abidjan',
      country: 'Côte d’Ivoire',
      organizer: 'Association Culture+',
      isActive: true,
    },
    { upsert: true, new: true },
  );

  // ---- Events ---------------------------------------------------------
  const eventsData = [
    {
      name: 'Concert Symphonique — Nuit des Étoiles',
      category: 'Concerts',
      description: 'Un grand concert symphonique avec orchestre philharmonique.',
      longDescription:
        'Profitez d’une soirée exceptionnelle avec l’Orchestre Philharmonique National. Au programme : les plus grands chefs-d’œuvre de la musique classique et contemporaine, interprétés par 80 musiciens sur scène.',
      organizer: 'Association Culture+',
      venue: 'Palais de la Culture',
      city: 'Abidjan',
      address: 'Bd Valery Giscard d’Estaing, Abidjan',
      startDate: new Date('2026-12-03T20:00:00Z'),
      endDate: new Date('2026-12-03T23:00:00Z'),
      doorTime: new Date('2026-12-03T19:00:00Z'),
      currency: 'XOF',
      status: 'sales_open',
      isFeatured: true,
      salesOpenAt: new Date('2026-11-01T00:00:00Z'),
      conditionsAccess: 'Billet nominatif. Pièce d’identité requise à l’entrée. Interdit aux moins de 6 ans.',
      practicalInfo: 'Parking gratuit. Vestiaire payant. Restauration sur place.',
      tags: ['symphonique', 'classique', 'orchestre'],
    },
    {
      name: 'Soirée Afrobeat Live',
      category: 'Musique',
      description: 'Les stars de l’Afrobeat sur une même scène.',
      longDescription:
        'Une nuit explosive avec les têtes d’affiche de l’Afrobeat moderne. Danse, énergie et rythmes enflammés pour une soirée inoubliable.',
      organizer: 'Afro Productions',
      venue: 'Stade Félix Houphouët-Boigny',
      city: 'Abidjan',
      startDate: new Date('2026-12-05T19:00:00Z'),
      endDate: new Date('2026-12-05T23:30:00Z'),
      doorTime: new Date('2026-12-05T18:00:00Z'),
      currency: 'XOF',
      status: 'published',
      isFeatured: true,
      salesOpenAt: new Date('2026-11-15T00:00:00Z'),
      conditionsAccess: 'Billet nominatif. Pas de摄影 professionnel.',
      practicalInfo: 'Stade accessible en bus et taxi. Billetterie sur place.',
      tags: ['afrobeat', 'live', 'danse'],
    },
    {
      name: 'Pièce de Théâtre — Les Racines',
      category: 'Théâtre',
      description: 'Une création originale autour de la mémoire et de l’identité.',
      longDescription:
        'La troupe Les Racines présente sa nouvelle création, un voyage théâtral entre tradition et modernité. Texte inédit, mise en scène épurée.',
      organizer: 'Troupe Les Racines',
      venue: 'Théâtre National',
      city: 'Abidjan',
      startDate: new Date('2026-12-06T18:00:00Z'),
      endDate: new Date('2026-12-06T20:30:00Z'),
      doorTime: new Date('2026-12-06T17:30:00Z'),
      currency: 'XOF',
      status: 'sales_open',
      isFeatured: false,
      conditionsAccess: 'Billet nominatif. Silence demandé pendant la représentation.',
      practicalInfo: 'Bar et petite restauration dans le hall.',
      tags: ['theatre', 'creation'],
    },
    {
      name: 'Festival de Danse Contemporaine',
      category: 'Danse',
      description: 'Trois jours de performances de danse contemporaine.',
      longDescription:
        'Le rendez-vous annuel de la danse contemporaine africaine. Compagnies invitées, ateliers et rencontres professionnelles.',
      organizer: 'Danse Vivante',
      venue: 'Centre Culturel Français',
      city: 'Abidjan',
      startDate: new Date('2026-12-04T16:00:00Z'),
      endDate: new Date('2026-12-06T22:00:00Z'),
      currency: 'XOF',
      status: 'published',
      isFeatured: true,
      salesOpenAt: new Date('2026-11-20T00:00:00Z'),
      conditionsAccess: 'Tous publics.',
      practicalInfo: 'Ateliers sur inscription.',
      tags: ['danse', 'contemporain'],
    },
  ];

  for (const ed of eventsData) {
    const slugBase = ed.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

    let event = await Event.findOne({ name: ed.name });
    if (!event) {
      event = await Event.create({
        ...ed,
        slug,
        festivalId: festival._id,
        priceFrom: 5000,
        totalSeats: 0,
        seatsAvailable: 0,
        seatsSold: 0,
        viewCount: Math.floor(Math.random() * 5000),
        popularityScore: Math.floor(Math.random() * 100),
      });
    }

    // Categories for each event
    const catDefs = [
      { name: 'VIP', price: 50000, totalSeats: 100, color: '#dc2626', sortOrder: 0 },
      { name: 'Or', price: 25000, totalSeats: 500, color: '#ca8a04', sortOrder: 1 },
      { name: 'Argent', price: 15000, totalSeats: 1500, color: '#2563eb', sortOrder: 2 },
      { name: 'Standard', price: 5000, totalSeats: 2000, color: '#16a34a', sortOrder: 3 },
    ];

    let totalSeats = 0;
    const cats = [];
    for (const cd of catDefs) {
      let cat = await EventCategory.findOne({ eventId: event._id, name: cd.name });
      if (!cat) {
        cat = await EventCategory.create({
          eventId: event._id,
          name: cd.name,
          price: cd.price,
          currency: 'XOF',
          totalSeats: cd.totalSeats,
          seatsAvailable: cd.totalSeats,
          color: cd.color,
          sortOrder: cd.sortOrder,
        });
      }
      cats.push(cat);
      totalSeats += cat.totalSeats;
    }

    // Generate seat plan if none exists
    const existingSeats = await Seat.countDocuments({ eventId: event._id });
    if (existingSeats === 0) {
      const rows: { rowLabel: string; categoryId: any; fromNumber: number; toNumber: number }[] = [];
      // VIP: rows A-B (50 each = 100)
      rows.push({ rowLabel: 'A', categoryId: cats[0]._id, fromNumber: 1, toNumber: 50 });
      rows.push({ rowLabel: 'B', categoryId: cats[0]._id, fromNumber: 1, toNumber: 50 });
      // Or: rows C-G (100 each = 500)
      ['C', 'D', 'E', 'F', 'G'].forEach((r) =>
        rows.push({ rowLabel: r, categoryId: cats[1]._id, fromNumber: 1, toNumber: 100 }),
      );
      // Argent: rows H-N (215 each ~ 1505)
      ['H', 'I', 'J', 'K', 'L', 'M', 'N'].forEach((r) =>
        rows.push({ rowLabel: r, categoryId: cats[2]._id, fromNumber: 1, toNumber: 215 }),
      );
      // Standard: rows O-Z (~88 each x 12 = ~1056) — keep total under 2500
      'OPQRSTUVWXYZ'.split('').forEach((r) =>
        rows.push({ rowLabel: r, categoryId: cats[3]._id, fromNumber: 1, toNumber: 80 }),
      );

      const docs: any[] = [];
      for (const row of rows) {
        for (let n = row.fromNumber; n <= row.toNumber; n++) {
          docs.push({
            eventId: event._id,
            categoryId: row.categoryId,
            rowLabel: row.rowLabel,
            seatNumber: n,
            label: `${row.rowLabel}-${n}`,
            status: 'available',
          });
        }
      }
      if (docs.length > 0) {
        await Seat.insertMany(docs);
        totalSeats = docs.length;
      }
      await Event.updateOne(
        { _id: event._id },
        { $set: { totalSeats, seatsAvailable: totalSeats, priceFrom: 5000 } },
      );
      logger.info(`Event "${ed.name}": generated ${totalSeats} seats`);
    }

    // Assign the agent to the first event
    if (event.name.includes('Concert Symphonique')) {
      await User.updateOne(
        { _id: agentUser._id },
        { $addToSet: { assignedEventIds: event._id } },
      );
    }
  }

  logger.info('✅ Seed complete!');
  logger.info('---');
  logger.info('Demo accounts:');
  logger.info('  Super Admin : superadmin@billetterie.test / SuperAdmin123!');
  logger.info('  Admin       : admin@billetterie.test / Admin123!');
  logger.info('  Agent       : agent@billetterie.test / Agent123!');
  logger.info('  Client      : client@billetterie.test / Client123!');

  await closeDB();
  process.exit(0);
}

seed().catch((err) => {
  logger.error({ err }, 'Seed failed');
  process.exit(1);
});
