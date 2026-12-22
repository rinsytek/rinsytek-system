import type { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { jobScope, scoped } from '../middleware/tenant';
import type { AuthPayload } from '../middleware/auth';
import { NotFoundError } from '../middleware/auth';

export type JobType = 'QUOTE_PDF_EMAIL' | 'DRIVE_FOLDER_TREE';
export type JobStatus = 'PENDING' | 'RUNNING' | 'DONE' | 'FAILED';

export async function createJob(
  userId: string,
  type: JobType,
  payload: Record<string, unknown>
): Promise<{ id: string; status: JobStatus }> {
  const expiresAt = new Date(Date.now() + config.drive.jobTimeoutMs);
  const job = await prisma.job.create({
    data: { userId, type, status: 'PENDING', payload: payload as Prisma.InputJsonValue, expiresAt },
    select: { id: true, status: true },
  });
  return { id: job.id, status: job.status as JobStatus };
}

/** Consulta el estado de una tarea aplicando el filtro de propiedad del usuario. */
export async function getJobStatus(user: AuthPayload, jobId: string) {
  const job = await prisma.job.findFirst({
    where: scoped(jobScope(user), { id: jobId }),
    select: { id: true, type: true, status: true, result: true, error: true, createdAt: true, updatedAt: true },
  });
  if (!job) throw new NotFoundError('Tarea no encontrada');
  if (job.status === 'PENDING' || job.status === 'RUNNING') {
    const expired = await prisma.job.findFirst({
      where: { id: jobId, expiresAt: { lt: new Date() } },
      select: { id: true },
    });
    if (expired) {
      await prisma.job.update({
        where: { id: jobId },
        data: { status: 'FAILED', error: 'La tarea superó el tiempo máximo de ejecución' },
      });
      return { ...job, status: 'FAILED', error: 'La tarea superó el tiempo máximo de ejecución' };
    }
  }
  return job;
}

export async function runJob(
  jobId: string,
  executor: (payload: Record<string, unknown>) => Promise<Record<string, unknown>>
): Promise<void> {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job || job.status !== 'PENDING') return;
  await prisma.job.update({ where: { id: jobId }, data: { status: 'RUNNING' } });
  try {
    const result = await Promise.race([
      executor(job.payload as Record<string, unknown>),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout de ejecución de tarea')), config.drive.jobTimeoutMs)
      ),
    ]);
    await prisma.job.update({
      where: { id: jobId },
      data: { status: 'DONE', result: result as Prisma.InputJsonValue },
    });
  } catch (error) {
    await prisma.job.update({
      where: { id: jobId },
      data: { status: 'FAILED', error: error instanceof Error ? error.message : 'Error desconocido' },
    });
  }
}
