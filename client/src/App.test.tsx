import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from './auth';
import { LoginPage } from './pages/AuthPages';
import Browse from './pages/Browse';
import { BookingStepper, StatusPill } from './components/ui';
import { test, expect, vi, afterEach } from "vitest";

function mockApi(routes: Record<string, { status?: number; body: unknown }>) {
  const fetchMock = vi.fn(async (url: string) => {
    const key = Object.keys(routes).find((k) => url.startsWith(k));
    const { status = 200, body } = key ? routes[key] : { status: 404, body: { message: 'not mocked' } };
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
 
const renderAt = (ui: React.ReactNode, path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>
  );
 
afterEach(() => vi.unstubAllGlobals());
 
test('booking stepper marks the stages reached', () => {
  const { container } = render(<BookingStepper status="confirmed" />);
  const steps = container.querySelectorAll('.step');
  expect([...steps].map((s) => s.classList.contains('done'))).toEqual([true, true, true, false]);
  expect(steps[2]).toHaveClass('current');
});
 
test('status pill shows friendly labels', () => {
  render(<StatusPill status="requested" />);
  expect(screen.getByText('pending')).toBeInTheDocument();
});
 
test('login shows the server error and offers to resend verification', async () => {
  mockApi({
    '/api/auth/refresh': { status: 401, body: { message: 'Not logged in' } },
    '/api/auth/login': { status: 403, body: { message: 'Please verify your email before logging in' } },
  });
  renderAt(<LoginPage />, '/login');
  fireEvent.change(screen.getByPlaceholderText('Email'), { target: { value: 'a@b.dev' } });
  fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'Password123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Login' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('verify your email');
  expect(screen.getByRole('button', { name: /resend verification/i })).toBeInTheDocument();
});
 
test('browse lists rooms returned by the API and sends filters', async () => {
  const fetchMock = mockApi({
    '/api/auth/refresh': { status: 401, body: {} },
    '/api/notifications': { body: { items: [], unread: 0 } },
    '/api/listings/areas': { body: { areas: ['Kirtipur'] } },
    '/api/listings': {
      body: {
        items: [{ _id: '1', title: 'Quiet single room', area: 'Kirtipur', city: 'Kathmandu', rent: 7000, roomType: 'single', photos: [], ratingAvg: 4.5, ratingCount: 2 }],
        total: 1,
        page: 1,
        pages: 1,
      },
    },
  });
  renderAt(<Browse />, '/browse?roomType=single');
  expect(await screen.findByText('Quiet single room')).toBeInTheDocument();
  expect(screen.getByText('NPR 7,000')).toBeInTheDocument();
  await waitFor(() => expect(fetchMock.mock.calls.some(([u]) => String(u).includes('roomType=single'))).toBe(true));
});