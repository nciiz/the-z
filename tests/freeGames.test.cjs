const { test, describe } = require("node:test");
const assert = require("node:assert");

const shared = require("../shared/dist/index.js");
const { fetchFreeGameOffers, buildFreeGameMessage, stripEmojis } = shared;
const freeGamesManager = require("../bot/dist/modules/freeGames/freeGamesManager.js");

const EMOJI_RE =
  /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\uFE0F\u200D\u20E3]/u;

function makeResponse(body, ok = true, status = 200) {
  return {
    ok,
    status,
    json: async () => body
  };
}

function makeFetchStub(overrides = {}) {
  return async (url) => {
    const target = String(url);
    if (target.includes("gamerpower.com")) {
      if (overrides.gamerpower !== undefined) {
        if (overrides.gamerpower instanceof Error) throw overrides.gamerpower;
        return makeResponse(overrides.gamerpower, overrides.gamerpowerOk !== false, overrides.gamerpowerStatus ?? 200);
      }
      return makeResponse([]);
    }
    if (target.includes("cheapshark.com/api/1.0/stores")) {
      if (overrides.stores !== undefined) {
        if (overrides.stores instanceof Error) throw overrides.stores;
        return makeResponse(overrides.stores, overrides.storesOk !== false, overrides.storesStatus ?? 200);
      }
      return makeResponse([]);
    }
    if (target.includes("cheapshark.com/api/1.0/deals")) {
      if (overrides.deals !== undefined) {
        if (overrides.deals instanceof Error) throw overrides.deals;
        return makeResponse(overrides.deals, overrides.dealsOk !== false, overrides.dealsStatus ?? 200);
      }
      return makeResponse([]);
    }
    if (target.includes("epicgames.com/freeGamesPromotions")) {
      if (overrides.epic !== undefined) {
        if (overrides.epic instanceof Error) throw overrides.epic;
        return makeResponse(overrides.epic, overrides.epicOk !== false, overrides.epicStatus ?? 200);
      }
      return makeResponse({ data: { Catalog: { searchStore: { elements: [] } } } });
    }
    if (target.includes("store.steampowered.com/search/results")) {
      if (overrides.steamSearch !== undefined) {
        if (overrides.steamSearch instanceof Error) throw overrides.steamSearch;
        return makeResponse(
          overrides.steamSearch,
          overrides.steamSearchOk !== false,
          overrides.steamSearchStatus ?? 200
        );
      }
      return makeResponse({ success: 1, results_html: "" });
    }
    if (target.includes("store.steampowered.com/api/appdetails")) {
      const appid = (target.match(/appids=(\d+)/) || [])[1];
      const details = overrides.steamDetails;
      if (details instanceof Error) throw details;
      if (details && appid && details[appid] !== undefined) {
        const entry = details[appid];
        if (entry instanceof Error) throw entry;
        return makeResponse({ [appid]: entry });
      }
      return makeResponse({});
    }
    throw new Error(`Unexpected URL in test: ${target}`);
  };
}

const NOW = new Date("2026-12-19T12:00:00.000Z");

function gamerPowerFixtures() {
  return [
    {
      id: 101,
      title: "Mega Game (Steam) Giveaway",
      worth: "$19.99",
      image: "https://www.gamerpower.com/offers/mega.jpg",
      description: "Play Mega Game 🎮 for free",
      open_giveaway_url: "https://www.gamerpower.com/open/mega-game-steam-giveaway",
      published_date: "2026-12-18 10:00:00",
      end_date: "2026-12-25 10:00:00",
      platforms: "PC, Steam",
      status: "Active",
      type: "Game"
    },
    {
      id: 102,
      title: "Dup Game (Epic Games) Giveaway",
      worth: "$9.99",
      image: "https://www.gamerpower.com/offers/dup.jpg",
      description: "Dup description",
      open_giveaway_url: "https://www.gamerpower.com/open/dup-game-epic-games-giveaway",
      published_date: "2026-12-17 08:00:00",
      end_date: "2026-12-30 08:00:00",
      platforms: "PC, Epic Games Store",
      status: "Active",
      type: "Game"
    },
    {
      id: 103,
      title: "Mystery (Deluxe Edition) Giveaway",
      worth: "$5.00",
      image: "https://www.gamerpower.com/offers/mystery.jpg",
      description: "Mystery game",
      open_giveaway_url: "https://www.gamerpower.com/open/mystery-giveaway",
      published_date: "2026-12-16 08:00:00",
      end_date: "2026-12-28 08:00:00",
      platforms: "PC",
      status: "Active",
      type: "Game"
    },
    {
      id: 104,
      title: "Expired (Steam) Giveaway",
      worth: "$12.00",
      open_giveaway_url: "https://www.gamerpower.com/open/expired",
      end_date: "2026-01-01 10:00:00",
      platforms: "PC, Steam",
      status: "Active",
      type: "Game"
    },
    {
      id: 105,
      title: "No Worth (Steam) Giveaway",
      worth: "N/A",
      open_giveaway_url: "https://www.gamerpower.com/open/no-worth",
      end_date: "2026-12-30 08:00:00",
      platforms: "PC, Steam",
      status: "Active",
      type: "Game"
    },
    {
      id: 106,
      title: "Ended Status (Steam) Giveaway",
      worth: "$4.99",
      open_giveaway_url: "https://www.gamerpower.com/open/ended-status",
      end_date: "2026-12-30 08:00:00",
      platforms: "PC, Steam",
      status: "Expired",
      type: "Game"
    }
  ];
}

function cheapSharkStores() {
  return [
    { storeID: "1", storeName: "Steam", isActive: 1 },
    { storeID: "25", storeName: "Epic Games Store", isActive: 1 },
    { storeID: "7", storeName: "GOG", isActive: 1 },
    { storeID: "99", storeName: "MacGameStore", isActive: 1 },
    { storeID: "4", storeName: "Amazon", isActive: 0 }
  ];
}

function cheapSharkDeals() {
  return [
    {
      title: "Mega Game",
      dealID: "deal%2Fmega",
      storeID: "1",
      salePrice: "0.00",
      normalPrice: "19.99",
      savings: "100.000000",
      thumb: "https://shared.steamstatic.com/mega.jpg",
      lastChange: 1766100000
    },
    {
      title: "Dup Game",
      dealID: "dealDup",
      storeID: "25",
      salePrice: "0.00",
      normalPrice: "9.99",
      savings: "100.000000",
      thumb: "https://cdn1.epicgames.com/dup.jpg",
      lastChange: 1766100001
    },
    {
      title: "Permanent Free Game",
      dealID: "dealFree",
      storeID: "1",
      salePrice: "0.00",
      normalPrice: "0.00",
      savings: "0",
      lastChange: 1766100002
    },
    {
      title: "Discounted Paid Game",
      dealID: "dealPaid",
      storeID: "1",
      salePrice: "4.99",
      normalPrice: "19.99",
      savings: "75",
      lastChange: 1766100003
    },
    {
      title: "Inactive Store Deal",
      dealID: "dealInactive",
      storeID: "4",
      salePrice: "0.00",
      normalPrice: "9.99",
      savings: "100",
      lastChange: 1766100004
    },
    {
      title: "Mac Only Deal",
      dealID: "dealMac",
      storeID: "99",
      salePrice: "0.00",
      normalPrice: "14.99",
      savings: "100",
      lastChange: 1766100005
    }
  ];
}

function epicFixtures() {
  return {
    data: {
      Catalog: {
        searchStore: {
          elements: [
            {
              title: "Epic Exclusive",
              id: "epic-1",
              description: "Exclusive game description",
              productSlug: "epic-exclusive-slug",
              catalogNs: { mappings: [] },
              keyImages: [{ type: "OfferImageWide", url: "https://cdn1.epicgames.com/exclusive.jpg" }],
              price: {
                totalPrice: {
                  discountPrice: 0,
                  originalPrice: 2999,
                  currencyCode: "USD",
                  currencyInfo: { decimals: 2 },
                  fmtPrice: { originalPrice: "29.99", discountPrice: "0" }
                }
              },
              promotions: {
                promotionalOffers: [
                  {
                    promotionalOffers: [
                      {
                        startDate: "2026-12-10T16:00:00.000Z",
                        endDate: "2026-12-30T16:00:00.000Z",
                        discountSetting: { discountType: "PERCENTAGE", discountPercentage: 0 }
                      }
                    ]
                  }
                ],
                upcomingPromotionalOffers: []
              }
            },
            {
              title: "Upcoming Free Game",
              id: "epic-2",
              productSlug: "upcoming-slug",
              price: {
                totalPrice: {
                  discountPrice: 0,
                  originalPrice: 1999,
                  currencyInfo: { decimals: 2 }
                }
              },
              promotions: {
                promotionalOffers: [],
                upcomingPromotionalOffers: [
                  {
                    promotionalOffers: [
                      {
                        startDate: "2026-12-25T16:00:00.000Z",
                        endDate: "2026-12-31T16:00:00.000Z",
                        discountSetting: { discountType: "PERCENTAGE", discountPercentage: 0 }
                      }
                    ]
                  }
                ]
              }
            },
            {
              title: "Zero Original Price Mystery",
              id: "epic-3",
              productSlug: "mystery",
              price: {
                totalPrice: {
                  discountPrice: 0,
                  originalPrice: 0,
                  currencyInfo: { decimals: 2 },
                  fmtPrice: { originalPrice: "0", discountPrice: "0" }
                }
              },
              promotions: {
                promotionalOffers: [
                  {
                    promotionalOffers: [
                      {
                        startDate: "2026-12-18T16:00:00.000Z",
                        endDate: "2026-12-20T16:00:00.000Z",
                        discountSetting: { discountType: "PERCENTAGE", discountPercentage: 0 }
                      }
                    ]
                  }
                ]
              }
            },
            {
              title: "Partial Discount Only",
              id: "epic-4",
              productSlug: "partial",
              price: {
                totalPrice: {
                  discountPrice: 999,
                  originalPrice: 1999,
                  currencyInfo: { decimals: 2 }
                }
              },
              promotions: {
                promotionalOffers: [
                  {
                    promotionalOffers: [
                      {
                        startDate: "2026-12-18T16:00:00.000Z",
                        endDate: "2026-12-20T16:00:00.000Z",
                        discountSetting: { discountType: "PERCENTAGE", discountPercentage: 50 }
                      }
                    ]
                  }
                ]
              }
            }
          ]
        }
      }
    }
  };
}

function steamSearchResultsHtml(items) {
  return items
    .map(
      (item) => `<a href="https://store.steampowered.com${item.path || `/app/${item.appid}/Slug/`}?snr=1_7_7_2300_150_1"
        data-ds-appid="${item.appids || item.appid}" class="search_result_row ds_collapse_flag ">
        <div class="search_capsule"><img src="${item.image || ""}" ></div>
        <div class="responsive_search_name_combined">
          <div class="search_name ellipsis"><span class="title">${item.titleHtml || item.title}</span></div>
          <div class="search_price_discount_combined responsive_secondrow" data-price-final="${item.finalCents}">
            <div class="search_discount_and_price responsive_secondrow">
              <div class="discount_block search_discount_block" data-price-final="${item.finalCents}" data-bundlediscount="0" data-discount="${item.discount}">
                <div class="discount_pct">-${item.discount}%</div>
                <div class="discount_prices">
                  <div class="discount_original_price">${item.originalLabel}</div>
                  <div class="discount_final_price">${item.finalLabel}</div>
                </div>
              </div>
            </div>
          </div>
        </div></a>`
    )
    .join("\n");
}

function steamSearchFixtures() {
  return {
    success: 1,
    results_html: steamSearchResultsHtml([
      {
        appid: "5711280",
        title: "Vampire Party",
        discount: 100,
        finalCents: 0,
        originalLabel: "$1.99",
        finalLabel: "$0.00",
        image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5711280/capsule.jpg"
      },
      {
        appid: "24010",
        title: "Train Simulator Classic",
        discount: 80,
        finalCents: 599,
        originalLabel: "$29.99",
        finalLabel: "$5.99",
        image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/24010/capsule.jpg"
      },
      {
        appid: "999",
        titleHtml: "Free &amp; Forever",
        discount: 100,
        finalCents: 0,
        originalLabel: "$4.99",
        finalLabel: "Free"
      },
      {
        appid: "888",
        title: "Stale Discount",
        discount: 100,
        finalCents: 0,
        originalLabel: "$9.99",
        finalLabel: "$0.00"
      },
      {
        appid: "777",
        path: "/bundle/777/",
        title: "Weekend Bundle",
        discount: 100,
        finalCents: 0,
        originalLabel: "$39.99",
        finalLabel: "$0.00"
      },
      {
        appid: "889",
        title: "Steam Only Game",
        discount: 100,
        finalCents: 0,
        originalLabel: "$5.99",
        finalLabel: "Free",
        image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/889/capsule.jpg"
      }
    ])
  };
}

function steamDetailsFixtures() {
  return {
    "5711280": {
      success: true,
      data: {
        name: "Vampire Party",
        type: "game",
        price_overview: { discount_percent: 100, initial: 199, final: 199 },
        header_image: "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5711280/header.jpg",
        short_description: "Throw rocks at friends",
        movies: [
          {
            id: 1,
            name: "Teaser",
            highlight: false,
            hls_h264: "https://video.akamai.steamstatic.com/store_trailers/5711280/teaser.m3u8"
          },
          {
            id: 2,
            name: "Gameplay Trailer",
            highlight: true,
            mp4: { max: "https://video.example/vampire-party-trailer.mp4" },
            hls_h264: "https://video.akamai.steamstatic.com/store_trailers/5711280/main.m3u8"
          }
        ]
      }
    },
    "999": {
      success: true,
      data: {
        name: "Free &amp; Forever",
        type: "dlc",
        price_overview: { discount_percent: 100, initial: 499 }
      }
    },
    "888": {
      success: true,
      data: {
        name: "Stale Discount",
        type: "game",
        price_overview: { discount_percent: 50, initial: 999 }
      }
    },
    "889": new Error("appdetails timeout")
  };
}

describe("FreeGames: إعدادات السيرفر", () => {
  test("القيم الافتراضية موجودة في createDefaultGuildConfig", () => {
    const cfg = shared.createDefaultGuildConfig("g1");
    assert.deepStrictEqual(cfg.freeGames, {
      enabled: false,
      channelId: null,
      mentionRoleId: null,
      minWorthUsd: 0,
      lastCheckAt: null,
      lastPostedAt: null,
      initialized: false,
      seenOffers: []
    });
  });

  test("resolveFreeGamesConfig يعيد نسخة آمنة للمستندات القديمة", () => {
    const resolved = shared.resolveFreeGamesConfig({});
    assert.equal(resolved.enabled, false);
    assert.equal(resolved.channelId, null);
    assert.equal(resolved.minWorthUsd, 0);
    assert.deepStrictEqual(resolved.seenOffers, []);
    assert.equal(shared.resolveFreeGamesConfig(null).initialized, false);

    const custom = shared.resolveFreeGamesConfig({
      freeGames: {
        enabled: true,
        channelId: "c1",
        mentionRoleId: "r1",
        minWorthUsd: 5,
        initialized: true,
        seenOffers: [{ key: "k1", at: "2026-12-19T00:00:00.000Z" }]
      }
    });
    assert.equal(custom.enabled, true);
    assert.equal(custom.channelId, "c1");
    assert.equal(custom.mentionRoleId, "r1");
    assert.equal(custom.minWorthUsd, 5);
    assert.notStrictEqual(custom.seenOffers, undefined);
    custom.seenOffers.push({ key: "mutated", at: "x" });
    assert.equal(custom.seenOffers.length, 2);
  });
});

describe("FreeGames: جالب العروض الحقيقية", () => {
  test("يطبّع البيانات ويدمج التكرار عبر المصادر ويستبعد غير المطابق", async () => {
    const result = await fetchFreeGameOffers({
      now: NOW,
      fetchImpl: makeFetchStub({
        gamerpower: gamerPowerFixtures(),
        stores: cheapSharkStores(),
        deals: cheapSharkDeals(),
        epic: epicFixtures()
      })
    });

    assert.deepStrictEqual(result.errors, []);
    assert.equal(result.fetchedAt, NOW.toISOString());

    const titles = result.offers.map((o) => o.title).sort();
    assert.deepStrictEqual(titles, [
      "Dup Game",
      "Epic Exclusive",
      "Mega Game",
      "Mystery (Deluxe Edition)"
    ]);

    const mega = result.offers.find((o) => o.title === "Mega Game");
    assert.equal(mega.store, "Steam");
    assert.equal(mega.originalPriceUsd, 19.99);
    assert.equal(mega.discountPercent, 100);
    assert.deepStrictEqual([...mega.sources].sort(), ["cheapshark", "gamerpower"]);
    assert.equal(mega.description, "Play Mega Game 🎮 for free");
    assert.equal(mega.endsAt, "2026-12-25T10:00:00.000Z");
    assert.equal(mega.publishedAt, "2026-12-18T10:00:00.000Z");
    assert.equal(mega.url, "https://www.gamerpower.com/open/mega-game-steam-giveaway");

    const dup = result.offers.find((o) => o.title === "Dup Game");
    assert.equal(dup.store, "Epic Games Store");
    assert.equal(dup.originalPriceUsd, 9.99);
    assert.deepStrictEqual([...dup.sources].sort(), ["cheapshark", "gamerpower"]);

    const mystery = result.offers.find((o) => o.title.startsWith("Mystery"));
    assert.equal(mystery.title, "Mystery (Deluxe Edition)");
    assert.equal(mystery.store, "PC");
    assert.equal(mystery.originalPriceUsd, 5);

    const epic = result.offers.find((o) => o.title === "Epic Exclusive");
    assert.equal(epic.store, "Epic Games Store");
    assert.equal(epic.originalPriceUsd, 29.99);
    assert.deepStrictEqual(epic.sources, ["epic"]);
    assert.equal(epic.url, "https://store.epicgames.com/en-US/p/epic-exclusive-slug");
    assert.equal(epic.endsAt, "2026-12-30T16:00:00.000Z");

    assert.ok(!result.offers.some((o) => /Permanent Free|Discounted Paid|Inactive Store|Mac Only/.test(o.title)));
    assert.ok(!result.offers.some((o) => /Upcoming|Zero Original|Partial Discount/.test(o.title)));
  });

  test("Steam: يجلب تخفيضات 100% الرسمية ويدمجها مع GamerPower دون تكرار", async () => {
    const result = await fetchFreeGameOffers({
      now: NOW,
      fetchImpl: makeFetchStub({
        gamerpower: [
          {
            id: 201,
            title: "Vampire Party (Steam) Giveaway",
            worth: "$1.99",
            image: "https://www.gamerpower.com/offers/vampire.jpg",
            description: "Vampire Party giveaway",
            open_giveaway_url: "https://www.gamerpower.com/open/vampire-party-steam-giveaway",
            published_date: "2026-12-18 11:04:07",
            end_date: "2026-12-20 20:59:00",
            platforms: "PC, Steam",
            status: "Active",
            type: "Game"
          }
        ],
        steamSearch: steamSearchFixtures(),
        steamDetails: steamDetailsFixtures()
      })
    });

    assert.deepStrictEqual(result.errors, []);
    assert.deepStrictEqual(
      result.offers.map((o) => o.title).sort(),
      ["Steam Only Game", "Vampire Party"]
    );

    const vampire = result.offers.find((o) => o.title === "Vampire Party");
    assert.equal(vampire.store, "Steam");
    assert.equal(vampire.source, "steam");
    assert.deepStrictEqual([...vampire.sources].sort(), ["gamerpower", "steam"]);
    assert.equal(vampire.originalPriceUsd, 1.99);
    assert.equal(vampire.url, "https://store.steampowered.com/app/5711280/");
    assert.equal(vampire.imageUrl, "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/5711280/header.jpg");
    assert.equal(vampire.description, "Throw rocks at friends");
    assert.equal(vampire.trailerUrl, "https://video.example/vampire-party-trailer.mp4");
    assert.equal(vampire.endsAt, "2026-12-20T20:59:00.000Z");
    assert.equal(vampire.publishedAt, "2026-12-18T11:04:07.000Z");

    // عند فشل طلب التفاصيل الثانوي نُبقي العرض من نتيجة البحث الرسمية
    const steamOnly = result.offers.find((o) => o.title === "Steam Only Game");
    assert.equal(steamOnly.source, "steam");
    assert.deepStrictEqual(steamOnly.sources, ["steam"]);
    assert.equal(steamOnly.originalPriceUsd, 5.99);
    assert.equal(steamOnly.url, "https://store.steampowered.com/app/889/");
    assert.equal(steamOnly.imageUrl, "https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/889/capsule.jpg");
    assert.equal(steamOnly.description, null);
    assert.equal(steamOnly.trailerUrl, null);

    // 80% فقط، DLC، خصم قديم غير متطابق، والحزم مستبعدة
    assert.ok(!result.offers.some((o) => /Train Simulator|Free & Forever|Stale Discount|Weekend Bundle/.test(o.title)));
  });

  test("يرسل الألعاب فقط ويستبعد DLC والحزم والإضافات والألبومات", async () => {
    const result = await fetchFreeGameOffers({
      now: NOW,
      fetchImpl: makeFetchStub({
        gamerpower: [
          {
            id: 301,
            title: "Real Game (Steam) Giveaway",
            worth: "$9.99",
            description: "A real standalone game",
            open_giveaway_url: "https://www.gamerpower.com/open/real-game-steam-giveaway",
            end_date: "2026-12-30 10:00:00",
            platforms: "PC, Steam",
            status: "Active",
            type: "Game"
          },
          {
            id: 302,
            title: "HITMAN WOA - The Undying Pack (Steam) Giveaway",
            worth: "$4.99",
            open_giveaway_url: "https://www.gamerpower.com/open/undying-pack",
            end_date: "2026-12-30 10:00:00",
            platforms: "PC, Steam",
            status: "Active",
            type: "Game"
          },
          {
            id: 303,
            title: "Game Soundtrack (Steam) Giveaway",
            worth: "$3.99",
            open_giveaway_url: "https://www.gamerpower.com/open/soundtrack",
            end_date: "2026-12-30 10:00:00",
            platforms: "PC, Steam",
            status: "Active",
            type: "Game"
          },
          {
            id: 304,
            title: "Not A Game (Steam) Giveaway",
            worth: "$4.99",
            open_giveaway_url: "https://www.gamerpower.com/open/dlc",
            end_date: "2026-12-30 10:00:00",
            platforms: "PC, Steam",
            status: "Active",
            type: "DLC"
          }
        ],
        stores: cheapSharkStores(),
        deals: [
          {
            title: "Another Game",
            dealID: "dealReal",
            storeID: "1",
            salePrice: "0.00",
            normalPrice: "19.99",
            savings: "100",
            lastChange: 1766100000
          },
          {
            title: "Another Game - Season Pass",
            dealID: "dealPass",
            storeID: "1",
            salePrice: "0.00",
            normalPrice: "29.99",
            savings: "100",
            lastChange: 1766100001
          },
          {
            title: "Bonus Expansion",
            dealID: "dealExpansion",
            storeID: "25",
            salePrice: "0.00",
            normalPrice: "14.99",
            savings: "100",
            lastChange: 1766100002
          },
          {
            title: "Deluxe Upgrade",
            dealID: "dealUpgrade",
            storeID: "7",
            salePrice: "0.00",
            normalPrice: "9.99",
            savings: "100",
            lastChange: 1766100003
          }
        ]
      })
    });

    assert.deepStrictEqual(result.errors, []);
    assert.deepStrictEqual(
      result.offers.map((o) => o.title).sort(),
      ["Another Game", "Real Game"]
    );
    assert.equal(shared.isGameOfferTitle("The Undying Pack"), false);
    assert.equal(shared.isGameOfferTitle("epic game soundtrack"), false);
    assert.equal(shared.isGameOfferTitle("Deluxe Edition"), true);
    assert.equal(shared.isGameOfferTitle("Vampire Party"), true);
  });

  test("فشل مصدر لا يمنع عروض المصادر الأخرى ويُسجَّل الخطأ", async () => {
    const result = await fetchFreeGameOffers({
      now: NOW,
      fetchImpl: makeFetchStub({
        gamerpower: new Error("network down"),
        stores: new Error("cheapshark down"),
        epic: epicFixtures()
      })
    });
    assert.equal(result.offers.length, 1);
    assert.equal(result.offers[0].title, "Epic Exclusive");
    assert.equal(result.errors.length, 2);
    assert.ok(result.errors.some((e) => e.includes("GamerPower")));
    assert.ok(result.errors.some((e) => e.includes("CheapShark")));
  });
});

describe("FreeGames: الرسالة بدون إيموجيات", () => {
  const offer = {
    key: "steam:test",
    source: "gamerpower",
    sources: ["gamerpower", "cheapshark"],
    sourceIds: ["gamerpower:1", "cheapshark:2"],
    title: "Game 🎮 Title",
    store: "Steam 🎉",
    originalPriceUsd: 19.99,
    discountPercent: 100,
    url: "https://example.com/game",
    imageUrl: "https://example.com/image.jpg",
    description: "Play 😀 now 🔥 with friends",
    trailerUrl: "https://example.com/trailer.mp4",
    platforms: ["PC", "Steam"],
    startsAt: null,
    endsAt: "2026-12-25T10:00:00.000Z",
    publishedAt: "2026-12-18T10:00:00.000Z"
  };

  test("stripEmojis يزيل الرموز التعبييرية من النصوص", () => {
    assert.equal(stripEmojis("Game 🎮 Title 🔥"), "Game Title");
  });

  test("الـ payload: Embed بالاسم والشرح والصورة وزرّان بلا أي إيموجي", () => {
    const payload = buildFreeGameMessage(offer, { mentionRoleId: "123456789" });
    const serialized = JSON.stringify(payload);
    assert.ok(!EMOJI_RE.test(serialized), "يجب ألا يحتوي أي إيموجي");
    EMOJI_RE.lastIndex = 0;

    assert.equal(payload.content, "<@&123456789>");
    const embed = payload.embeds[0];
    assert.equal(embed.title, "Game Title");
    assert.equal(embed.url, offer.url);
    assert.equal(embed.description, "Play now with friends");
    assert.deepStrictEqual(embed.image, { url: offer.imageUrl });
    assert.equal(embed.fields[0].name, "المنصة");
    assert.equal(embed.fields[0].value, "Steam");
    assert.ok(embed.thumbnail.url.includes("store.steampowered.com"));
    assert.equal(embed.footer, undefined);
    assert.equal(embed.timestamp, undefined);

    const buttons = payload.components[0].components;
    assert.equal(buttons.length, 2);
    assert.deepStrictEqual(buttons[0], {
      type: 2,
      style: 5,
      label: "إضافة اللعبة للمكتبة",
      url: offer.url
    });
    assert.deepStrictEqual(buttons[1], {
      type: 2,
      style: 5,
      label: "مشاهدة إعلان اللعبة",
      url: offer.trailerUrl
    });
  });

  test("بدون إعلان يُحذف زر الإعلان وبدون وصف يُستخدم نص مختصر", () => {
    const payload = buildFreeGameMessage(
      { ...offer, trailerUrl: null, description: null, store: "Epic Games Store" },
      {}
    );
    assert.equal(payload.content, undefined);
    const embed = payload.embeds[0];
    assert.equal(embed.description, "اللعبة متاحة الآن مجاناً على Epic Games Store.");
    assert.equal(payload.components[0].components.length, 1);
    assert.equal(payload.components[0].components[0].label, "إضافة اللعبة للمكتبة");
    assert.ok(!EMOJI_RE.test(JSON.stringify(payload)));
    EMOJI_RE.lastIndex = 0;
  });
});

describe("FreeGames: موديول البوت (pollFreeGames)", () => {
  function makeSetup() {
    const sent = [];
    const channel = {
      id: "c1",
      isTextBased: () => true,
      send: async (payload) => {
        sent.push(payload);
        return { id: `m${sent.length}` };
      }
    };
    const guild = { id: "g1", channels: { cache: new Map([["c1", channel]]) } };
    const client = {
      guilds: { cache: new Map([["g1", guild]]) },
      guildConfigCache: new Map()
    };
    const baseConfig = {
      guildId: "g1",
      prefix: "!",
      commandOverrides: [],
      freeGames: {
        enabled: true,
        channelId: "c1",
        mentionRoleId: null,
        minWorthUsd: 0,
        lastCheckAt: null,
        lastPostedAt: null,
        initialized: false,
        seenOffers: []
      }
    };
    return { client, channel, sent, baseConfig };
  }

  function gamerPowerOffer(id, title, worth) {
    return {
      id,
      title: `${title} (Steam) Giveaway`,
      worth,
      image: `https://www.gamerpower.com/offers/${id}.jpg`,
      description: "Real offer description",
      open_giveaway_url: `https://www.gamerpower.com/open/${id}`,
      published_date: "2026-12-18 10:00:00",
      end_date: "2099-12-30 10:00:00",
      platforms: "PC, Steam",
      status: "Active",
      type: "Game"
    };
  }

  test("أول فحص يبني خط أساس بلا إرسال ثم يرسل الجديد فقط دون تكرار", async () => {
    const { client, sent, baseConfig } = makeSetup();
    const saved = [];

    const origFetch = global.fetch;
    const origUpdate = shared.GuildConfig.findOneAndUpdate;
    let currentItems = [gamerPowerOffer(1, "Alpha Quest", "$9.99")];
    global.fetch = makeFetchStub({
      get gamerpower() {
        return currentItems;
      }
    });
    shared.GuildConfig.findOneAndUpdate = async (_filter, update) => {
      saved.push(update.$set.freeGames);
      return null;
    };

    const seed = (freeGames) => {
      client.guildConfigCache.set("g1", {
        data: { ...baseConfig, freeGames },
        expiresAt: Date.now() + 60_000
      });
    };

    try {
      seed(baseConfig.freeGames);
      await freeGamesManager.pollFreeGames(client);
      assert.equal(sent.length, 0, "أول فحص لا يرسل العروض القديمة");
      assert.equal(saved.length, 1);
      assert.equal(saved[0].initialized, true);
      assert.deepStrictEqual(saved[0].seenOffers.map((e) => e.key), ["steam:alpha quest"]);

      // فحص ثانٍ: يظهر عرض جديد فقط
      seed(saved[0]);
      currentItems = [
        gamerPowerOffer(1, "Alpha Quest", "$9.99"),
        gamerPowerOffer(2, "Gamma Quest", "$9.99")
      ];
      await freeGamesManager.pollFreeGames(client);
      assert.equal(sent.length, 1, "يُرسل العرض الجديد فقط");
      const payload = sent[0];
      assert.equal(payload.embeds[0].title, "Gamma Quest");
      assert.ok(!EMOJI_RE.test(JSON.stringify(payload)), "الرسالة بلا إيموجي");
      EMOJI_RE.lastIndex = 0;
      assert.equal(saved[1].lastPostedAt !== null, true);
      assert.deepStrictEqual(
        saved[1].seenOffers.map((e) => e.key).sort(),
        ["steam:alpha quest", "steam:gamma quest"]
      );

      // فحص ثالث بنفس العروض: لا تكرار
      seed(saved[1]);
      await freeGamesManager.pollFreeGames(client);
      assert.equal(sent.length, 1, "لا تكرار لنفس العرض");
    } finally {
      global.fetch = origFetch;
      shared.GuildConfig.findOneAndUpdate = origUpdate;
    }
  });

  test("عرض أقل من minWorthUsd لا يُرسل", async () => {
    const { client, sent, baseConfig } = makeSetup();
    const saved = [];

    const origFetch = global.fetch;
    const origUpdate = shared.GuildConfig.findOneAndUpdate;
    global.fetch = makeFetchStub({
      gamerpower: [
        gamerPowerOffer(11, "Cheap Game", "$9.99"),
        gamerPowerOffer(12, "Expensive Game", "$29.99")
      ]
    });
    shared.GuildConfig.findOneAndUpdate = async (_filter, update) => {
      saved.push(update.$set.freeGames);
      return null;
    };
    const seed = (freeGames) => {
      client.guildConfigCache.set("g1", {
        data: { ...baseConfig, freeGames },
        expiresAt: Date.now() + 60_000
      });
    };

    try {
      seed({ ...baseConfig.freeGames, initialized: true, minWorthUsd: 20 });
      await freeGamesManager.pollFreeGames(client);
      assert.equal(sent.length, 1);
      assert.equal(sent[0].embeds[0].title, "Expensive Game");
      assert.deepStrictEqual(saved[0].seenOffers.map((e) => e.key), ["steam:expensive game"]);
    } finally {
      global.fetch = origFetch;
      shared.GuildConfig.findOneAndUpdate = origUpdate;
    }
  });
});
