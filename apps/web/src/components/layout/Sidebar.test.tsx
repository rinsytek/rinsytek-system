import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { BRAND, NAV_ITEMS } from './navigation';

function renderSidebar(props: { collapsed?: boolean } = {}) {
  return render(
    <MemoryRouter>
      <Sidebar {...props} />
    </MemoryRouter>
  );
}

describe('Sidebar', () => {
  it('muestra la marca de la empresa y su logo', () => {
    renderSidebar();
    expect(screen.getByText(BRAND.name)).toBeInTheDocument();
    expect(screen.getByText(BRAND.tagline)).toBeInTheDocument();
    const logo = screen.getByAltText(`${BRAND.name} logo`);
    expect(logo).toHaveAttribute('src', '/rinsytek-logo.png');
  });

  it('renderiza los ítems de navegación', () => {
    renderSidebar();
    for (const item of NAV_ITEMS) {
      expect(screen.getByText(item.label)).toBeInTheDocument();
    }
  });

  it('colapsado oculta textos de marca pero conserva el logo', () => {
    renderSidebar({ collapsed: true });
    expect(screen.queryByText(BRAND.name)).not.toBeInTheDocument();
    expect(screen.getByAltText(`${BRAND.name} logo`)).toBeInTheDocument();
  });
});