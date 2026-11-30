function subscriptionCategory(subscription) {
  const rules = [
    ['ИИ', /chat[\s-]*gpt|чат[\s-]*(?:гпт|gpt)|openai|claude|midjourney|perplexity|gemini|cursor|grok/i],
    ['Видео', /netflix|youtube|кинопоиск|ivi|okko|wink|disney/i],
    ['Музыка', /spotify|apple music|яндекс музыка|deezer/i],
    ['Развлечения', /яндекс\s*(?:плюс|движ)|yandex\s*plus/i],
    ['Облако', /icloud|dropbox|google one|onedrive/i],
    ['Связь', /telegram|t-mobile|yota|мобильная связь|мегафон|билайн|мтс/i],
    ['Инфраструктура', /сервер|сервак|server|хостинг|hosting|vps/i],
    ['Безопасность', /vpn|антивирус|1password|bitwarden/i],
    ['Игры', /game pass|playstation|nintendo/i],
    ['Работа', /notion|figma|adobe|github|microsoft 365/i],
  ];
  return rules.find(([, pattern]) => pattern.test(subscription.name))?.[0] ||
    subscription.category?.trim() || 'Без категории';
}

function sortedSubscriptions(subscriptions) {
  const collator = new Intl.Collator('ru', {sensitivity:'base', numeric:true});
  return subscriptions.map((subscription, index) => ({
    subscription, index, category: subscriptionCategory(subscription)
  })).sort((a, b) =>
    Number(a.category === 'Без категории') - Number(b.category === 'Без категории') ||
    collator.compare(a.category, b.category) ||
    collator.compare(a.subscription.name, b.subscription.name)
  );
}

function nextCharge(subscription, today = new Date()) {
  const value = subscription.nextPayment;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const anchor = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(+anchor) || anchor.toISOString().slice(0, 10) !== value) return null;
  const day = 86400000;
  const now = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  let date = +anchor;
  if (date < now) {
    if (subscription.period === 'day' || subscription.period === 'week') {
      const step = day * (subscription.period === 'week' ? 7 : 1);
      date += Math.ceil((now - date) / step) * step;
    } else {
      const step = subscription.period === 'year' ? 12 : 1;
      const current = new Date(now);
      const months = (current.getUTCFullYear() - anchor.getUTCFullYear()) * 12 +
        current.getUTCMonth() - anchor.getUTCMonth();
      const occurrence = offset => {
        const month = anchor.getUTCMonth() + offset;
        const year = anchor.getUTCFullYear();
        const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
        return Date.UTC(year, month, Math.min(last, anchor.getUTCDate()));
      };
      const offset = Math.floor(months / step) * step;
      date = occurrence(offset);
      if (date < now) date = occurrence(offset + step);
    }
  }
  return {date: new Date(date), days: (date - now) / day};
}

function chargeLabel(subscription) {
  const charge = nextCharge(subscription);
  if (!charge) return '';
  const {date, days} = charge;
  const count = {one:'день', few:'дня', many:'дней', other:'дня'}[new Intl.PluralRules('ru').select(days)];
  const countdown = days === 0 ? 'сегодня' : days === 1 ? 'завтра' : `через ${days} ${count}`;
  return ` · Списание ${date.toLocaleDateString('ru-RU', {timeZone:'UTC'})} (${countdown})`;
}
