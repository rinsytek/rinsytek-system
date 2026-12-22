import { deleteDriveTokens } from '@rinsytek_system/api/services/driveToken.service';
import { jsonOk, withAuth } from '@rinsytek_system/api/http/responses';

/** Cierra sesión de Drive (borra tokens cifrados). La sesión A2 la cierra el cliente. */
export const POST = withAuth(async (_request, user) => {
  await deleteDriveTokens(user.userId);
  return jsonOk({ ok: true });
});
