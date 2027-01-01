const test = require("node:test");
const assert = require("node:assert/strict");
const {
  officialHttpsUrl,
  searchLangSearch,
  extractWithOpenAI,
  selectRelevantSources,
  validateItemMatch,
  timeoutDiagnostic,
} = require("../dist/desktop/enrichment");
const { checkDecisions, pendingMeta } = require("../dist/desktop/excerpt");
const { EnrichmentSecrets } = require("../dist/desktop/enrichment-secrets");
const { mkdtempSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

test("timeout diagnostics identify the pipeline provider without claiming request completion", () => {
  assert.match(
    timeoutDiagnostic("LangSearch", { name: "TimeoutError" }, 60_000),
    /LangSearch timed out after 60 seconds; provider completion and usage are unknown/,
  );
  assert.match(
    timeoutDiagnostic("OpenAI", { name: "TimeoutError" }, 90_000),
    /OpenAI timed out after 90 seconds; provider completion and usage are unknown/,
  );
  assert.equal(
    timeoutDiagnostic("OpenAI", { name: "AbortError" }, 90_000),
    null,
  );
});

const jsonResponse = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

test("official URL guard allows only HTTPS on the configured DNS domain", () => {
  assert.equal(
    officialHttpsUrl(
      "https://docs.maker.example/manual.pdf#page=4",
      "maker.example",
    ),
    "https://docs.maker.example/manual.pdf",
  );
  for (const value of [
    "http://maker.example/spec",
    "https://maker.example.attacker.test/spec",
    "https://maker.example@attacker.test/spec",
    "https://attacker.test/spec",
    "https://maker.example:444/spec",
  ])
    assert.equal(officialHttpsUrl(value, "maker.example"), null);
});

test("source ranking keeps exact model technical docs and applicable shared docs, drops other models", () => {
  const source = (id, title, text) => ({
    id,
    title,
    text,
    url: `https://maker.example/${id}`,
    publishedAt: null,
    contentHash: "",
  });
  const selected = selectRelevantSources(
    [
      source(
        0,
        "X8 product technical specifications",
        "X8 impedance 8 ohm, max SPL 129 dB¹",
      ),
      source(
        1,
        "X Series user manual",
        "Applicable to X8 and X12. X8 operation and restrictions.",
      ),
      source(
        2,
        "Xi 8 specifications",
        "Xi 8 has impedance 8 ohm and a different cabinet.",
      ),
      source(3, "Company news", "Introducing a product with no specifications"),
    ],
    "X8",
  );
  assert.deepEqual(
    selected.map((item) => item.id),
    [0, 1],
  );
});

test("missing SKU stays ambiguous while an explicit different SKU is a mismatch", () => {
  const identity = {
    brand: "L-Acoustics",
    model: "X8",
    sku: "X8",
    variant: "",
  };
  const sources = [
    {
      id: 1,
      title: "X8 - L-Acoustics",
      url: "https://www.maker.example/x8",
      text: "X8 · Nominal impedance: 8 Ω. No separate SKU is stated.",
      publishedAt: null,
      contentHash: "",
    },
  ];
  const noSku = {
    status: "exact",
    model_text: "X8",
    sku_text: null,
    notes: "The page identifies model X8; no separate SKU is stated.",
  };
  assert.equal(validateItemMatch(noSku, identity, sources).status, "ambiguous");
  assert.equal(
    validateItemMatch({ ...noSku, status: "mismatch" }, identity, sources)
      .status,
    "ambiguous",
  );
  assert.equal(
    validateItemMatch({ ...noSku, sku_text: "X8-ALT" }, identity, sources)
      .status,
    "mismatch",
  );
  assert.equal(
    validateItemMatch({ ...noSku, sku_text: "X8" }, identity, [
      { ...sources[0], text: "X8 X8 · Nominal impedance: 8 Ω." },
    ]).status,
    "exact",
  );
});

test("accepted repeated proposal checks its own occurrence proof", () => {
  const property = "123e4567-e89b-42d3-a456-426614174000";
  const proposal = "123e4567-e89b-42d3-a456-426614174001";
  const decision = {
    id: proposal,
    property,
    name: "Repeated measure",
    source: "Official manual · https://maker.example/manual",
    line: "Repeated measure: 900",
    position: "Official document",
    date: new Date().toISOString(),
    method: "assisted",
    previous: "",
    value: "900",
    confidence: 2,
    action: "accept",
    reason: "",
  };
  const answers = [
    {
      property,
      cells: [{ property, role: "", text: "101", meta: {} }],
    },
    {
      property,
      cells: [
        {
          property,
          role: "",
          text: "900",
          meta: pendingMeta({}, decision),
        },
      ],
    },
  ];
  assert.doesNotThrow(() =>
    checkDecisions([decision], answers, undefined, false),
  );
});

test("unmapped discoveries can be refused or deferred without a property UUID", () => {
  const discovery = "123e4567-e89b-42d3-a456-426614174010";
  const decision = {
    id: discovery,
    property: "",
    name: "Mounting configuration",
    source: "Official manual · https://maker.example/manual",
    line: "Mounting configuration: 35 mm pole socket",
    position: "Official document",
    date: new Date().toISOString(),
    method: "assisted",
    previous: "",
    value: "35 mm pole socket",
    confidence: 2,
    action: "defer",
    discovery: true,
    reason: "",
  };
  assert.doesNotThrow(() => checkDecisions([decision], [], undefined, false));
  assert.throws(
    () =>
      checkDecisions([{ ...decision, action: "accept" }], [], undefined, false),
    /Invalid proposal/,
  );
  assert.throws(
    () =>
      checkDecisions([{ ...decision, method: "paste" }], [], undefined, false),
    /Invalid proposal/,
  );
});

test("LangSearch request uses configured domain and rejects nonmatching URLs", async () => {
  let sent;
  const result = await searchLangSearch(
    "test-key",
    {
      query: "Model A specifications",
      domain: "maker.example",
      count: 3,
      maxCharacters: 1200,
    },
    new AbortController().signal,
    async (_url, options) => {
      sent = JSON.parse(options.body);
      return jsonResponse({
        data: {
          webPages: {
            value: [
              {
                name: "Official manual",
                url: "https://docs.maker.example/a",
                text: "Model A SKU-A Impedance 8 ohm",
              },
              {
                name: "Fake",
                url: "https://maker.example.attacker.test/a",
                text: "Not trusted",
              },
            ],
          },
        },
        usage: { input_tokens: 4, output_tokens: 20 },
      });
    },
  );
  assert.deepEqual(sent.includeDomains, ["maker.example"]);
  assert.equal(sent.contents.text.maxCharacters, 1200);
  assert.equal(result.sources.length, 1);
  assert.equal(result.rejectedUrls, 1);
  assert.equal(result.inputTokens, 4);
});

test("OpenAI extraction uses strict JSON Schema, store false, and verifies source excerpts", async () => {
  let sent;
  const output = {
    item_match: {
      status: "exact",
      model_text: "Model A",
      sku_text: "SKU-A",
      notes: "Exact match",
    },
    properties: [
      {
        target_id: "property-id",
        role_id: null,
        status: "found",
        raw_value: "8 ohm",
        unit_text: "ohm",
        normalized_candidate: "8",
        source_refs: [2],
        excerpt: "Impedance 8 ohm",
        uncertainty: "low",
        ambiguity: null,
        contradiction: null,
      },
    ],
    discovered_properties: [
      {
        label: "Mounting",
        raw_value: "35 mm socket",
        unit_text: null,
        existing_target_id: null,
        source_refs: [2],
        excerpt: "Mounting 35 mm socket",
        uncertainty: "low",
      },
      {
        label: "Width (W)",
        raw_value: "240 mm",
        unit_text: "mm",
        existing_target_id: null,
        source_refs: [2],
        excerpt: "Width (W) 240 mm",
        uncertainty: "low",
      },
      {
        label: "Dimensions (W x H x D)",
        raw_value: "250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)",
        unit_text: "mm",
        existing_target_id: null,
        source_refs: [2],
        excerpt:
          "Dimensions (W x H x D) 250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)",
        uncertainty: "low",
      },
    ],
  };
  const result = await extractWithOpenAI(
    "test-key",
    {
      model: "fixture-model",
      domain: "maker.example",
      identity: { brand: "Maker", model: "Model A", sku: "SKU-A", variant: "" },
      targets: [
        {
          id: "property-id",
          roleId: null,
          label: "Impedance",
          kind: "decimal",
          unitCodes: ["ohm"],
          allowedValues: [],
        },
      ],
      sources: [
        {
          id: 2,
          title: "Manual",
          url: "https://docs.maker.example/a",
          text: "Model A SKU-A Impedance 8 ohm; Mounting 35 mm socket; Width (W) 240 mm; Dimensions (W x H x D) 250 mm (9.8 in) / 424 mm (16.7 in) / 164 mm (10.4 in)",
          publishedAt: null,
          contentHash: "",
        },
      ],
    },
    new AbortController().signal,
    async (_url, options) => {
      sent = JSON.parse(options.body);
      return jsonResponse({
        status: "completed",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify(output) }],
          },
        ],
        model: "fixture-model-effective",
        usage: {
          input_tokens: 500,
          input_tokens_details: { cached_tokens: 120 },
          output_tokens: 60,
          output_tokens_details: { reasoning_tokens: 18 },
        },
      });
    },
  );
  assert.equal(sent.store, false);
  assert.equal(sent.text.format.strict, true);
  assert.equal(sent.text.format.schema.additionalProperties, false);
  function assertStrictSchema(schema) {
    if (schema.type === "object") {
      assert.equal(schema.additionalProperties, false);
      assert.deepEqual(
        [...schema.required].sort(),
        Object.keys(schema.properties).sort(),
      );
      for (const value of Object.values(schema.properties))
        assertStrictSchema(value);
    } else if (schema.type === "array") assertStrictSchema(schema.items);
  }
  assertStrictSchema(sent.text.format.schema);
  assert.equal(result.inputTokens, 500);
  assert.equal(result.cachedInputTokens, 120);
  assert.equal(result.reasoningTokens, 18);
  assert.equal(result.effectiveModel, "fixture-model-effective");
  assert.equal(result.properties[0].target_id, "property-id");
  assert.equal(result.discovered_properties[0].label, "Mounting");
  const width = result.discovered_properties.find(
    (property) => property.label === "Width (W)",
  );
  assert.equal(width.physical.field, "width_mm");
  const physical = result.discovered_properties.find((property) =>
    /dimensions/i.test(property.label),
  );
  assert.deepEqual(physical.physical.values, [250, 424, 164]);
  assert.match(physical.physical.issue, /contradictoires/);
  assert.equal(
    sent.text.format.schema.required.includes("discovered_properties"),
    true,
  );

  await assert.rejects(
    extractWithOpenAI(
      "test-key",
      {
        model: "fixture-model",
        domain: "maker.example",
        identity: {
          brand: "Maker",
          model: "Model A",
          sku: "SKU-A",
          variant: "",
        },
        targets: [
          {
            id: "property-id",
            roleId: null,
            label: "Impedance",
            kind: "decimal",
            unitCodes: [],
            allowedValues: [],
          },
        ],
        sources: [
          {
            id: 2,
            title: "Manual",
            url: "https://docs.maker.example/a",
            text: "Model A SKU-A Impedance 8 ohm",
            publishedAt: null,
          },
        ],
      },
      new AbortController().signal,
      async () =>
        jsonResponse({
          status: "completed",
          output: [
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: JSON.stringify({
                    ...output,
                    properties: [
                      { ...output.properties[0], excerpt: "Unfounded excerpt" },
                    ],
                  }),
                },
              ],
            },
          ],
        }),
    ),
    /Unverifiable/,
  );
});

test("encrypted provider credentials stay in protected storage and reject weak Linux fallback", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "gear42-enrichment-secret-"));
  const path = join(root, "keys.enc.json");
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const storage = {
    isAsyncEncryptionAvailable: async () => true,
    getSelectedStorageBackend: () => "gnome_libsecret",
    encryptStringAsync: async (value) => Buffer.from("cipher:" + value),
    decryptStringAsync: async (value) => ({
      result: Buffer.from(value).toString().slice(7),
    }),
  };
  const secrets = new EnrichmentSecrets(path, storage, "linux");
  await secrets.set({ langsearch: "ls-test-key", openai: "oa-test-key" });
  assert.equal(await secrets.get("langsearch"), "ls-test-key");
  assert.equal((await secrets.status()).openai, true);
  const disk = readFileSync(path, "utf8");
  assert.equal(disk.includes("ls-test-key"), false);
  assert.equal(disk.includes("oa-test-key"), false);
  await secrets.remove("openai");
  assert.equal((await secrets.status()).openai, false);

  const weak = new EnrichmentSecrets(
    join(root, "weak.json"),
    { ...storage, getSelectedStorageBackend: () => "basic_text" },
    "linux",
  );
  assert.equal((await weak.status()).available, false);
  await assert.rejects(weak.set({ openai: "oa-test-key" }), /unavailable/);
});

test("global extraction accepts an empty dynamic-property selection", async () => {
  const { extractionSchema } = require("../dist/desktop/enrichment");
  const schema = extractionSchema([]);
  assert.deepEqual(
    schema.properties.properties.items.properties.target_id.enum,
    ["__no_property_targets__"],
  );
  const output = {
    item_match: {
      status: "exact",
      model_text: "Model A",
      sku_text: "SKU-A",
      notes: "Exact model and SKU",
    },
    properties: [],
    discovered_properties: [],
  };
  const result = await extractWithOpenAI(
    "test-key",
    {
      model: "fixture-model",
      domain: "maker.example",
      identity: { brand: "Maker", model: "Model A", sku: "SKU-A", variant: "" },
      targets: [],
      sources: [
        {
          id: 1,
          title: "Manual",
          url: "https://docs.maker.example/a",
          text: "Model A SKU-A manufacturer manual",
          publishedAt: null,
          contentHash: "",
        },
      ],
    },
    new AbortController().signal,
    async () =>
      jsonResponse({
        status: "completed",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify(output) }],
          },
        ],
        model: "fixture-model",
        usage: { input_tokens: 10, output_tokens: 10 },
      }),
  );
  assert.deepEqual(result.properties, []);
  assert.deepEqual(result.discovered_properties, []);
});
