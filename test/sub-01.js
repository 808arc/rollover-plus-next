// SUB-01 (#185): after the list colon, "and" and its equivalents separate items together with commas. The words
// are every language that date-words.js has an "and" word for (Hebrew has none there). Comma parsing stays as it
// was. Thousands separators, URLs, times and sentences without a list colon stay plain text. Each case runs through
// splitSubtasks, and the positive ones also through quick capture (the same path a typed task takes).
const { run, assert, setup, Plugin } = require("./features/_helpers");
const { splitSubtasks } = Plugin.helpers;

// [text, expected parts or null (one task)]
const LISTS = [
  ["Improve home: measure the area, order a carpet and arrange delivery", ["Improve home", "measure the area", "order a carpet", "arrange delivery"]],
  ["Improve home: measure the area, order a carpet and arrange delivery and install", ["Improve home", "measure the area", "order a carpet", "arrange delivery", "install"]],
  ["Buy: eggs, milk and bread", ["Buy", "eggs", "milk", "bread"]],
  ["Meet: 10:30 and 11:00, lunch", ["Meet", "10:30", "11:00", "lunch"]],
  ["Links: https://x.com/a,b, call Bob and eat", ["Links", "https://x.com/a,b", "call Bob", "eat"]],
  ["Read https://x.com/a,b, then call", ["Read https://x.com/a,b", "then call"]],
  ["Buy: eggs, Milk And bread", ["Buy", "eggs", "Milk", "bread"]],
  ["Улучшить дом: измерить площадь, заказать ковёр и организовать доставку", ["Улучшить дом", "измерить площадь", "заказать ковёр", "организовать доставку"]],
  ["Покращити дім: виміряти площу, замовити килим і організувати доставку", ["Покращити дім", "виміряти площу", "замовити килим", "організувати доставку"]],
  ["Покращити дім: виміряти площу, замовити килим та організувати доставку", ["Покращити дім", "виміряти площу", "замовити килим", "організувати доставку"]],
  ["Buy: 1,000 rent, 2,000 tax and 3,000 fee", ["Buy", "1,000 rent", "2,000 tax", "3,000 fee"]],
  ["Budget: 1,000, 2,000 and 3,000", ["Budget", "1,000", "2,000", "3,000"]],
  ["Trip: Andorra, Tallinn and Tampere", ["Trip", "Andorra", "Tallinn", "Tampere"]],
  ["Список: тарелка, Иван и Таня", ["Список", "тарелка", "Иван", "Таня"]],
  ["Список: ложка, Таня та Андрій", ["Список", "ложка", "Таня", "Андрій"]],
  ["Покупки: яйця, молоко та хліб", ["Покупки", "яйця", "молоко", "хліб"]],
  ["Покупки: яйця, молоко й хліб", ["Покупки", "яйця", "молоко й хліб"]], // "й" is not joined (one-letter word)
  ["Einkaufen: Eier, Milch und Brot", ["Einkaufen", "Eier", "Milch", "Brot"]], // de
  ["Zakupy: jajka, mleko oraz chleb", ["Zakupy", "jajka", "mleko", "chleb"]], // pl
  ["Inköp: ägg, mjölk och bröd", ["Inköp", "ägg", "mjölk", "bröd"]], // sv
  ["Alışveriş: yumurta, süt ve ekmek", ["Alışveriş", "yumurta", "süt ve ekmek"]], // tr "ve" is not joined: Czech for "in"
  ["Plán: koupit, ve středu, zavolat", ["Plán", "koupit", "ve středu", "zavolat"]], // Czech "ve" is "in"
  ["Plan: milk, och, eggs", ["Plan", "milk", "och", "eggs"]], // a bare "and" word between commas is kept as text
  ["Plan: milk, ve, eggs", ["Plan", "milk", "ve", "eggs"]], // a bare "ve" is kept as text
  ["Vitamins: A, E, K", ["Vitamins", "A", "E", "K"]], // "E" is not "and"
  ["Vitamins: A, E and K", ["Vitamins", "A", "E", "K"]], // "E" is not "and"
  ["Options: X, Y and Z", ["Options", "X", "Y", "Z"]], // "Y" is not "and"
  ["Plan: call Bob, en route to work", ["Plan", "call Bob", "en route to work"]], // "en" is not "and"
  ["Refs: Smith, Jones et al", ["Refs", "Smith", "Jones et al"]], // "et" is not "and"
  ["Compra: huevos, leche y pan", ["Compra", "huevos", "leche y pan"]], // "y" is not "and" (Spanish)
  ["Compra: uova, latte e pane", ["Compra", "uova", "latte e pane"]], // "e" is not "and" (Italian)
  ["Trip: Paris, Ana, Pisa", ["Trip", "Paris", "Ana", "Pisa"]], // a letter inside a name is not "and"
  ["Plan: call Bob, I will pay", ["Plan", "call Bob", "I will pay"]], // "I" is not a separator
  ["Plan: Research & Development, Tom & Jerry", ["Plan", "Research & Development", "Tom & Jerry"]], // "&" is not "and"
  ["Plan: order a carpet, a desk", ["Plan", "order a carpet", "a desk"]], // "a" is not a separator
];

// Plain text: one task, however many "and"s, numbers or URLs it has.
const PLAIN = [
  "pay 1,000 rent and tax", // thousands separator, no list colon
  "pay 1 000 rent and tax",
  "Budget: 1,000 and 2,000", // one comma-free item after the colon
  "Budget: 1 000 and 2 000",
  "RE: invoice and receipt", // a colon with one item (no comma list)
  "Note: call and confirm", // the colon list has no comma, so it is not a list
  "Buy: eggs and milk", // a bare "and" does not make a list: no comma, one task
  "Research & Development: budget", // "&" is not "and": a name keeps it
  "Links: https://x.com/a,b and c", // a URL with a comma is one token: no split inside it
  "See https://x.com/a,b and c", // same without a colon
  "Meet at 10:30 and 11:00", // times, no list colon
  "Plan: order a carpet", // the English article "a" is not a separator (the Czech "a" is not one either)
  "Заметка: позвонить и подтвердить",
  "Нотатка: подзвонити та підтвердити",
  "See https://example.com/a and https://example.com/b", // URLs, no list colon
  "Read: https://example.com/a and https://example.com/b", // URLs, colon list with no comma
  "Call at 10:30 and 11:00", // times, no list colon
  "Meet: 10:30 and 11:00", // colon with no space after it in the time
  "I will buy eggs and milk",
  "Я куплю яйца и молоко",
  "Я куплю яйця та молоко",
];

run("sub-01", async (t) => {
  for (const [text, parts] of LISTS) {
    await t(`SUB-01: splitSubtasks ${JSON.stringify(text)}`, () => {
      assert.deepStrictEqual(splitSubtasks(text), parts);
    });
  }

  for (const text of PLAIN) {
    await t(`SUB-01: stays one task ${JSON.stringify(text)}`, () => {
      assert.strictEqual(splitSubtasks(text), null);
    });
  }

  await t("SUB-01: comma-only parsing without a colon is unchanged", () => {
    assert.deepStrictEqual(splitSubtasks("call Anna, ask about rent"), ["call Anna", "ask about rent"]);
    assert.deepStrictEqual(splitSubtasks("call Anna, and ask about rent"), ["call Anna", "and ask about rent"]);
    assert.deepStrictEqual(splitSubtasks("buy eggs, milk and bread"), ["buy eggs", "milk and bread"]);
    assert.deepStrictEqual(splitSubtasks("Read: https://example.com/and, notes"), ["Read", "https://example.com/and", "notes"]);
    assert.deepStrictEqual(splitSubtasks("Meet at 10:30 and 11:00, lunch"), ["Meet at 10:30 and 11:00", "lunch"]);
    assert.deepStrictEqual(splitSubtasks("Я куплю яйця, і молоко"), ["Я куплю яйця", "і молоко"]);
  });

  const block = ([title, ...subs]) => [`- [ ] ${title}`, ...subs.map((s) => `    - [ ] ${s}`)].join("\n");
  for (const [text, parts] of [
    ["Improve home: measure the area, order a carpet and arrange delivery", ["Improve home", "measure the area", "order a carpet", "arrange delivery"]],
    ["Покращити дім: виміряти площу, замовити килим і організувати доставку", ["Покращити дім", "виміряти площу", "замовити килим", "організувати доставку"]],
    ["Улучшить дом: измерить площадь, заказать ковёр и организовать доставку", ["Улучшить дом", "измерить площадь", "заказать ковёр", "организовать доставку"]],
  ]) {
    await t(`SUB-01: quick capture makes the subtasks: ${JSON.stringify(text)}`, async () => {
      const x = await setup();
      await x.plugin.quickCapture(text);
      assert.strictEqual(x.tasks(), `## Tasks\n${block(parts)}`);
    });
  }

  await t("SUB-01: quick capture keeps a number with a thousands separator", async () => {
    const x = await setup();
    await x.plugin.quickCapture("Pay rent, pay 1,000 tax and fee");
    assert.strictEqual(x.tasks(), `## Tasks\n${block(["Pay rent", "pay 1,000 tax and fee"])}`);
  });
});
