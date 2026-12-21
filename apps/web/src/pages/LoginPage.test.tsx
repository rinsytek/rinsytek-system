import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { LoginPage } from './LoginPage';
import { useAuthStore } from '@lib/store/authStore';

vi.mock('@lib/api', () => ({
  api: {
    post: vi.fn().mockRejectedValue(new Error('api offline')),
    get: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>PANEL PRINCIPAL</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.getState().clearAuth();
  });

  it('muestra la marca Rinsytek System y el logo', () => {
    renderLogin();
    expect(screen.getAllByText('Rinsytek System').length).toBeGreaterThan(0);
    expect(screen.getAllByAltText('Rinsytek System').length).toBeGreaterThan(0);
    expect(screen.getByText('Inicia sesión en tu espacio')).toBeInTheDocument();
  });

  it('permite acceso con credenciales en modo demo', async () => {
    renderLogin();
    fireEvent.change(screen.getByPlaceholderText('correo@empresa.cl'), {
      target: { value: 'ana@rinsytek.cl' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: 'demo1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Acceso con credenciales' }));

    expect(await screen.findByText('PANEL PRINCIPAL')).toBeInTheDocument();
    const { user } = useAuthStore.getState();
    expect(user?.email).toBe('ana@rinsytek.cl');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('muestra el botón de acceso con Google', () => {
    renderLogin();
    expect(screen.getByRole('button', { name: /Iniciar sesión con Google/ })).toBeInTheDocument();
  });
});