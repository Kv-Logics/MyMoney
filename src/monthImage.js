import { Capacitor } from '@capacitor/core';

export const WIDTH = 1080;
export const HEIGHT = 1350;
const SHOWN = 5;
const SIDE = 96;
const FONT = '"Plus Jakarta Sans", system-ui, sans-serif';
const LINK = 'my-money-avv.vercel.app/download';

const percentOf = (share) => (share > 0 && share < 0.01 ? '<1%' : `${Math.round(share * 100)}%`);

// Cuts a long name with dots so it never runs into the number beside it
function fit(ctx, text, width) {
  if (ctx.measureText(text).width <= width) return text;
  let short = text;
  while (short && ctx.measureText(`${short}…`).width > width) short = short.slice(0, -1);
  return `${short.trimEnd()}…`;
}

// slices: [{ name, total, share, color }], biggest first
export function drawMonth(canvas, { monthName, slices, money, showsAmounts, leavesOutRent }) {
  const ctx = canvas.getContext('2d');
  const right = WIDTH - SIDE;
  const write = (text, x, y, size, weight, color, align = 'left', width = right - SIDE) => {
    let fitted = size;
    do ctx.font = `${weight} ${fitted}px ${FONT}`; while (align === 'left' && size > 100 && ctx.measureText(text).width > width && (fitted -= 4) > 40);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(size > 100 ? text : fit(ctx, text, width), x, y);
  };

  ctx.fillStyle = '#14213d';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const total = slices.reduce((sum, s) => sum + s.total, 0);
  write(showsAmounts ? `Spent in ${monthName}` : monthName, SIDE, 170, 44, 500, 'rgba(255,255,255,0.8)');
  write(showsAmounts ? money(total) : 'Where it went', SIDE, 310, 132, 700, '#ffffff');

  // One bar for the whole month, split by category
  let x = SIDE;
  slices.forEach(({ share, color }) => {
    const width = share * (right - SIDE);
    ctx.fillStyle = color;
    ctx.fillRect(x, 390, Math.max(width - 4, 1), 56);
    x += width;
  });

  slices.slice(0, SHOWN).forEach(({ name, total: amount, share, color }, i) => {
    const y = 570 + i * 112;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(SIDE + 16, y - 15, 16, 0, Math.PI * 2);
    ctx.fill();
    write(percentOf(share), right, y, 44, 600, '#ffffff', 'right');
    if (showsAmounts) write(money(amount), right - 150, y, 44, 500, 'rgba(255,255,255,0.8)', 'right');
    write(name, SIDE + 64, y, 44, 500, '#ffffff', 'left', showsAmounts ? 400 : 640);
  });

  const notes = [
    slices.length > SHOWN && `and ${slices.length - SHOWN} more`,
    leavesOutRent && 'Rent not included'
  ].filter(Boolean).join('. ');
  if (notes) write(notes, SIDE, 570 + Math.min(slices.length, SHOWN) * 112, 34, 400, 'rgba(255,255,255,0.7)');

  write('MyMoney', SIDE, HEIGHT - 120, 48, 700, '#4ade9f');
  write(LINK, SIDE, HEIGHT - 68, 32, 400, 'rgba(255,255,255,0.8)');
}

// Waits for the app's font, but not for long: without internet the phone's own font is used
export const fontReady = () => Promise.race([
  Promise.all([400, 500, 600, 700].map((weight) => document.fonts.load(`${weight} 44px ${FONT}`))).catch(() => {}),
  new Promise((resolve) => { setTimeout(resolve, 1500); })
]);

export async function shareMonth(canvas, monthName) {
  const name = `mymoney-${monthName.toLowerCase().replace(/\s+/g, '-')}.png`;
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const data = canvas.toDataURL('image/png').split(',')[1];
    const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
    await Share.share({ files: [uri], dialogTitle: 'Share your month' });
    return;
  }
  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

// Closing the phone's share list is not a problem worth reporting
export const wasCancelled = (err) => err?.name === 'AbortError' || /cancell?ed/i.test(err?.message || '');
