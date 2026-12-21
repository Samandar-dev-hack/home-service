import { HttpException } from '@nestjs/common';

const ERRORS = {
  SERVICE_INVALID: { status: 400, message: "Xizmat topilmadi. Ro'yxatdan qayta tanlang" },
  DESCRIPTION_LONG: { status: 400, message: "Tavsif juda uzun: ko'pi bilan 1000 belgi" },
  DISTRICT_INVALID: { status: 400, message: 'Tumanni tanlang' },
  ADDRESS_INVALID: { status: 400, message: "Manzilni to'liq yozing: ko'cha va uy" },
  HOUSE_REQUIRED: { status: 400, message: 'Uy raqamini yozing' },
  ADDRESS_LIMIT: { status: 409, message: "Ko'pi bilan 10 ta manzil saqlash mumkin. Keraksizini o'chiring" },
  GEO_UNAVAILABLE: { status: 502, message: "Manzilni aniqlab bo'lmadi. Qo'lda kiriting" },
  TIME_INVALID: { status: 400, message: 'Vaqtni tanlang' },
  ORDER_CANNOT_CANCEL: {
    status: 409,
    message: "Bu buyurtmani endi bekor qilib bo'lmaydi. Admin bilan bog'laning",
  },
  CANCEL_REASON_REQUIRED: { status: 400, message: 'Bekor qilish sababini yozing' },
  PHOTO_INVALID: { status: 400, message: 'Faqat JPG, PNG yoki WEBP rasm yuklang' },
  PHOTO_LIMIT: { status: 409, message: "Ko'pi bilan 3 ta rasm qo'shish mumkin" },
  PHOTO_LOCKED: { status: 409, message: "Rasm faqat yangi buyurtmaga qo'shiladi" },
  MASTER_NOT_ELIGIBLE: { status: 409, message: 'Bu usta bu buyurtmani ololmaydi' },
  PRICE_INVALID: { status: 400, message: "Narx noto'g'ri" },
  QUOTE_NOT_PENDING: { status: 409, message: 'Smeta kutilayotgan holatda emas' },
  REVIEW_INVALID: {
    status: 400,
    message: "Bahoni 1 dan 5 gacha yulduz bilan qo'ying, izoh 300 belgigacha",
  },
  REVIEW_NOT_ALLOWED: { status: 409, message: "Baho faqat tasdiqlangan ishga 14 kun ichida qo'yiladi" },
  REVIEW_EXISTS: { status: 409, message: "Bu buyurtmaga baho qo'yilgan" },
  COMPLAINT_INVALID: { status: 400, message: 'Shikoyatni 5–500 belgida yozing' },
  COMPLAINT_NOT_ALLOWED: { status: 409, message: "Bu buyurtma bo'yicha shikoyat qilib bo'lmaydi" },
  COMPLAINT_EXISTS: { status: 409, message: "Bu buyurtma bo'yicha shikoyatingiz ko'rib chiqilmoqda" },
  WARRANTY_INVALID: { status: 400, message: 'Muammoni 5–300 belgida yozing' },
  WARRANTY_NOT_ALLOWED: { status: 409, message: 'Kafolat faqat tasdiqlangan ishga 30 kun ichida beriladi' },
  WARRANTY_EXISTS: { status: 409, message: "Bu buyurtma bo'yicha kafolat chaqiruvi ochiq" },
  PAID_AMOUNT_INVALID: { status: 400, message: "To'lagan summani to'g'ri kiriting" },
  FEE_NOT_APPLICABLE: { status: 409, message: "Bu buyurtmada platforma ulushi yo'q" },
} as const;

export type OrderErrorCode = keyof typeof ERRORS;

export function orderError(code: OrderErrorCode): HttpException {
  const { status, message } = ERRORS[code];
  return new HttpException({ code, message }, status);
}
