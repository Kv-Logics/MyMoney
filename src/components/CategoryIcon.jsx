import React from 'react';
import {
  Utensils, Bus, Fuel, Home, ShoppingBasket, ShoppingBag, HeartPulse, Lightbulb,
  Clapperboard, GraduationCap, Gift, Shapes
} from 'lucide-react';

// One fixed colour and icon per kind of spending, so a category looks the same on every screen.
const CATEGORY_STYLES = [
  { match: /food|dining|restaurant|snack|meal/, icon: Utensils, color: '#f2603c' },
  { match: /travel|transport|metro|\bbus\b|cab|taxi|trip/, icon: Bus, color: '#2f7de1' },
  { match: /fuel|petrol|diesel|\bgas\b/, icon: Fuel, color: '#c2410c' },
  { match: /rent|home|house/, icon: Home, color: '#7c5cd6' },
  { match: /grocer|provision|vegetable|milk/, icon: ShoppingBasket, color: '#3f9b46' },
  { match: /shop|cloth|fashion/, icon: ShoppingBag, color: '#d9468f' },
  { match: /medic|health|doctor|pharma/, icon: HeartPulse, color: '#e0364c' },
  { match: /utilit|bill|electric|water|internet|recharge/, icon: Lightbulb, color: '#d19a00' },
  { match: /entertain|movie|game|subscription/, icon: Clapperboard, color: '#0f93a8' },
  { match: /educat|school|college|book|study/, icon: GraduationCap, color: '#4653c4' },
  { match: /allowance|pocket|gift/, icon: Gift, color: '#0d9f7a' },
];
const FALLBACK = { icon: Shapes, color: '#64748b' };

export function categoryStyle(name) {
  const key = (name || '').toLowerCase();
  return CATEGORY_STYLES.find((s) => s.match.test(key)) || FALLBACK;
}

export default function CategoryIcon({ name, color: ownColor, className = 'w-10 h-10' }) {
  const { icon: Icon, color } = categoryStyle(name);
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-xl text-white shrink-0 ${className}`}
      style={{ backgroundColor: ownColor || color }}
    >
      <Icon className="w-1/2 h-1/2" strokeWidth={2.25} />
    </span>
  );
}
