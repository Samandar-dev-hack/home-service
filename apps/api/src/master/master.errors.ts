import { HttpException } from '@nestjs/common';

const ERRORS = {
  MASTER_NOT_APPROVED: { status: 403, message: 'Arizangiz hali tasdiqlanmagan' },
  ORDER_TAKEN: { status: 409, message: 'Buyurtmani boshqa usta oldi' },
  MASTER_BUSY: { status: 409, message: "Avval faol buyurtmalaringizni tugating (ko'pi bilan 3 ta)" },
  SUBSCRIPTION_REQUIRED: {
    status: 409,
    message: "Abonementingiz faol emas. Yangi buyurtmalarni ko'rish uchun abonementni yangilang",
  },
  MASTER_SUBSCRIPTION_REQUIRED: { status: 409, message: 'Ustaning abonementi faol emas' },
  SUBSCRIPTION_AMOUNT_INVALID: { status: 400, message: 'Summani yozing: 0 dan 10 000 000 gacha' },
  ORDER_WRONG_STATUS: { status: 409, message: "Buyurtma holati o'zgargan. Sahifani yangilang" },
  CATEGORY_INVALID: { status: 400, message: "Kamida bitta bo'limni tanlang" },
  DISTRICTS_INVALID: { status: 400, message: 'Kamida bitta tumanni tanlang' },
  HOME_INVALID: { status: 400, message: 'Yashash tumaningiz va manzilingizni yozing' },
  APPLICATION_CLOSED: { status: 409, message: 'Arizangiz allaqachon tasdiqlangan' },
  APPLICATION_INCOMPLETE: { status: 409, message: "Usta arizani hali to'ldirmagan" },
  RELEASE_REASON_REQUIRED: { status: 400, message: 'Voz kechish sababini yozing' },
  MATERIALS_INVALID: { status: 400, message: "Material summasini to'g'ri yozing" },
  QUOTE_INVALID: {
    status: 400,
    message: 'Ish narxini yozing: 1 000 dan 50 000 000 gacha, 1 000 ga karrali',
  },
  WORK_PHOTO_LIMIT: { status: 409, message: "Ko'pi bilan 4 ta ish rasmi" },
  CHECKS_REQUIRED: { status: 400, message: 'Avval uchta tekshiruvni belgilang' },
  REASON_INVALID: { status: 400, message: 'Sababni yozing (3–300 belgi)' },
  MASTER_SUSPENDED: { status: 409, message: "Usta to'xtatilgan. Avval qayta yoqing" },
  MASTER_NOT_ACTIVE: { status: 409, message: "Faqat faol ustani to'xtatish mumkin" },
  MASTER_NOT_SUSPENDED: { status: 409, message: "Usta to'xtatilmagan" },
} as const;

export type MasterErrorCode = keyof typeof ERRORS;

export function masterError(code: MasterErrorCode): HttpException {
  const { status, message } = ERRORS[code];
  return new HttpException({ code, message }, status);
}
