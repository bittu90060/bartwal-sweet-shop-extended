export const columns = {
  categories: [
    ["name", "Category Name"],
    ["slug", "Slug"],
    ["position", "Position"],
  ],

  branches: [
    ["name", "Branch Name"],
    ["deliveryPincodes", "Delivery PIN Codes"],
    ["deliveryRadiusKm", "Radius"],
    ["active", "Status"],
  ],

  products: [
    ["image", "Image"],
    ["name", "Product Name"],
    ["category", "Category"],
    ["origin", "Origin"],
    ["variants", "Weight & Price"],
    ["veg", "Vegetarian"],
  ],

  inventory: [
    ["product", "Product Name"],
    ["sku", "Product SKU"],
    ["branch", "Branch"],
    ["stock", "Available Stock"],
  ],

  orders: [
    ["_id", "Order ID"],
    ["total", "Total Amount"],
    ["status", "Order Status"],
    ["address", "Delivery Address"],
    ["createdAt", "Order Date"],
  ],

  pages: [
    ["title", "Page Title"],
    ["slug", "Slug"],
    ["updatedAt", "Last Updated"],
  ],
};
