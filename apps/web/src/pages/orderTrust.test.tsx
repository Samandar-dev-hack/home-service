import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { OrderDetail } from '../orders/types';
import { bodyOf, calls, json, mockApi, orderDetail, renderAt, stubFetch } from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const CONFIRM = 'Ish bajarildi — tasdiqlayman';
const PAID_LABEL = "Jami qancha to'ladingiz? (ixtiyoriy)";

function plain(text: string | null | undefined): string {
  return (text ?? '').replace(/ /g, ' ');
}

function done(overrides: Partial<OrderDetail> = {}): OrderDetail {
  return orderDetail({
    status: 'DONE_BY_MASTER',
    master: { fullName: 'Jasur Karimov', phone: '+998901112233', verified: true, payoutCard: null },
    canCancel: false,
    canConfirm: true,
    materialsAmount: 25000,
    masterNote: 'Rozetka almashtirildi',
    ...overrides,
  });
}

function confirmedFrom(order: OrderDetail, paidAmount: number | null): OrderDetail {
  return { ...order, status: 'CONFIRMED', canConfirm: false, paidAmount };
}

async function openDialog() {
  await user.click(await screen.findByRole('button', { name: CONFIRM }));
  return screen.getByRole('dialog', { name: 'Ishni tasdiqlaysizmi?' });
}

describe('the verified badge of the master', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the badge next to the name and explains it on demand with the keyboard', async () => {
    mockApi(fetchMock, { 'GET /orders/9': { order: done({ canConfirm: false }) } });
    renderAt('/mijoz/buyurtmalar/9');
    expect(await screen.findByText('Jasur Karimov')).toBeInTheDocument();
    const badge = screen.getByRole('button', { name: 'Shaxsan tekshirilgan' });
    expect(badge.querySelector('svg')).not.toBeNull();
    expect(badge).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/Pasporti ko'rilgan/)).not.toBeInTheDocument();
    badge.focus();
    await user.keyboard('{Enter}');
    expect(badge).toHaveAttribute('aria-expanded', 'true');
    const hint = screen.getByText("Pasporti ko'rilgan, mahorati tekshirilgan, shartnoma imzolangan");
    expect(badge).toHaveAttribute('aria-controls', hint.id);
    await user.keyboard('{Enter}');
    expect(screen.queryByText(/Pasporti ko'rilgan/)).not.toBeInTheDocument();
  });

  it('shows no badge for a master who was not checked in person', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': {
        order: done({
          canConfirm: false,
          master: { fullName: 'Jasur Karimov', phone: '+998901112233', verified: false, payoutCard: null },
        }),
      },
    });
    renderAt('/mijoz/buyurtmalar/9');
    expect(await screen.findByText('Jasur Karimov')).toBeInTheDocument();
    expect(screen.queryByText('Shaxsan tekshirilgan')).not.toBeInTheDocument();
  });
});

describe('the confirm dialog with the paid amount', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('shows the summary and an optional numeric field, and sends the amount that was typed', async () => {
    const order = done();
    mockApi(fetchMock, {
      'GET /orders/9': { order },
      'POST /orders/9/confirm': () => json(200, { order: confirmedFrom(order, 150000) }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const dialog = await openDialog();
    expect(dialog).toHaveTextContent('Rozetka yoki kalit almashtirish');
    expect(plain(dialog.textContent)).toContain("Ish haqi: 60 000 so'm");
    expect(plain(dialog.textContent)).toContain("Material: 25 000 so'm");
    const field = within(dialog).getByLabelText(PAID_LABEL);
    expect(field).toHaveAttribute('inputmode', 'numeric');
    expect(field).not.toBeRequired();
    expect(field).toHaveAccessibleDescription(
      'Ish haqi va material bilan birga. Bu narxlarni nazorat qilishimizga yordam beradi',
    );
    await user.type(field, '15a0 000');
    expect(plain((field as HTMLInputElement).value)).toBe('150 000');
    await user.click(within(dialog).getByRole('button', { name: 'Tasdiqlash' }));
    expect(await screen.findByText('Rahmat! Ish tasdiqlandi')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const sent = calls(fetchMock, 'POST', '/orders/9/confirm');
    expect(sent).toHaveLength(1);
    expect(bodyOf(sent[0])).toEqual({ paidAmount: 150000 });
  });

  it('sends no body when the amount is left empty', async () => {
    const order = done({ materialsAmount: null });
    mockApi(fetchMock, {
      'GET /orders/9': { order },
      'POST /orders/9/confirm': () => json(200, { order: confirmedFrom(order, null) }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const dialog = await openDialog();
    expect(dialog).not.toHaveTextContent('Material:');
    await user.click(within(dialog).getByRole('button', { name: 'Tasdiqlash' }));
    expect(await screen.findByText('Rahmat! Ish tasdiqlandi')).toBeInTheDocument();
    const sent = calls(fetchMock, 'POST', '/orders/9/confirm');
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toBeUndefined();
  });

  it('accepts zero as an amount', async () => {
    const order = done();
    mockApi(fetchMock, {
      'GET /orders/9': { order },
      'POST /orders/9/confirm': () => json(200, { order: confirmedFrom(order, 0) }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const dialog = await openDialog();
    await user.type(within(dialog).getByLabelText(PAID_LABEL), '0');
    await user.click(within(dialog).getByRole('button', { name: 'Tasdiqlash' }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/orders/9/confirm')).toHaveLength(1));
    expect(bodyOf(calls(fetchMock, 'POST', '/orders/9/confirm')[0])).toEqual({ paidAmount: 0 });
  });

  it('ties the refusal of the server to the field and keeps what was typed', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: done() },
      'POST /orders/9/confirm': () => json(400, { code: 'PAID_AMOUNT_INVALID', message: 'x' }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const dialog = await openDialog();
    const field = within(dialog).getByLabelText(PAID_LABEL);
    await user.type(field, '90000');
    await user.click(within(dialog).getByRole('button', { name: 'Tasdiqlash' }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent("To'lagan summani to'g'ri kiriting");
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field.getAttribute('aria-describedby')?.split(' ')).toContain(alert.id);
    expect(plain((field as HTMLInputElement).value)).toBe('90 000');
    expect(within(dialog).getByRole('button', { name: 'Tasdiqlash' })).toBeEnabled();
  });

  it('refuses an amount above 100 000 000 without asking the server', async () => {
    mockApi(fetchMock, { 'GET /orders/9': { order: done() } });
    renderAt('/mijoz/buyurtmalar/9');
    const dialog = await openDialog();
    const field = within(dialog).getByLabelText(PAID_LABEL);
    await user.type(field, '100000001');
    await user.click(within(dialog).getByRole('button', { name: 'Tasdiqlash' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent("To'lagan summani to'g'ri kiriting");
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveFocus();
    expect(calls(fetchMock, 'POST', '/orders/9/confirm')).toHaveLength(0);
  });

  it('sends the confirmation once when the button is pressed twice', async () => {
    const order = done();
    let release: (response: Response) => void = () => undefined;
    mockApi(fetchMock, {
      'GET /orders/9': { order },
      'POST /orders/9/confirm': () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const dialog = await openDialog();
    const button = within(dialog).getByRole('button', { name: 'Tasdiqlash' });
    await user.dblClick(button);
    await waitFor(() => expect(button).toBeDisabled());
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    release(json(200, { order: confirmedFrom(order, null) }));
    expect(await screen.findByText('Rahmat! Ish tasdiqlandi')).toBeInTheDocument();
    expect(calls(fetchMock, 'POST', '/orders/9/confirm')).toHaveLength(1);
  });

  it('closes with Escape, keeps the order unconfirmed and returns to the button', async () => {
    mockApi(fetchMock, { 'GET /orders/9': { order: done() } });
    renderAt('/mijoz/buyurtmalar/9');
    await openDialog();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: CONFIRM })).toHaveFocus();
    expect(calls(fetchMock, 'POST', '/orders/9/confirm')).toHaveLength(0);
  });

  it('shows a free warranty job instead of a labour price', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: done({ warrantyOf: 4, baseAmount: 0, total: 0, materialsAmount: null }) },
    });
    renderAt('/mijoz/buyurtmalar/9');
    const dialog = await openDialog();
    expect(dialog).toHaveTextContent('Bepul — kafolat');
    expect(dialog).not.toHaveTextContent('Ish haqi:');
  });
});
