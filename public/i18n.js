// Every word the page shows lives here, in English and Czech. The page asks for a
// message by key: t('cart.updated', { time }). Plain text only, never HTML; whoever
// puts the result into HTML escapes it.
//
// A message is a string with {placeholders}, or an object of plural forms that is
// chosen by the number passed as `n`. English has "one" and "other"; Czech also has
// "few" (2 to 4: 1 položka, 2 položky, 5 položek).

export const LANGUAGES = ['cs', 'en'];
export const LANGUAGE_KEY = 'rohlicek-language';

const messages = {
  en: {
    'banner.title': 'Unofficial fan project',
    'banner.note': 'not affiliated with Rohlik',
    'brand.sub': 'your Rohlik shopping, just faster',
    'welcome.hello': 'Hello!',
    'welcome.helloName': 'Hello, {name}!',

    'button.refresh': 'Refresh',
    'button.loading': 'Loading…',
    'button.tryAgain': 'Try again',
    'button.add': 'Add',
    'button.choose': 'Choose',
    'button.swap': 'Swap',
    'button.undo': 'Undo',
    'button.close': 'Close',

    'sections.aria': 'Sections',
    'section.usedUp': 'Used up',
    'section.missing': 'Missing today',
    'section.ready': 'Ready to reorder',
    'section.treats': 'Treat yourself',
    'tab.usedUp': 'Used up',
    'tab.missing': 'Missing',
    'tab.ready': 'Usual',
    'tab.treats': 'Treats',

    'request.placeholder': 'Used something up? e.g. milk',
    'request.aria': 'Item you used up',
    'request.notMatched': 'Not matched yet:',
    'request.remove': 'Remove this request',
    'request.removeChip': 'Remove {text}',
    'request.removed': 'Removed “{text}”',
    'request.undoAria': 'Undo removing {text}',
    'request.asked': 'You asked for “{text}”',
    'request.noMatch': 'No in-stock match found on Rohlik.',
    'request.alsoUsual': 'Also in Ready to reorder — selecting both adds it twice',

    'summary.selected': { one: '{n} item selected', other: '{n} items selected' },
    'link.takeMe': 'Take me to ',
    'link.takeMeAria': 'Take me to Rohlik',
    'link.rohlik': 'Rohlik →',

    'item.skipped': 'Skipped',
    'item.skip': 'Skip',
    'item.oneFewer': 'One fewer',
    'item.oneMore': 'One more',
    'item.add': 'Add',
    'item.addQty': 'Add {n}',
    'item.bought': 'bought {n} of {total}',
    'item.usuallyBought': 'usually bought {n} of {total}',
    'item.youBuyOften': 'you buy this often',
    'item.newToYou': 'new to you',
    'item.inBasket': '✓ In your Rohlik basket',
    'item.insteadOf': 'Instead of {name}: {reason}',
    'item.missingNoSub': 'Usually bought {n} of {total}, {reason} — no in-stock substitute found.',
    'reason.preorder': "not available for today's delivery",
    'reason.unavailable': 'currently out of stock',
    'reason.gone': 'no longer available',

    'swap.cheaper': 'Cheaper: {saving}',
    'swap.swapped': 'Swapped',
    'swap.yourUsual': 'Your usual: {name}',
    'saving.pack': 'saves {amount} Kč',
    'saving.unit': '{percent}% cheaper per {unit}',
    'price.perUnit': '{price} per {unit}',
    'unit.kg': 'kg',
    'unit.l': 'l',
    'unit.piece': 'piece',
    'unit.metre': 'metre',
    'unit.wash': 'wash',

    'options.otherOptions': { one: '{n} other option', other: '{n} other options' },
    'options.otherSubstitutes': { one: '{n} other substitute', other: '{n} other substitutes' },
    'options.hide': 'Hide {label}',

    'category.bakery': 'Bakery',
    'category.dairy': 'Dairy',
    'category.sweets': 'Sweets',
    'category.wine': 'Wine',

    'detail.bought': 'Bought in {n} of your last {total} orders.',
    'detail.alternative': 'Alternative for {name}.',
    'detail.match': 'Match for “{name}” — {origin}.',
    'detail.outside': 'Outside your usual {category} picks.',

    'cart.add': 'Add to Rohlik basket',
    'cart.adding': 'Adding to basket…',
    'cart.updating': 'Updating basket…',
    'cart.newList': 'Get a new list',
    'cart.update': { one: 'Update basket ({n} change)', other: 'Update basket ({n} changes)' },
    'cart.putBack': { one: 'Put back {n} item', other: 'Put back {n} items' },
    'cart.retry': { one: 'Retry {n} missing item', other: 'Retry {n} missing items' },
    'cart.updatedDone': '✓ Basket updated',
    'cart.inBasket': { one: '✓ {n} item in basket', other: '✓ {n} items in basket' },
    'cart.nothing': 'Nothing selected to add.',
    'cart.notAdded': 'Not added: {names}.',
    'cart.notAddedError': 'Not added: {names}. ({error})',
    'cart.basketUpdated': 'Rohlik basket updated at {time}.',
    'cart.upToDate': 'Already up to date at {time}.',
    'cart.keepStill': 'Still on your Google Keep list ({error}).',
    'cart.keepCleared': 'Cleared {n} from your Google Keep list.',
    'cart.gone': 'These are no longer in your Rohlik basket. If you’ve ordered, get a new list.',
    'cart.addAgain': 'Add these items again',
    'cart.noLonger': 'No longer in your Rohlik basket: {names}.',
    'cart.notIn': 'Not in your Rohlik basket: {names}.',
    'cart.matches': 'Your Rohlik basket matches again.',
    'cart.failed': 'Could not update the Rohlik basket: {error}',
    'list.and': '{names} and {n} more',
    'list.product': 'product {id}',

    'status.fetching': 'Fetching order history, checking discounts and stock — this can take up to 20 seconds…',
    'status.generated': { one: 'Generated from your last order.', other: 'Generated from your last {n} orders.' },
    'status.keepFailedSuffix': ' Google Keep sync failed: {error}',
    'status.refreshFailed': 'Could not refresh ({error}). Showing your list from {time}.',
    'status.loadFailed': 'Could not load your list: {error}',
    'status.restored': 'Your list from {time}. Press Refresh for a new one.',
    'status.empty': 'No frequent items found yet — need more order history.',
    'status.added': 'Added “{text}”. Press Refresh to see matches.',
    'status.alreadyAsked': '“{text}” has already been asked for.',
    'status.addFailed': 'Could not add item: {error}',
    'status.removed': 'Removed “{text}”.',
    'status.removeFailed': 'Could not remove request: {error}',
    'status.back': '“{text}” is back.',
    'status.undoFailed': 'Could not undo: {error}',
    'status.keepFailed': 'Google Keep sync failed: {error}',
    'status.keepPicked': {
      one: 'Picked up {n} new item from Google Keep. Press Refresh to see matches.',
      other: 'Picked up {n} new items from Google Keep. Press Refresh to see matches.',
    },
  },

  cs: {
    'banner.title': 'Neoficiální fanouškovský projekt',
    'banner.note': 'nijak nesouvisí se společností Rohlik',
    'brand.sub': 'tvůj nákup z Rohlíku, jen rychleji',
    'welcome.hello': 'Ahoj!',
    'welcome.helloName': 'Ahoj, {name}!',

    'button.refresh': 'Obnovit',
    'button.loading': 'Načítám…',
    'button.tryAgain': 'Zkusit znovu',
    'button.add': 'Přidat',
    'button.choose': 'Vybrat',
    'button.swap': 'Vyměnit',
    'button.undo': 'Zpět',
    'button.close': 'Zavřít',

    'sections.aria': 'Sekce',
    'section.usedUp': 'Došlo',
    'section.missing': 'Dnes nedostupné',
    'section.ready': 'Obvyklý nákup',
    'section.treats': 'Dopřej si',
    'tab.usedUp': 'Došlo',
    'tab.missing': 'Chybí',
    'tab.ready': 'Obvyklé',
    'tab.treats': 'Pamlsky',

    'request.placeholder': 'Co došlo? Např. mléko',
    'request.aria': 'Co došlo',
    'request.notMatched': 'Zatím nespárováno:',
    'request.remove': 'Odebrat tento požadavek',
    'request.removeChip': 'Odebrat {text}',
    'request.removed': 'Odebráno: „{text}“',
    'request.undoAria': 'Vrátit odebrání: {text}',
    'request.asked': 'Požadavek: „{text}“',
    'request.noMatch': 'Na Rohliku se nenašla žádná skladem dostupná shoda.',
    'request.alsoUsual': 'Je i v části Obvyklý nákup — při výběru obou se přidá dvakrát',

    'summary.selected': { one: 'Vybrána {n} položka', few: 'Vybrány {n} položky', other: 'Vybráno {n} položek' },
    'link.takeMe': 'Přejít na ',
    'link.takeMeAria': 'Přejít na Rohlik',
    'link.rohlik': 'Rohlik →',

    'item.skipped': 'Vynecháno',
    'item.skip': 'Vynechat',
    'item.oneFewer': 'O jeden méně',
    'item.oneMore': 'O jeden více',
    'item.add': 'Přidat',
    'item.addQty': 'Přidat {n}',
    'item.bought': 'koupeno {n} z {total}',
    'item.usuallyBought': 'obvykle koupeno {n} z {total}',
    'item.youBuyOften': 'kupuješ často',
    'item.newToYou': 'pro tebe nové',
    'item.inBasket': '✓ V tvém košíku na Rohliku',
    'item.insteadOf': 'Místo {name}: {reason}',
    'item.missingNoSub': 'Obvykle koupeno {n} z {total}, {reason} — nenašla se žádná skladem dostupná náhrada.',
    'reason.preorder': 'není k dispozici pro dnešní doručení',
    'reason.unavailable': 'momentálně vyprodáno',
    'reason.gone': 'už není k dispozici',

    'swap.cheaper': 'Levněji: {saving}',
    'swap.swapped': 'Vyměněno',
    'swap.yourUsual': 'Obvykle kupuješ: {name}',
    'saving.pack': 'ušetříš {amount} Kč',
    'saving.unit': 'o {percent} % levnější za {unit}',
    'price.perUnit': '{price} za {unit}',
    'unit.kg': 'kg',
    'unit.l': 'l',
    'unit.piece': 'ks',
    'unit.metre': 'm',
    'unit.wash': 'praní',

    'options.otherOptions': { one: '{n} další možnost', few: '{n} další možnosti', other: '{n} dalších možností' },
    'options.otherSubstitutes': { one: '{n} další náhrada', few: '{n} další náhrady', other: '{n} dalších náhrad' },
    'options.hide': 'Skrýt: {label}',

    'category.bakery': 'Pečivo',
    'category.dairy': 'Mléčné',
    'category.sweets': 'Sladkosti',
    'category.wine': 'Víno',

    'detail.bought': 'Koupeno v {n} z tvých posledních {total} objednávek.',
    'detail.alternative': 'Alternativa k: {name}.',
    'detail.match': 'Shoda pro „{name}“ — {origin}.',
    'detail.outside': 'Mimo tvé obvyklé nákupy: {category}.',

    'cart.add': 'Přidat do košíku na Rohliku',
    'cart.adding': 'Přidávám do košíku…',
    'cart.updating': 'Upravuji košík…',
    'cart.newList': 'Získat nový seznam',
    'cart.update': { one: 'Upravit košík ({n} změna)', few: 'Upravit košík ({n} změny)', other: 'Upravit košík ({n} změn)' },
    'cart.putBack': { one: 'Vrátit {n} položku', few: 'Vrátit {n} položky', other: 'Vrátit {n} položek' },
    'cart.retry': {
      one: 'Zkusit znovu: chybí {n} položka',
      few: 'Zkusit znovu: chybí {n} položky',
      other: 'Zkusit znovu: chybí {n} položek',
    },
    'cart.updatedDone': '✓ Košík aktualizován',
    'cart.inBasket': { one: '✓ V košíku {n} položka', few: '✓ V košíku {n} položky', other: '✓ V košíku {n} položek' },
    'cart.nothing': 'Není nic vybráno k přidání.',
    'cart.notAdded': 'Nepřidáno: {names}.',
    'cart.notAddedError': 'Nepřidáno: {names}. ({error})',
    'cart.basketUpdated': 'Košík na Rohliku aktualizován v {time}.',
    'cart.upToDate': 'Vše je aktuální ({time}).',
    'cart.keepStill': 'Stále na tvém seznamu Google Keep ({error}).',
    'cart.keepCleared': 'Z tvého seznamu Google Keep smazáno: {n}.',
    'cart.gone': 'Tyto položky už nejsou v tvém košíku na Rohliku. Pokud už je objednáno, získej nový seznam.',
    'cart.addAgain': 'Přidat tyto položky znovu',
    'cart.noLonger': 'Už nejsou v košíku na Rohliku: {names}.',
    'cart.notIn': 'Nejsou v košíku na Rohliku: {names}.',
    'cart.matches': 'Košík na Rohliku zase odpovídá.',
    'cart.failed': 'Košík na Rohliku se nepodařilo upravit: {error}',
    'list.and': '{names} a dalších {n}',
    'list.product': 'produkt {id}',

    'status.fetching': 'Načítám historii objednávek, slevy a sklad — může to trvat až 20 sekund…',
    'status.generated': { one: 'Sestaveno z tvé poslední objednávky.', other: 'Sestaveno z tvých posledních {n} objednávek.' },
    'status.keepFailedSuffix': ' Synchronizace s Google Keep selhala: {error}',
    'status.refreshFailed': 'Obnovení se nepodařilo ({error}). Zobrazuji seznam z {time}.',
    'status.loadFailed': 'Seznam se nepodařilo načíst: {error}',
    'status.restored': 'Tvůj seznam z {time}. Nový získáš tlačítkem Obnovit.',
    'status.empty': 'Zatím tu nejsou žádné časté položky — chybí historie objednávek.',
    'status.added': 'Přidáno: „{text}“. Shody uvidíš po stisku Obnovit.',
    'status.alreadyAsked': '„{text}“ už v seznamu je.',
    'status.addFailed': 'Položku se nepodařilo přidat: {error}',
    'status.removed': 'Odebráno: „{text}“.',
    'status.removeFailed': 'Požadavek se nepodařilo odebrat: {error}',
    'status.back': '„{text}“ je zpět.',
    'status.undoFailed': 'Vrácení se nepodařilo: {error}',
    'status.keepFailed': 'Synchronizace s Google Keep selhala: {error}',
    'status.keepPicked': {
      one: 'Z Google Keep přibyla {n} nová položka. Shody uvidíš po stisku Obnovit.',
      few: 'Z Google Keep přibyly {n} nové položky. Shody uvidíš po stisku Obnovit.',
      other: 'Z Google Keep přibylo {n} nových položek. Shody uvidíš po stisku Obnovit.',
    },
  },
};

let current = 'en';

export function getLanguage() {
  return current;
}

export function setLanguage(lang) {
  current = LANGUAGES.includes(lang) ? lang : 'en';
  return current;
}

// What to start in: your saved choice, else Czech if the browser asks for Czech
// (or Slovak, which is close enough to follow), else English.
export function detectLanguage(saved, browserLanguages = []) {
  if (LANGUAGES.includes(saved)) return saved;
  const first = String(browserLanguages?.[0] ?? '').toLowerCase();
  return first.startsWith('cs') || first.startsWith('sk') ? 'cs' : 'en';
}

function lookup(lang, key) {
  return messages[lang]?.[key] ?? messages.en[key];
}

export function t(key, params = {}) {
  let message = lookup(current, key);
  if (message === undefined) return key;
  if (typeof message === 'object') {
    const form = new Intl.PluralRules(current).select(params.n ?? 0);
    message = message[form] ?? message.other;
  }
  return message.replace(/\{(\w+)\}/g, (whole, name) => (params[name] === undefined ? whole : String(params[name])));
}

// For checking that no message is missing in a language (used by the tests).
export function messageKeys(lang) {
  return Object.keys(messages[lang] ?? {});
}

export function rawMessage(lang, key) {
  return messages[lang]?.[key];
}
