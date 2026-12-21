import { prisma } from '../lib/prisma';

export interface CompanyInput {
  razonSocial?: string;
  nombreComercial?: string;
  rut?: string;
  giro?: string;
  direccion?: string;
  comuna?: string;
  telefono?: string;
  email?: string;
  actividadEconomica?: number;
}

const DEFAULT_ID = 'main';

export async function getCompany() {
  const company =
    (await prisma.company.findUnique({ where: { id: DEFAULT_ID } })) ??
    (await prisma.company.create({ data: { id: DEFAULT_ID } }));
  return company;
}

export async function upsertCompany(input: CompanyInput) {
  return prisma.company.upsert({
    where: { id: DEFAULT_ID },
    create: { id: DEFAULT_ID, ...input },
    update: input,
  });
}