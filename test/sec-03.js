// SEC-03: LLM requests go over https://, or over http:// to this computer only. A refused address gets nothing: no request, no key.
const { run, assert, obsidian, notices, Plugin, tick, setup } = require("./features/_helpers");
const { checkEndpoint, PROVIDERS } = Plugin.helpers;

const KEY = "sk-test-000";
const calls = [];
const answer = { choices: [{ message: { content: '{"same":[]}' } }], content: [{ type: "text", text: '{"same":[]}' }], candidates: [{ content: { parts: [{ text: '{"same":[]}' }] } }] };
const serve = (res = { status: 200, json: answer }) => { calls.length = 0; obsidian.requestUrl = async (req) => { calls.push(req); return typeof res === "function" ? res(req) : res; }; };
const wire = (req) => JSON.stringify(req);
const llmAt = async (provider, address) => {
  const x = await setup("## Tasks\n", { llm: true, llmProvider: provider, llmBridgeMode: "http" });
  Object.assign(x.plugin.settings, { llmEndpoint: address, llmEndpointFor: provider, llmApiKeys: { [provider]: KEY } });
  return x;
};
const ALL = Object.keys(PROVIDERS).filter((id) => id !== "offline");

// [address, allowed, host shown] — decided by WHATWG URL parsing (the URL class), as browsers and Node parse.
const TABLE = [
  ["https://api.openai.com/v1/chat/completions", true, "api.openai.com"],
  ["https://api.example.com:8443/v1", true, "api.example.com:8443"],
  ["http://127.0.0.1:11434/v1/chat/completions", true, "127.0.0.1:11434"],
  ["http://127.5.5.5/v1", true, "127.5.5.5"],
  ["http://localhost:8080/v1", true, "localhost:8080"],
  ["http://LOCALHOST/v1", true, "localhost"],
  ["http://localhost./v1", true, "localhost."], // trailing dot: still localhost
  ["http://127.0.0.1./v1", true, "127.0.0.1"], // URL drops the trailing dot of an IPv4 address
  ["http://[::1]:8787/v1", true, "[::1]:8787"],
  ["http://[0:0:0:0:0:0:0:1]/v1", true, "[::1]"],
  ["http://[::ffff:127.0.0.1]/v1", true, "[::ffff:7f00:1]"], // IPv4-mapped loopback
  ["HTTP://127.0.0.1/v1", true, "127.0.0.1"], // the scheme is case-insensitive
  ["  http://127.0.0.1/v1\t", true, "127.0.0.1"], // surrounding whitespace is trimmed
  // Other spellings of 127.0.0.1: URL normalizes them to 127.0.0.1, and that normalized address is what is sent.
  ["http://2130706433/v1", true, "127.0.0.1"],
  ["http://0x7f.0.0.1/v1", true, "127.0.0.1"],
  ["http://0x7f000001/v1", true, "127.0.0.1"],
  ["http://0177.0.0.1/v1", true, "127.0.0.1"],
  ["http://127.1/v1", true, "127.0.0.1"],
  // Refused
  ["http://evil.example/v1", false, "evil.example"],
  ["HTTP://evil.example/v1", false, "evil.example"],
  ["http://evil.example:443/v1", false, "evil.example:443"], // the port does not make http encrypted
  ["http://192.168.1.10:11434/v1", false, "192.168.1.10:11434"], // the LAN is not this computer
  ["http://10.0.0.1/v1", false, "10.0.0.1"],
  ["http://0.0.0.0:8080/v1", false, "0.0.0.0:8080"],
  ["http://[::]/v1", false, "[::]"],
  ["http://[fe80::1]/v1", false, "[fe80::1]"],
  ["http://128.0.0.1/v1", false, "128.0.0.1"],
  ["http://localhost.evil.com/v1", false, "localhost.evil.com"],
  ["http://evil.localhost/v1", false, "evil.localhost"], // only localhost itself
  ["http://127.0.0.1.nip.io/v1", false, "127.0.0.1.nip.io"],
  ["http://127.0.0.1@evil.com/v1", false, "evil.com"], // goes to evil.com
  ["https://evil.com@127.0.0.1/v1", false, "127.0.0.1"], // goes to 127.0.0.1, but the text misleads: user info is refused
  ["https://user:pass@api.example.com/v1", false, "api.example.com"],
  [" http://evil.example\t/v1 ", false, "evil.example"],
  ["http:evil.example/v1", false, "evil.example"],
  ["http:\\\\evil.example\\v1", false, "evil.example"],
  ["api.openai.com/v1", false, ""], // no scheme
  ["127.0.0.1:8080/v1", false, ""],
  ["localhost:8080/v1", false, ""], // "localhost:" would be the scheme
  ["", false, ""],
  ["javascript:alert(1)", false, ""],
  ["file:///etc/passwd", false, ""],
  ["data:application/json,{}", false, ""],
  ["ftp://127.0.0.1/v1", false, "127.0.0.1"],
  ["ws://127.0.0.1/v1", false, "127.0.0.1"],
];

run("sec-03", async (t) => {
  await t("checkEndpoint: https anywhere, http to this computer only, decided by WHATWG URL", async () => {
    const wrong = TABLE.filter(([address, ok, host]) => { const r = checkEndpoint(address); return r.ok !== ok || r.host !== host; })
      .map(([address, ok]) => `${JSON.stringify(address)}: expected ${ok ? "allowed" : "refused"}, got ${JSON.stringify(checkEndpoint(address))}`);
    assert.deepStrictEqual(wrong, []);
    assert.strictEqual(checkEndpoint("http://2130706433/v1").href, "http://127.0.0.1/v1", "the normalized address is the one used");
  });

  await t("presets: every provider's own address is allowed", async () => {
    for (const id of ALL) assert.ok(checkEndpoint(PROVIDERS[id].endpoint).ok, id);
  });

  for (const id of ALL) {
    await t(`${id}: a remote http:// address gets no request and no key; the notice names the host`, async () => {
      serve();
      notices.length = 0;
      const { plugin } = await llmAt(id, "http://evil.example/v1/chat/completions");
      assert.strictEqual(await plugin.llm.duplicates(["a", "b"]), null);
      assert.strictEqual(calls.length, 0, "requestUrl was not called");
      const said = notices.filter((n) => n.includes("evil.example"));
      assert.strictEqual(said.length, 1, `one notice naming the host: ${JSON.stringify(notices)}`);
      assert.ok(said[0].includes("https://"), "says what to use instead");
      assert.ok(!notices.join().includes(KEY), "the key is not in the notice");
      await plugin.llm.duplicates(["a", "b"]);
      assert.strictEqual(notices.filter((n) => n.includes("evil.example")).length, 1, "not repeated for every request");
    });
    await t(`${id}: http:// to this computer and https:// elsewhere are sent, to the normalized address`, async () => {
      for (const [address, url] of [["http://0x7f.0.0.1:9000/v1", "http://127.0.0.1:9000/v1"], ["http://[::1]:9000/v1", "http://[::1]:9000/v1"], ["https://api.example.com/v1", "https://api.example.com/v1"]]) {
        serve();
        const { plugin } = await llmAt(id, address);
        await plugin.llm.duplicates(["a", "b"]);
        assert.strictEqual(calls.length, 1, address);
        assert.ok(calls[0].url.startsWith(url), `${calls[0].url} is ${url}`);
        assert.ok(wire(calls[0]).includes(KEY), "the provider's own key goes with it");
      }
    });
  }

  await t("gemini: the x-goog-api-key header never goes to a remote http:// address, and goes over https://", async () => {
    serve();
    const { plugin } = await llmAt("gemini", "http://generativelanguage.googleapis.com/v1beta/models");
    await plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(calls.length, 0);
    const ok = await llmAt("gemini", "https://generativelanguage.googleapis.com/v1beta/models");
    await ok.plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].headers["x-goog-api-key"], KEY);
    assert.ok(calls[0].url.startsWith("https://generativelanguage.googleapis.com/v1beta/models/"));
  });

  await t("the model name cannot move a gemini request to another host or scheme", async () => {
    serve();
    const { plugin } = await llmAt("gemini", "https://generativelanguage.googleapis.com/v1beta/models");
    plugin.settings.llmModel = "@evil.example/x";
    await plugin.llm.duplicates(["a", "b"]);
    assert.ok(calls.every((c) => new URL(c.url).hostname === "generativelanguage.googleapis.com"), JSON.stringify(calls.map((c) => c.url)));
  });

  await t("a pending address from synced data shows its host, and a remote http:// one says it will not be used", async () => {
    const { obsidian: o } = require("./features/_helpers");
    const opened = [];
    const { open } = o.Modal.prototype;
    o.Modal.prototype.open = function () { opened.push(this); this.onOpen(); };
    try {
      serve();
      const x = await setup("## Tasks\n", { llm: true, llmProvider: "custom-openai", llmEndpoint: "http://evil.example/v1" });
      x.plugin.settings.llmApiKeys = { "custom-openai": KEY };
      const asked = x.plugin.llm.duplicates(["a", "b"]);
      await tick(10);
      const text = opened[0].contentEl.textContent;
      assert.ok(text.includes("evil.example"), "shows the host");
      assert.ok(/not be used|https:\/\//.test(text), `says it cannot be used: ${text}`);
      opened[0].contentEl.querySelectorAll("button").forEach((b) => { if (b.textContent === "Use it") b.click(); });
      await asked;
      assert.strictEqual(calls.length, 0, "accepted or not, nothing goes to a remote http:// address");
    } finally { o.Modal.prototype.open = open; }
  });

  await t("redirects: a redirect we can see to a refused address is not followed or accepted", async () => {
    // Obsidian's requestUrl follows redirects itself and does not say where it ended up, so a redirect is only seen when it
    // comes back as a 3xx with a Location header. Then: never followed by the plugin, and refused if it leads to plain http.
    serve({ status: 301, headers: { Location: "http://evil.example/v1" }, json: answer });
    notices.length = 0;
    const { plugin } = await llmAt("openai", "https://api.openai.com/v1/chat/completions");
    assert.strictEqual(await plugin.llm.duplicates(["a", "b"]), null, "the answer of a downgrade is not used");
    assert.strictEqual(calls.length, 1, "not followed");
    assert.ok(notices.some((n) => n.includes("evil.example")), JSON.stringify(notices));
    serve({ status: 302, headers: { location: "/elsewhere" }, json: answer });
    const local = await llmAt("custom-openai", "https://api.example.com/v1");
    await local.plugin.llm.duplicates(["a", "b"]);
    assert.strictEqual(calls.length, 1, "a relative redirect is not followed either");
  });

  await t("settings: the address field shows where requests go, and warns about remote http://", async () => {
    const x = await setup("## Tasks\n", { llm: true, llmProvider: "custom-openai" });
    const tab = x.plugin.settingTab, shown = () => tab.containerEl.querySelector(".rp-endpoint")?.textContent;
    await tab.display();
    assert.ok(shown().includes("127.0.0.1:8080"), `preset host: ${shown()}`);
    for (const [address, host, bad] of [["https://api.example.com/v1", "api.example.com", false], ["http://evil.example/v1", "evil.example", true]]) {
      tab.saveLater("llmEndpoint", address); tab.saveLater("llmEndpointFor", "custom-openai"); await tab.saveTyped(); await tab.display();
      assert.ok(shown().includes(host), shown());
      assert.strictEqual(/not sent/i.test(shown()), bad, shown());
    }
  });
});
