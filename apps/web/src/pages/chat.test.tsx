import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, type Mock } from 'vitest';
import type { ChatMessage, OrderChat } from '../orders/chat';
import {
  adminOrderDetail,
  adminUser,
  bodyOf,
  calls,
  json,
  masterOrder,
  masterProfile,
  masterUser,
  mockApi,
  orderDetail,
  renderAt,
  stubFetch,
} from '../testing';

let fetchMock: Mock;

const user = userEvent.setup();

const jasur = { fullName: 'Jasur Karimov', phone: '+998901112233', verified: true };

const accepted = orderDetail({ status: 'ACCEPTED', master: jasur });

function message(overrides: Partial<ChatMessage> = {}): ChatMessage {
  return {
    id: 1,
    from: 'customer',
    mine: true,
    text: 'Domofon 12',
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function chat(messages: ChatMessage[], open = true): OrderChat {
  return { messages, open };
}

describe('order chat', () => {
  beforeEach(() => {
    fetchMock = stubFetch();
  });

  it('lets the customer write to the master and shows both sides', async () => {
    const reply = message({ id: 2, from: 'master', mine: false, text: 'Yarim soatda boraman' });
    mockApi(fetchMock, {
      'GET /orders/9': { order: accepted },
      'GET /orders/9/messages': chat([]),
      'POST /orders/9/messages': () => json(200, chat([message({ text: 'Uyda bo‘laman' }), reply])),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Chat' });
    expect(within(section).getByText("Hali xabar yo'q")).toBeInTheDocument();
    expect(within(section).getByText("Savolingiz bo'lsa, shu yerga yozing")).toBeInTheDocument();
    const field = within(section).getByLabelText('Xabar');
    await user.type(field, '  Uyda bo‘laman ');
    await user.click(within(section).getByRole('button', { name: 'Yuborish' }));
    await waitFor(() => expect(calls(fetchMock, 'POST', '/orders/9/messages')).toHaveLength(1));
    expect(bodyOf(calls(fetchMock, 'POST', '/orders/9/messages')[0])).toEqual({ text: 'Uyda bo‘laman' });
    const log = await within(section).findByRole('log', { name: 'Chat' });
    const items = within(log).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Siz');
    expect(items[0]).toHaveTextContent('Uyda bo‘laman');
    expect(items[1]).toHaveTextContent('Usta');
    expect(items[1]).toHaveTextContent('Yarim soatda boraman');
    expect(field).toHaveValue('');
  });

  it('does not send an empty message', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: accepted },
      'GET /orders/9/messages': chat([]),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Chat' });
    await user.type(within(section).getByLabelText('Xabar'), '   ');
    await user.click(within(section).getByRole('button', { name: 'Yuborish' }));
    expect(within(section).getByRole('alert')).toHaveTextContent('Xabarni yozing: 1000 belgigacha');
    expect(within(section).getByLabelText('Xabar')).toHaveAttribute('aria-invalid', 'true');
    expect(calls(fetchMock, 'POST', '/orders/9/messages')).toHaveLength(0);
  });

  it('shows the server error and keeps the text', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: accepted },
      'GET /orders/9/messages': chat([]),
      'POST /orders/9/messages': () =>
        json(409, { code: 'CHAT_CLOSED', message: 'Bu buyurtmada chat yopilgan' }),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Chat' });
    await user.type(within(section).getByLabelText('Xabar'), 'Salom');
    await user.click(within(section).getByRole('button', { name: 'Yuborish' }));
    expect(await within(section).findByRole('alert')).toHaveTextContent('Bu buyurtmada chat yopilgan');
    expect(within(section).getByLabelText('Xabar')).toHaveValue('Salom');
  });

  it('shows a closed chat read-only', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: orderDetail({ status: 'CONFIRMED', master: jasur, canCancel: false }) },
      'GET /orders/9/messages': chat([message({ text: 'Rahmat, usta' })], false),
    });
    renderAt('/mijoz/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Chat' });
    expect(within(section).getByText('Rahmat, usta')).toBeInTheDocument();
    expect(within(section).getByText('Chat yopilgan: buyurtma faol emas')).toBeInTheDocument();
    expect(within(section).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(section).queryByRole('button', { name: 'Yuborish' })).not.toBeInTheDocument();
  });

  it('is hidden from the customer until a master takes the order', async () => {
    mockApi(fetchMock, {
      'GET /orders/9': { order: orderDetail() },
      'GET /orders/9/messages': chat([], false),
    });
    renderAt('/mijoz/buyurtmalar/9');
    expect(await screen.findByRole('heading', { level: 1, name: 'Buyurtma №9' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Chat' })).not.toBeInTheDocument();
    expect(calls(fetchMock, 'GET', '/orders/9/messages')).toHaveLength(0);
  });

  it('lets the master answer from the order page', async () => {
    mockApi(
      fetchMock,
      {
        'GET /master/profile': { profile: masterProfile() },
        'GET /master/orders/9': { order: masterOrder() },
        'GET /master/orders/9/messages': chat([message({ mine: false, text: 'Qachon kelasiz?' })]),
        'POST /master/orders/9/messages': () =>
          json(
            200,
            chat([
              message({ mine: false, text: 'Qachon kelasiz?' }),
              message({ id: 2, from: 'master', mine: true, text: 'Soat 15 da' }),
            ]),
          ),
      },
      masterUser,
    );
    renderAt('/usta/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Chat' });
    const first = within(section).getByRole('listitem');
    expect(first).toHaveTextContent('Mijoz');
    expect(first).toHaveTextContent('Qachon kelasiz?');
    await user.type(within(section).getByLabelText('Xabar'), 'Soat 15 da');
    await user.click(within(section).getByRole('button', { name: 'Yuborish' }));
    await waitFor(() => expect(within(section).getAllByRole('listitem')).toHaveLength(2));
    expect(within(section).getAllByRole('listitem')[1]).toHaveTextContent('Siz');
    expect(bodyOf(calls(fetchMock, 'POST', '/master/orders/9/messages')[0])).toEqual({ text: 'Soat 15 da' });
  });

  it('shows the admin both sides without a way to write', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/orders/9': {
          order: adminOrderDetail({
            status: 'ACCEPTED',
            master: { id: 2, fullName: 'Jasur Karimov', phone: '+998901112233' },
          }),
        },
        'GET /admin/orders/9/messages': chat([
          message({ mine: false, text: 'Salom' }),
          message({ id: 2, from: 'master', mine: false, text: 'Assalomu alaykum' }),
        ]),
      },
      adminUser,
    );
    renderAt('/admin/buyurtmalar/9');
    const section = await screen.findByRole('region', { name: 'Chat' });
    const items = within(section).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Mijoz');
    expect(items[0]).toHaveTextContent('Salom');
    expect(items[1]).toHaveTextContent('Usta');
    expect(items[1]).toHaveTextContent('Assalomu alaykum');
    expect(within(section).queryByRole('textbox')).not.toBeInTheDocument();
    expect(within(section).queryByRole('button', { name: 'Yuborish' })).not.toBeInTheDocument();
  });

  it('hides an empty chat from the admin while the order has no master', async () => {
    mockApi(
      fetchMock,
      {
        'GET /admin/orders/9': { order: adminOrderDetail() },
        'GET /admin/orders/9/messages': chat([], false),
      },
      adminUser,
    );
    renderAt('/admin/buyurtmalar/9');
    expect(await screen.findByRole('heading', { level: 1, name: 'Buyurtma №9' })).toBeInTheDocument();
    await waitFor(() => expect(calls(fetchMock, 'GET', '/admin/orders/9/messages')).toHaveLength(1));
    expect(screen.queryByRole('region', { name: 'Chat' })).not.toBeInTheDocument();
  });
});
