import { ServiceCategory } from '@prisma/client';
import { appUrl, panelUrl } from './telegram.config';

const CHAT_PREVIEW = 200;

const SERVICE_NAMES: Record<string, string> = {
  elektrSocket: 'Rozetka yoki kalit almashtirish',
  elektrLamp: "Chiroq yoki qandil o'rnatish",
  elektrBreaker: 'Avtomatni tekshirish va almashtirish',
  elektrWiring: "Sim ta'miri, qisqa tutashuv",
  elektrLine: 'Yangi liniya tortish',
  elektrOther: 'Elektr: boshqa muammo',
  santexnikaTap: "Kran almashtirish yoki ta'mirlash",
  santexnikaLeak: 'Quvur oqishi',
  santexnikaToilet: 'Unitaz va rakovina',
  santexnikaHeater: "Suv isitgich o'rnatish yoki ta'mirlash",
  santexnikaClog: 'Tiqilib qolgan quvur',
  santexnikaOther: 'Santexnika: boshqa muammo',
  kafelSealant: 'Vanna/dush germetigini almashtirish',
  kafelReplace: 'Singan kafelni almashtirish',
  kafelGrout: 'Choklarni yangilash',
  kafelBath: 'Vanna ekranini kafel bilan qoplash',
  kafelLay: 'Kafel yotqizish',
  kafelBathtub: "Vanna o'rnatish",
  kafelSink: "Rakovina o'rnatish",
  kafelToilet: "Unitaz o'rnatish",
  kafelWallToilet: "Osma unitaz o'rnatish",
  kafelMixer: "Smesitel o'rnatish",
  kafelMirror: 'Oyna yoki javoncha osish',
  kafelOther: 'Kafel va hammom: boshqa ish',
  eshikLock: 'Qulf yoki serdsevinani almashtirish',
  eshikAdjust: 'Eshikni sozlash',
  eshikCloser: "Dovodchik o'rnatish",
  eshikInterior: "Ichki eshik o'rnatish",
  eshikEntrance: "Kirish (metall) eshik o'rnatish",
  eshikOther: 'Eshik: boshqa ish',
  dezTarakan: 'Tarakanlarga qarshi ishlov',
  dezKlop: 'Klopga qarshi ishlov',
  dezRat: 'Kalamush va sichqonga qarshi ishlov',
  dezInsects: 'Chumoli, burga yoki pashshaga qarshi ishlov',
  dezVirus: "Virus, bakteriya va mog'orga qarshi dezinfeksiya",
  dezOther: 'Dezinfeksiya: boshqa ish',
  mebelAssembly: "Shkaf yoki komod yig'ish",
  mebelKitchen: "Oshxona mebelini yig'ish",
  mebelRepair: "Mebel ta'miri",
  mebelDisassemble: 'Mebelni qismlarga ajratish',
  mebelShelf: 'Polka yoki javon osish',
  mebelOther: 'Mebel: boshqa ish',
  malyarkaPaint: "Devor bo'yash",
  malyarkaPutty: "Shpaklyovka va bo'yash",
  malyarkaCeiling: "Shift bo'yash",
  malyarkaWallpaper: "Gulqog'oz yopishtirish",
  malyarkaPatch: "Darz va dog'ni tuzatib bo'yash",
  malyarkaOther: 'Malyarka: boshqa ish',
};

const CATEGORY_NAMES: Record<ServiceCategory, string> = {
  elektr: 'Elektrik',
  santexnika: 'Santexnik',
  kafel: 'Kafel va hammom',
  eshik: 'Eshik',
  dezinfeksiya: 'Dezinfeksiya',
  mebel: 'Mebel',
  malyarka: 'Malyarka',
};

const DISTRICT_NAMES: Record<string, string> = {
  bektemir: 'Bektemir',
  chilonzor: 'Chilonzor',
  mirobod: 'Mirobod',
  'mirzo-ulugbek': "Mirzo Ulug'bek",
  olmazor: 'Olmazor',
  sergeli: 'Sergeli',
  shayxontohur: 'Shayxontohur',
  uchtepa: 'Uchtepa',
  yakkasaroy: 'Yakkasaroy',
  yangihayot: 'Yangihayot',
  yashnobod: 'Yashnobod',
  yunusobod: 'Yunusobod',
};

export type NoticeOrder = {
  id: number;
  serviceKey: string;
  category: ServiceCategory;
  urgent: boolean;
  district: { slug: string };
};

export const BOT_TEXTS = {
  linked: 'Telegram ulandi. Buyurtmalar haqida xabarlar shu yerga keladi.',
  stale: 'Havola eskirgan. Saytdagi profil sahifasidan qaytadan «Telegramni ulash»ni bosing.',
  stopped: "Xabarlar o'chirildi.",
  resetAsk:
    "Parolni tiklash uchun pastdagi «Raqamni yuborish» tugmasini bosing. Telegram'dagi raqamingiz saytdagi raqam bilan bir xil bo'lishi kerak.",
  resetButton: '📱 Raqamni yuborish',
  resetNotOwn: "Faqat o'z raqamingizni pastdagi tugma orqali yuboring.",
  resetNotFound:
    "Bu raqam bilan hisob topilmadi. Saytda boshqa raqam bilan ro'yxatdan o'tgan bo'lsangiz, qo'llab-quvvatlashga yozing.",
  resetLink: (url: string) =>
    `Yangi parol qo'yish uchun havola (15 daqiqa amal qiladi, bir marta ishlaydi):
${url}

Agar parolni siz so'ramagan bo'lsangiz, bu xabarni e'tiborsiz qoldiring.`,
};

function serviceName(order: NoticeOrder): string {
  return SERVICE_NAMES[order.serviceKey] ?? CATEGORY_NAMES[order.category];
}

function districtName(order: NoticeOrder): string {
  return DISTRICT_NAMES[order.district.slug] ?? order.district.slug;
}

function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? '';
}

function preview(text: string): string {
  const chars = Array.from(text);
  return chars.length > CHAT_PREVIEW ? `${chars.slice(0, CHAT_PREVIEW).join('')}…` : text;
}

function title(order: NoticeOrder): string {
  return `Buyurtma №${order.id} (${serviceName(order)})`;
}

export function customerOrderUrl(orderId: number): string {
  return `${appUrl()}/mijoz/buyurtmalar/${orderId}`;
}

export function masterOrderUrl(orderId: number): string {
  return `${panelUrl()}/usta/buyurtmalar/${orderId}`;
}

export function availableOrderUrl(orderId: number): string {
  return `${panelUrl()}/usta/yangi/${orderId}`;
}

export const NOTICES = {
  taken: (order: NoticeOrder, masterName: string) =>
    `${title(order)}: usta ${firstName(masterName)} buyurtmani oldi. Tez orada siz bilan bog'lanadi.\n${customerOrderUrl(order.id)}`,
  finished: (order: NoticeOrder) =>
    `${title(order)}: usta ishni tugatdi. Iltimos, ish bajarilganini saytda tasdiqlang.\n${customerOrderUrl(order.id)}`,
  fromMaster: (order: NoticeOrder, text: string) =>
    `${title(order)}: ustadan yangi xabar.\n«${preview(text)}»\n${customerOrderUrl(order.id)}`,
  available: (order: NoticeOrder) =>
    `Yangi buyurtma №${order.id}${order.urgent ? ' (shoshilinch)' : ''}: ${serviceName(order)}, ${districtName(order)} tumani.\n${availableOrderUrl(order.id)}`,
  assigned: (order: NoticeOrder) =>
    `Admin sizga buyurtma №${order.id} ni biriktirdi: ${serviceName(order)}, ${districtName(order)} tumani.\n${masterOrderUrl(order.id)}`,
  cancelled: (order: NoticeOrder) =>
    `${title(order)}: mijoz buyurtmani bekor qildi.\n${masterOrderUrl(order.id)}`,
  fromCustomer: (order: NoticeOrder, text: string) =>
    `${title(order)}: mijozdan yangi xabar.\n«${preview(text)}»\n${masterOrderUrl(order.id)}`,
};
