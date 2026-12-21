export const defaults = {
  id: "shop",
  name: "Geetai Groceries",
  logo: "/logo.svg",
  announcement: "Free delivery on orders above ₹999",
  phone: "",
  email: "",
  whatsapp: "",
  address: "",
  hours: "",
  maps: "",
  facebook: "",
  instagram: "",
  gst: "",
  fssai: "",
  about:
    "From a handful of almonds at breakfast to a pinch of masala in the family dal, Geetai Groceries brings the ingredients of an Indian kitchen together in one shop.",
  strengths: "",
  shipping: "",
  privacy: "",
  terms: "",
  refund: "",
  pickup: false,
  notifications: false,
};
export const rows = [
  ["Almonds", 960, "California|Mamra|Gurbandi", "Badam बदाम बादाम", "बदाम"],
  ["Cashews", 1300, "W240|W320|W180|W210|Broken Cashews", "Kaju काजू", "काजू"],
  ["Raisins", 440, "Green|Black|Golden", "Kishmish मनुका किशमिश", "मनुका"],
  ["Pistachios", 1600, "Salted|Unsalted|Roasted", "Pista पिस्ता", "पिस्ता"],
  ["Dates", 840, "Ajwa|Medjool|Kimia", "Khajur खजूर", "खजूर"],
  ["Walnuts", 1200, "Halves", "Akhrot अक्रोड अखरोट", "अक्रोड"],
  ["Anjeer", 1480, "Dried", "Figs अंजीर", "अंजीर"],
  ["Mixed Dry Fruits", 1160, "Classic", "Trail mix", "मिश्र सुकामेवा"],
  ["Cardamom", 2800, "Green", "Elaichi इलायची वेलची", "वेलची"],
  ["Cloves", 1200, "Whole", "Laung लवंग लौंग", "लवंग"],
  ["Cinnamon", 640, "Sticks", "Dalchini दालचीनी दालचिनी", "दालचिनी"],
  ["Black Pepper", 920, "Whole", "Kali mirch मिरी काली मिर्च", "काळी मिरी"],
  ["Cumin", 520, "Whole", "Jeera Jira जिरे जीरा", "जिरे"],
  ["Turmeric Powder", 320, "Ground", "Haldi हळद हल्दी", "हळद"],
  ["Chilli Powder", 480, "Kashmiri|Hot", "Mirchi मिरची मिर्च", "लाल तिखट"],
  ["Coriander Powder", 300, "Ground", "Dhania धणे धनिया", "धणे पूड"],
  ["Cumin Powder", 560, "Ground", "Jeera जिरे जीरा", "जिरे पूड"],
  ["Garam Masala", 800, "Blend", "गरम मसाला", "गरम मसाला"],
  ["Kolhapuri Masala", 720, "Blend", "कोल्हापुरी", "कोल्हापुरी मसाला"],
  ["Goda Masala", 680, "Blend", "गोडा", "गोडा मसाला"],
  ["Kitchen King Masala", 880, "Blend", "किचन किंग", "किचन किंग मसाला"],
  ["Toor Dal", 180, "Split", "Tur Arhar तूर अरहर", "तूर डाळ"],
  ["Moong Dal", 160, "Split", "Mung मूग मूंग", "मूग डाळ"],
  ["Chana Dal", 120, "Split", "Bengal gram हरभरा चना", "हरभरा डाळ"],
  ["Masoor Dal", 140, "Split", "Lentils मसूर", "मसूर डाळ"],
  ["Urad Dal", 160, "Split", "Udid उडीद उड़द", "उडीद डाळ"],
  ["Rajma", 240, "Red", "Kidney beans राजमा", "राजमा"],
  ["Kabuli Chana", 200, "Whole", "Chickpeas Chole छोले काबुली", "काबुली चणे"],
  ["Pumpkin Seeds", 800, "Shelled", "भोपळा", "भोपळ्याच्या बिया"],
  ["Chia Seeds", 560, "Classic", "चिया", "चिया बिया"],
  ["Flax Seeds", 280, "Brown", "Alsi जवस अलसी", "जवस"],
  ["Sunflower Seeds", 600, "Shelled", "सूर्यफूल", "सूर्यफूल बिया"],
  ["Dry Fruit Gift Box", 1800, "Festive", "Hamper", "भेटपेटी"],
  ["Nut Trio Combo", 1360, "Classic", "Bundle", "सुकामेवा कॉम्बो"],
];
export const stamp = () => new Date().toISOString();
export function sample() {
  const data = {};
  function add(k, obj) {
    (data[k] ??= {})[obj.id] = { createdAt: stamp(), enabled: true, ...obj };
  }
  add("settings", {
    ...defaults,
    phone: "+91 00000 00000",
    pickup: true,
    notifications: true,
    address: "Demo store, Pune, Maharashtra",
    strengths:
      "Choose your own pack size|Pre-packed and loose options|Track every order|Delivery or store pickup",
  });
  add("deliveryZones", {
    id: "india",
    pins: "*",
    charge: 59,
    minimum: 0,
    free: 999,
    eta: "2–5 days",
  });
  const ids = [
    "dry-fruits",
    "spices",
    "pulses",
    "gift-boxes",
    "combos",
    "seeds",
  ];
  [
    "Dry Fruits",
    "Spices",
    "Pulses",
    "Gift Boxes",
    "Combo Offers",
    "Healthy Seeds",
  ].forEach((name, i) =>
    add("categories", {
      id: ids[i],
      name,
      mr: ["सुकामेवा", "मसाले", "डाळी", "भेटपेट्या", "कॉम्बो ऑफर", "पौष्टिक बिया"][i],
      position: i,
      image: "/cat" + i + ".webp",
      subcategories:
        i === 1
          ? "Whole Spices, Powdered Spices, Blended Spices"
          : i === 0
            ? "Nuts, Dried Fruits, Mixes"
            : i === 2
              ? "Dal, Beans"
              : "",
    }),
  );
  ["Premium Dry Fruits", "Authentic Indian Spices", "Everyday Pulses"].forEach(
    (name, i) =>
      add("banners", {
        id: ids[i],
        name,
        position: i,
        image: "/hero" + i + ".webp",
        link: "/shop/" + ids[i],
        button: ["Shop Dry Fruits", "Explore Spices", "Shop Now"][i],
        subtitle: [
          "Discover the richness of nature in every bite.",
          "Bring authentic flavours to your kitchen.",
          "Discover essentials for your everyday meals.",
        ][i],
      }),
  );
  add("banners", {
    id: "offer",
    name: "A little extra for your pantry",
    subtitle: "Discover everyday savings on selected packs.",
    link: "/shop",
    button: "Shop the offer",
    image: "/hero1.webp",
    position: 0,
    offer: true,
  });

  rows.forEach(([name, price, types, aliases, mr], i) => {
    let category =
        ids[i < 8 ? 0 : i < 21 ? 1 : i < 28 ? 2 : i < 32 ? 5 : i - 29],
      id = name.toLowerCase().replaceAll(" ", "-"),
      images = [i < 32 ? "/p" + i + ".webp" : "/cat" + (i - 29) + ".webp"];
    add("products", {
      id,
      name,
      aliases,
      mr,
      category,
      images,
      sub:
        i < 8
          ? [2, 4, 6].includes(i)
            ? "Dried Fruits"
            : i === 7
              ? "Mixes"
              : "Nuts"
          : i < 13
            ? "Whole Spices"
            : i < 17
              ? "Powdered Spices"
              : i < 21
                ? "Blended Spices"
                : i < 26
                  ? "Dal"
                  : i < 28
                    ? "Beans"
                    : "",
      best: [0, 1, 3, 4, 2, 13, 21, 7].includes(i),
      featured: [8, 14, 22, 32, 28, 33].includes(i),
      position: i,
      description:
        "Choose your preferred variety and pack size for " +
        name.toLowerCase() +
        ".",
    });
    types.split("|").forEach((variety, j) => {
      const perKg =
        i === 1
          ? [1300, 1100, 1800, 1500, 800][j]
          : Math.round(price * (1 + j * 0.2));
      const weights =
        i >= 32
          ? [500, 1000]
          : i >= 8 && i < 21
            ? [100, 50, 200, 250, 500, 1000]
            : [250, 100, 200, 500, 1000, 2000, 5000];
      weights.forEach((grams, k) => {
        let sku = "GG" + (101 + i) + "-" + j + "-" + grams,
          loose = i === 1 || category === "pulses",
          stockId = loose ? id + "-" + j : sku,
          selling = Math.round((perKg * grams) / 1000);
        add("productVariants", {
          id: sku,
          product: id,
          variety,
          grams,
          sku,
          stockId,
          loose,
          price: selling,
          mrp: Math.ceil(selling * 1.18),
          images: [],
          position: j * 10 + k,
        });
        add("inventory", {
          id: stockId,
          stock: loose ? 20000 : k === 6 ? 3 : 40,
          loose,
        });
      });
    });
  });
  ["Asha Demo", "Ravi Demo", "Mira Demo"].forEach((name, i) => {
    let email = "sample" + i + "@example.invalid",
      customer = {
        name,
        email,
        phone: "900000000" + i,
        address: "Sample address " + i,
        city: "Pune",
        state: "Maharashtra",
        pin: "411001",
        consent: false,
      },
      uid = "example" + i;
    add("users", { id: uid, email, name, addresses: [customer] });
    let v = data.productVariants["GG" + (101 + i) + "-0-250"],
      p = data.products[v.product],
      total = v.price + 59,
      createdAt = new Date(Date.now() - i * 86400000).toISOString(),
      status = ["Pending Confirmation", "Confirmed", "Delivered"][i];
    data.inventory[v.stockId].stock -= v.loose ? 250 : 1;
    add("orders", {
      id: "GG-SAMPLE" + i,
      uid,
      createdAt,
      customer,
      items: [
        {
          ...v,
          name: p.name,
          image: p.images[0],
          qty: 1,
          category: p.category,
        },
      ],
      method: "COD",
      payment: i === 2 ? "Paid" : "Pending",
      total,
      subtotal: v.price,
      delivery: 59,
      discount: 0,
      status,
      timeline: [{ status, at: createdAt }],
    });
  });
  return data;
}
