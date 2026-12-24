import { HttpException } from '@nestjs/common';

const ERRORS = {
  MASTER_NOT_APPROVED: { status: 403, message: 'Arizangiz hali tasdiqlanmagan' },
  ORDER_TAKEN: { status: 409, message: 'Buyurtmani boshqa usta oldi' },
  MASTER_BUSY: { status: 409, message: "Avval faol buyurtmalaringizni tugating (ko'pi bilan 3 ta)" },
  DEBT_LIMIT_REACHED: {
    status: 409,
    message: "Platforma ulushi bo'yicha qarzingiz chegaradan oshdi. To'lagach yangi buyurtmalar ochiladi",
  },
  MASTER_DEBT_LIMIT: { status: 409, message: 'Ustaning platforma oldidagi qarzi chegaradan oshgan' },
  ORDER_WRONG_STATUS: { status: 409, message: "Buyurtma holati o'zgargan. Sahifani yangilang" },
  CATEGORY_INVALID: { status: 400, message: "Kamida bitta bo'limni tanlang" },
  DISTRICTS_INVALID: { status: 400, message: 'Kamida bitta tumanni tanlang' },
  RELEASE_REASON_REQUIRED: { status: 400, message: 'Voz kechish sababini yozing' },
  MATERIALS_INVALID: { status: 400, message: "Material summasini to'g'ri yozing" },
  QUOTE_INVALID: {
    status: 400,
    message: 'Ish narxini yozing: 1 000 dan 50 000 000 gacha, 1 000 ga karrali',
  },
  CARD_INVALID: { status: 400, message: "Karta raqami 16 ta raqamdan iborat bo'lishi kerak" },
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
