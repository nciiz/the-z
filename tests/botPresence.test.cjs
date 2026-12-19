const { test, describe } = require("node:test");
const assert = require("node:assert");
const { ActivityType } = require("discord.js");
const shared = require("../shared/dist/index.js");
const presenceManager = require("../bot/dist/modules/presence/presenceManager.js");

function fakeClient(id = "bot-1") {
  const calls = [];
  return {
    calls,
    client: {
      user: {
        id,
        tag: "TheZ#0001",
        setPresence(data) {
          calls.push(data);
        }
      }
    }
  };
}

describe("BotPresence: الإعدادات والتحقق", () => {
  test("القيم الافتراضية تحافظ على السلوك السابق: Watching beta version | /help و online", () => {
    const resolved = shared.resolveBotPresence(null);
    assert.equal(resolved.id, "bot");
    assert.equal(resolved.enabled, true);
    assert.equal(resolved.activityType, "watching");
    assert.equal(resolved.activityText, "beta version | /help");
    assert.equal(resolved.streamUrl, null);
    assert.equal(resolved.status, "online");

    const input = shared.resolveBotPresence({});
    assert.deepStrictEqual(
      {
        enabled: input.enabled,
        activityType: input.activityType,
        activityText: input.activityText,
        streamUrl: input.streamUrl,
        status: input.status
      },
      {
        enabled: shared.DEFAULT_BOT_PRESENCE_INPUT.enabled,
        activityType: shared.DEFAULT_BOT_PRESENCE_INPUT.activityType,
        activityText: shared.DEFAULT_BOT_PRESENCE_INPUT.activityText,
        streamUrl: null,
        status: shared.DEFAULT_BOT_PRESENCE_INPUT.status
      }
    );
  });

  test("resolveBotPresence يتعامل مع مستند قديم أو قيم تالفة دون كسر", () => {
    const resolved = shared.resolveBotPresence({
      enabled: "nope",
      activityType: "streaming",
      activityText: "   ",
      streamUrl: "javascript:alert(1)",
      status: "busy"
    });
    assert.equal(resolved.enabled, true);
    assert.equal(resolved.activityType, "streaming");
    assert.equal(resolved.activityText, "beta version | /help");
    assert.equal(resolved.streamUrl, null);
    assert.equal(resolved.status, "online");
  });

  test("validateBotPresenceInput يقبل كل الأنواع والحالات الصحيحة", () => {
    for (const activityType of shared.BOT_ACTIVITY_TYPES) {
      for (const status of shared.BOT_STATUSES) {
        const input = {
          enabled: true,
          activityType,
          activityText: `  Test   ${activityType}  `,
          streamUrl: activityType === "streaming" ? "https://www.twitch.tv/thez" : "",
          status
        };
        const result = shared.validateBotPresenceInput(input);
        assert.equal(result.ok, true, `${activityType}/${status} يجب أن يكون صالحاً`);
        assert.equal(result.value.activityText, `Test ${activityType}`);
        assert.equal(result.value.activityType, activityType);
        assert.equal(result.value.status, status);
        assert.equal(
          result.value.streamUrl,
          activityType === "streaming" ? "https://www.twitch.tv/thez" : ""
        );
      }
    }
  });

  test("validateBotPresenceInput يرفض الحالات والنوع والنص والرابط غير الصالح", () => {
    const base = {
      enabled: true,
      activityType: "watching",
      activityText: "Hello",
      streamUrl: "",
      status: "online"
    };

    assert.equal(shared.validateBotPresenceInput({ ...base, status: "busy" }).ok, false);
    assert.equal(shared.validateBotPresenceInput({ ...base, activityType: "sleeping" }).ok, false);
    assert.equal(shared.validateBotPresenceInput({ ...base, enabled: "yes" }).ok, false);
    assert.equal(shared.validateBotPresenceInput({ ...base, activityText: "   " }).ok, false);
    assert.equal(shared.validateBotPresenceInput({ ...base, activityText: "x".repeat(129) }).ok, false);
    assert.equal(
      shared.validateBotPresenceInput({ ...base, activityType: "streaming", streamUrl: "" }).ok,
      false
    );
    assert.equal(
      shared.validateBotPresenceInput({
        ...base,
        activityType: "streaming",
        streamUrl: "javascript:alert(1)"
      }).ok,
      false
    );
  });

  test("عند تعطيل النشاط يُسمح بنص فارغ ويُحفظ الافتراضي مع تجاهل رابط البث", () => {
    const result = shared.validateBotPresenceInput({
      enabled: false,
      activityType: "streaming",
      activityText: "",
      streamUrl: "https://www.twitch.tv/whatever",
      status: "dnd"
    });
    assert.equal(result.ok, true);
    assert.equal(result.value.activityText, "beta version | /help");
    assert.equal(result.value.streamUrl, "");
    assert.equal(result.value.status, "dnd");
  });
});

describe("BotPresence: بناء الحضور وتطبيقه على البوت", () => {
  test("كل أنواع النشاط تتحول إلى ActivityType الصحيح", () => {
    const cases = [
      ["playing", ActivityType.Playing],
      ["listening", ActivityType.Listening],
      ["watching", ActivityType.Watching],
      ["competing", ActivityType.Competing]
    ];
    for (const [activityType, expectedType] of cases) {
      const data = presenceManager.buildBotPresenceData({
        enabled: true,
        activityType,
        activityText: "The Z",
        streamUrl: null,
        status: "online"
      });
      assert.deepStrictEqual(data, {
        status: "online",
        activities: [{ name: "The Z", type: expectedType }]
      });
    }
  });

  test("Streaming يستخدم الرابط الصالح ويرجع Watching إذا غاب الرابط", () => {
    const streaming = presenceManager.buildBotPresenceData({
      enabled: true,
      activityType: "streaming",
      activityText: "Live Now",
      streamUrl: "https://www.youtube.com/watch?v=abc",
      status: "online"
    });
    assert.deepStrictEqual(streaming, {
      status: "online",
      activities: [
        {
          name: "Live Now",
          type: ActivityType.Streaming,
          url: "https://www.youtube.com/watch?v=abc"
        }
      ]
    });

    const noUrl = presenceManager.buildBotPresenceData({
      enabled: true,
      activityType: "streaming",
      activityText: "Live Now",
      streamUrl: "not-a-url",
      status: "online"
    });
    assert.deepStrictEqual(noUrl, {
      status: "online",
      activities: [{ name: "Live Now", type: ActivityType.Watching }]
    });
  });

  test("Custom Status يستخدم state، والتعطيل يبقي الحالة فقط بلا أنشطة", () => {
    const custom = presenceManager.buildBotPresenceData({
      enabled: true,
      activityType: "custom",
      activityText: "Hello World",
      streamUrl: null,
      status: "idle"
    });
    assert.deepStrictEqual(custom, {
      status: "idle",
      activities: [
        { name: "Custom Status", state: "Hello World", type: ActivityType.Custom }
      ]
    });

    const disabled = presenceManager.buildBotPresenceData({
      enabled: false,
      activityType: "watching",
      activityText: "Anything",
      streamUrl: null,
      status: "invisible"
    });
    assert.deepStrictEqual(disabled, { status: "invisible", activities: [] });
  });

  test("applyBotPresence يطبق مرة واحدة ويتخطى التكرار ويطبق عند التغيير", async () => {
    const { client, calls } = fakeClient("bot-apply");
    presenceManager.resetPresenceCacheForTests();
    const watchingConfig = {
      enabled: true,
      activityType: "watching",
      activityText: "beta version | /help",
      streamUrl: null,
      status: "online"
    };

    assert.equal(
      await presenceManager.applyBotPresence(client, watchingConfig, { force: true }),
      true
    );
    assert.equal(calls.length, 1);
    assert.deepStrictEqual(calls[0], {
      status: "online",
      activities: [{ name: "beta version | /help", type: ActivityType.Watching }]
    });

    // نفس الإعداد بدون force: لا إرسال إضافي
    assert.equal(await presenceManager.applyBotPresence(client, watchingConfig), false);
    assert.equal(calls.length, 1);

    // تغيير الحالة/النشاط: يُرسل مرة أخرى
    assert.equal(
      await presenceManager.applyBotPresence(client, {
        ...watchingConfig,
        status: "dnd",
        activityType: "playing",
        activityText: "The Z"
      }),
      true
    );
    assert.equal(calls.length, 2);
    assert.deepStrictEqual(calls[1], {
      status: "dnd",
      activities: [{ name: "The Z", type: ActivityType.Playing }]
    });
  });

  test("syncBotPresence يقرأ الإعداد المحفوظ ويطبّقه ويستخدم الافتراضي عند فشل القراءة", async () => {
    const originalFindOne = shared.BotPresence.findOne;
    const originalError = console.error;
    try {
      const { client, calls } = fakeClient("bot-sync");
      shared.BotPresence.findOne = () => ({
        lean: async () => ({
          id: "bot",
          enabled: true,
          activityType: "listening",
          activityText: "Lo-Fi",
          streamUrl: null,
          status: "idle"
        })
      });
      presenceManager.resetPresenceCacheForTests();
      assert.equal(
        await presenceManager.syncBotPresence(client, { force: true }),
        true
      );
      assert.deepStrictEqual(calls[0], {
        status: "idle",
        activities: [{ name: "Lo-Fi", type: ActivityType.Listening }]
      });

      // فشل قراءة قاعدة البيانات مع fallbackOnError يطبّق الافتراضي
      shared.BotPresence.findOne = () => ({
        lean: async () => {
          throw new Error("db down");
        }
      });
      console.error = () => {};
      presenceManager.resetPresenceCacheForTests();
      assert.equal(
        await presenceManager.syncBotPresence(client, { force: true, fallbackOnError: true }),
        true
      );
      assert.deepStrictEqual(calls[1], {
        status: "online",
        activities: [{ name: "beta version | /help", type: ActivityType.Watching }]
      });
    } finally {
      shared.BotPresence.findOne = originalFindOne;
      console.error = originalError;
    }
  });
});
