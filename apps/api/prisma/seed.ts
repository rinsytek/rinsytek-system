import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  await prisma.auditLog.deleteMany();
  await prisma.driveFile.deleteMany();
  await prisma.quoteItem.deleteMany();
  await prisma.quote.deleteMany();
  await prisma.client.deleteMany();
  await prisma.user.deleteMany();
  await prisma.company.deleteMany();

  await prisma.company.create({
    data: {
      id: 'main',
      razonSocial: 'Rinsytek SpA',
      nombreComercial: 'Rinsytek SpA',
      rut: '78.537.715-6',
      giro: 'Servicios de informática y tecnología',
      direccion: 'Los Ciruelillos 335',
      comuna: 'Puerto Montt',
      telefono: '+56 961769722',
      email: 'contacto@rinsytek.cl',
      actividadEconomica: 726000,
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: 'admin@rinsytek.cl',
      name: 'Administrador Rinsytek System',
      role: 'ADMIN',
      picture: '',
    },
  });

  const clientsData = [
    {
      razonSocial: 'Innovatech Global SpA',
      rut: '76.452.120-K',
      giro: 'Desarrollo de Software y Servicios TI Empresariales',
      direccionFiscal: 'Av. Apoquindo 4500, Piso 14, Las Condes, Santiago',
      contactoPrincipal: 'Rodrigo Saavedra',
      telefono: '+56 9 8412 9011',
      emailFacturacion: 'rsaavedra@innovatech.cl',
      status: 'ACTIVO' as const,
    },
    {
      razonSocial: 'Constructora del Sur S.A.',
      rut: '77.892.341-3',
      giro: 'Construcción e Ingeniería Civil',
      direccionFiscal: 'Av. Providencia 1208, Providencia, Santiago',
      contactoPrincipal: 'Camila Valenzuela',
      telefono: '+56 9 9234 5510',
      emailFacturacion: 'cvalenzuela@constructuradelsur.cl',
      status: 'ACTIVO' as const,
    },
    {
      razonSocial: 'BioPharma Chile Ltda.',
      rut: '76.112.980-4',
      giro: 'Laboratorio Farmacéutico',
      direccionFiscal: 'Av. Andrés Bello 2711, Las Condes, Santiago',
      contactoPrincipal: 'Dr. Ignacio Morales',
      telefono: '+56 9 7120 4492',
      emailFacturacion: 'imorales@biopharmachile.cl',
      status: 'NEGOCIACION' as const,
    },
    {
      razonSocial: 'Retail Solutions SpA',
      rut: '76.901.442-1',
      giro: 'Comercio y Retail',
      direccionFiscal: 'Av. Vitacura 4555, Vitacura, Santiago',
      contactoPrincipal: 'Mariana Lagos',
      telefono: '+56 9 6344 1900',
      emailFacturacion: 'mlagos@retailsolutions.cl',
      status: 'PROSPECTO' as const,
    },
  ];

  const clients = [];
  for (const c of clientsData) {
    clients.push(await prisma.client.create({ data: c }));
  }

  const itemsData = [
    {
      description: 'Consultoría Cloud & Arquitectura de Microservicios',
      detail: 'Auditoría de infraestructura GCP, seguridad y escalado horizontal de Kubernetes',
      quantity: 10,
      unit: 'hrs',
      unitPrice: 95000,
      discountPercent: 0,
      taxPercent: 19,
    },
    {
      description: 'Desarrollo de Conectores Google Drive API & Webhooks',
      detail: 'Integración bidireccional, subida automática y gestión de permisos IAM',
      quantity: 35,
      unit: 'hrs',
      unitPrice: 75000,
      discountPercent: 0,
      taxPercent: 19,
    },
    {
      description: 'Licencia Anual Plataforma Rinsytek System SaaS Pro',
      detail: 'Acceso hasta 25 usuarios, almacenamiento cloud ilimitado y OCR',
      quantity: 1,
      unit: 'ud',
      unitPrice: 1800000,
      discountPercent: 0,
      taxPercent: 19,
    },
    {
      description: 'Soporte Técnico y SLA 24/7 Nivel 1',
      detail: 'Respuesta crítica garantizada menor a 2 horas',
      quantity: 12,
      unit: 'meses',
      unitPrice: 80000,
      discountPercent: 0,
      taxPercent: 19,
    },
  ];

  const today = new Date();

  const doc1 = await prisma.quote.create({
    data: {
      type: 'COTIZACION',
      folio: 'COT-2024-089',
      status: 'APROBADA',
      issueDate: new Date(today.getFullYear(), today.getMonth() - 1, 14),
      validUntil: new Date(today.getFullYear(), today.getMonth(), 13),
      currency: 'CLP',
      paymentTerms: 'Transferencia 30d',
      clientId: clients[0].id,
      createdById: admin.id,
      subtotal: 6335000,
      discountGlobal: 150000,
      taxBase: 6185000,
      taxTotal: 1175150,
      total: 7360150,
      notes: 'Validez de la cotización: 30 días naturales. Modalidad de entrega continua.',
      driveSynced: true,
      items: {
        create: itemsData.map((it, i) => ({
          ...it,
          total: Math.round(it.quantity * it.unitPrice * (1 - it.discountPercent / 100)),
          sortOrder: i,
        })),
      },
    },
  });

  await prisma.quote.create({
    data: {
      type: 'COTIZACION',
      folio: 'COT-2024-088',
      status: 'ENVIADA',
      issueDate: new Date(today.getFullYear(), today.getMonth() - 1, 13),
      validUntil: new Date(today.getFullYear(), today.getMonth(), 12),
      currency: 'CLP',
      paymentTerms: '50/50',
      clientId: clients[1].id,
      createdById: admin.id,
      subtotal: 10000000,
      discountGlobal: 0,
      taxBase: 10000000,
      taxTotal: 1900000,
      total: 11900000,
      driveSynced: true,
      items: {
        create: [
          {
            description: 'Construcción de módulo logístico',
            detail: 'Plataforma de gestión de inventario',
            quantity: 1,
            unit: 'proyecto',
            unitPrice: 9000000,
            discountPercent: 0,
            taxPercent: 19,
            total: 9000000,
            sortOrder: 0,
          },
          {
            description: 'Capacitación al equipo',
            detail: '4 sesiones de entrenamiento',
            quantity: 4,
            unit: 'días',
            unitPrice: 250000,
            discountPercent: 0,
            taxPercent: 19,
            total: 1000000,
            sortOrder: 1,
          },
        ],
      },
    },
  });

  await prisma.quote.create({
    data: {
      type: 'FACTURA',
      folio: 'FAC-2025-014',
      status: 'FACTURADA',
      issueDate: new Date(today.getFullYear(), today.getMonth() - 1, 12),
      currency: 'CLP',
      paymentTerms: 'Transferencia 30d',
      clientId: clients[2].id,
      createdById: admin.id,
      subtotal: 21000000,
      discountGlobal: 0,
      taxBase: 21000000,
      taxTotal: 3990000,
      total: 24990000,
      driveSynced: true,
      items: {
        create: [
          {
            description: 'Servicios de consultoría regulatoria',
            detail: 'Fase 2 de implementación',
            quantity: 5,
            unit: 'meses',
            unitPrice: 4200000,
            discountPercent: 0,
            taxPercent: 19,
            total: 21000000,
            sortOrder: 0,
          },
        ],
      },
    },
  });

  console.log('✅ Seed complete');
  console.log(`   Users: 1 (admin@rinsytek.cl)`);
  console.log(`   Clients: ${clients.length}`);
  console.log(`   Quotes: 3`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
