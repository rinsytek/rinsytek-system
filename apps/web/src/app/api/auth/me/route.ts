import { prisma } from '@rinsytek_system/api/lib/prisma';
import { jsonOk, withAuth } from '@rinsytek_system/api/http/responses';

export const GET = withAuth(async (_request, user) => {
  const dbUser = await prisma.user.findUnique({ where: { id: user.userId } });
  // picture no está en el modelo Prisma actual; se deja null para mantener contrato.
  return jsonOk({
    id: dbUser?.id ?? user.userId,
    email: dbUser?.email ?? user.email,
    name: dbUser?.name ?? user.name,
    role: dbUser?.role ?? user.role,
    picture: (dbUser as { picture?: string | null } | null)?.picture ?? null,
  });
});
