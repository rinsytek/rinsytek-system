import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DashboardPage } from './DashboardPage';

vi.mock('@lib/api', () => ({
  api: {
    get: vi.fn().mockRejectedValue(new Error('api offline')),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
    getBlob: vi.fn(),
  },
}));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

function renderDashboard() {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('DashboardPage', () => {
  it('muestra la marca de la empresa', async () => {
    renderDashboard();
    expect(await screen.findByText('Centro de Control Financiero')).toBeInTheDocument();
  });

  it('no muestra datos ficticios cuando la API falla', async () => {
    renderDashboard();
    expect(await screen.findByText(/No se pudieron cargar los datos/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('no renderiza KPIs fabricados sin conexión', async () => {
    renderDashboard();
    await screen.findByText(/No se pudieron cargar los datos/);
    expect(screen.queryByText('Total Cotizado Este Mes')).not.toBeInTheDocument();
    expect(screen.queryByText('Pendientes de Envío/Firma')).not.toBeInTheDocument();
  });
});