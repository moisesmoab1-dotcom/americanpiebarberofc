import type { BarbershopSettings, ServiceItem } from './types';

export const BRAND_LOGO_URL =
  'https://i.postimg.cc/rwXQ4QyJ/Emblema-Vintage-American-Pie-Barber-Shop.png';

export const HERO_BACKDROP_URL =
  '/src/assets/images/barber_studio_backdrop_1796223969098.jpg';

export const CAROUSEL_IMAGES = [
  {
    url: 'https://i.postimg.cc/TPh0MSth/Whats-App-Image-2026-12-02-at-10-56-46.jpg',
    caption: 'Corte na Régua · Degradê Limpo',
  },
  {
    url: 'https://i.postimg.cc/cJ6hyjFr/Whats-App-Image-2026-12-02-at-10-56-46-(1).jpg',
    caption: 'Acabamento Navalhado · Precisão',
  },
  {
    url: 'https://i.postimg.cc/rpzjXbfm/Whats-App-Image-2026-12-02-at-10-56-46-(2).jpg',
    caption: 'Estilo Americano · Visagismo',
  },
  {
    url: 'https://i.postimg.cc/k5Ds3ZTX/Whats-App-Image-2026-12-02-at-10-56-46-(3).jpg',
    caption: 'Fade & Alinhamento Perfeito',
  },
];

export const WHATSAPP_LINK = 'https://wa.link/4sw7jf';
export const MAPS_LINK = 'https://maps.app.goo.gl/zvVQAvFeC6zpeFoa9';
export const INSTAGRAM_LINK =
  'https://www.instagram.com/americanpiebarberofc?fqnt=MW54Z3ZtOWIyZmFjOA==';

export const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: 'corte',
    name: 'CORTE',
    price: 25,
    description: 'Corte social ou moderno com acabamento preciso na navalha.',
    durationMinutes: 30,
    iconKey: 'corte',
  },
  {
    id: 'barba',
    name: 'BARBA',
    price: 25,
    description: 'Modelagem completa, alinhamento navalhado e hidratação.',
    durationMinutes: 30,
    iconKey: 'barba',
  },
  {
    id: 'corte-barba',
    name: 'CORTE + BARBA',
    price: 45,
    description: 'Combo completo para sair alinhado da cabeça ao queixo.',
    durationMinutes: 30,
    iconKey: 'combo',
  },
  {
    id: 'pigmentacao',
    name: 'PIGMENTAÇÃO',
    price: 15,
    description: 'Realce de contornos e definição natural dos fios.',
    durationMinutes: 30,
    iconKey: 'pigmentacao',
  },
  {
    id: 'botox',
    name: 'BOTOX',
    price: 40,
    isStartingFrom: true,
    description: 'Alinhamento capilar, redução de frizz e brilho intenso.',
    durationMinutes: 30,
    iconKey: 'botox',
  },
  {
    id: 'corte-degrade',
    name: 'CORTE DEGRADÊ',
    price: 25,
    description: 'Fade clássico ou high/low fade com transição perfeita.',
    durationMinutes: 30,
    iconKey: 'degrade',
  },
];

export const DEFAULT_SETTINGS: BarbershopSettings = {
  businessHours: {
    start: '08:00',
    end: '19:00',
    slotIntervalMinutes: 30,
  },
  lunchBreak: {
    enabled: false,
    start: '',
    end: '',
  },
  workingDays: [1, 2, 3, 4, 5, 6], // Monday to Saturday; Sunday (0) blocked
  servicePrices: {
    corte: 25,
    barba: 25,
    'corte-barba': 45,
    pigmentacao: 15,
    botox: 40,
    'corte-degrade': 25,
  },
  promotionSettings: {
    enabled: true,
    serviceId: 'corte',
    promoPrice: 20,
    originalPrice: 25,
    title: 'SEU PRIMEIRO CORTE POR APENAS R$ 20,00!',
  },
};

// Validation constants synchronized with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 80,
  PHONE_MIN_DIGITS: 10,
  PHONE_MAX_DIGITS: 11,
  DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  TIME_REGEX: /^\d{2}:\d{2}$/,
  REASON_MAX: 120,
};
