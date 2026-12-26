export const templates = {
  categories: {
    name: "",
    slug: "",
    position: 0,
  },

  branches: {
    name: "",

    location: {
      type: "Point",

      coordinates: ["", ""],
    },

    deliveryRadiusKm: 3,

    deliveryPincodes: [],

    active: false,
  },

  products: {
    name: "",
    slug: "",
    category: "",
    ingredients: [],
    allergens: [],
    origin: "",
    shelfLife: "",
    veg: true,
    sugarFree: false,
    image: "",
    variants: [
      {
        sku: "",
        weight: "250g",
        price: 0,
      },
    ],
  },

  inventory: {
    branch: "",
    product: "",
    sku: "",
    stock: 0,
  },

  pages: {
    slug: "",
    title: "",
    content: "",
  },
};
