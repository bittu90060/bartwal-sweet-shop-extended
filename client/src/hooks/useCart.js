import {
  useState,
  useEffect,
  useCallback,
} from "react";

import { useToast } from "../components/Feedback";

// ========================================
// CART CONFIGURATION
// ========================================

const CART_KEY = "cart";

const MIN_QUANTITY = 1;

const MAX_QUANTITY = 20;

// ========================================
// VALIDATE CART ITEM
// ========================================

function validCartItem(item) {
  return (
    item !== null &&

    typeof item === "object" &&

    typeof item.product === "string" &&

    Boolean(item.product.trim()) &&

    typeof item.sku === "string" &&

    Boolean(item.sku.trim()) &&

    Number.isInteger(item.qty) &&

    item.qty >= MIN_QUANTITY &&

    item.qty <= MAX_QUANTITY
  );
}

// ========================================
// RESTORE SAVED CART
// ========================================

function readCart() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(CART_KEY) || "[]"
    );

    if (!Array.isArray(saved)) {
      return [];
    }

    return saved.filter(validCartItem);

  } catch {
    return [];
  }
}

// ========================================
// CART HOOK
// ========================================

export default function useCart() {
  const { notify } = useToast();

  const [state, setState] = useState(() => ({
    cart: readCart(),

    notice: null,
  }));

  const cart = state.cart;

  // ========================================
  // SAVE CART TO LOCAL STORAGE
  // ========================================

  useEffect(() => {
    try {
      localStorage.setItem(
        CART_KEY,

        JSON.stringify(cart)
      );

    } catch {
      notify(
        "Your cart could not be saved on this device.",
        "warning"
      );
    }

  }, [
    cart,
    notify,
  ]);

  // ========================================
  // SHOW CART NOTIFICATIONS
  // ========================================

  useEffect(() => {
    if (!state.notice) {
      return;
    }

    notify(
      state.notice.message,

      state.notice.type
    );

  }, [
    state.notice,
    notify,
  ]);

  // ========================================
  // UPDATE CART
  // ========================================

  const C = useCallback((value) => {
    setState((previous) => {
      const nextCart =
        typeof value === "function"

          ? value(previous.cart)

          : value;

      if (!Array.isArray(nextCart)) {
        return previous;
      }

      return {
        ...previous,

        cart: nextCart.filter(validCartItem),
      };
    });
  }, []);

  // ========================================
  // ADD PRODUCT TO CART
  // ========================================

  const add = useCallback((product, sku) => {

    // VALIDATE PRODUCT AND SKU

    if (
      typeof product !== "string" ||
      !product.trim() ||
      typeof sku !== "string" ||
      !sku.trim()
    ) {
      setState((previous) => ({
        ...previous,

        notice: {
          message: "Please select a valid product variant.",

          type: "warning",
        },
      }));

      return;
    }

    // UPDATE CART

    setState((previous) => {
      const oldCart = previous.cart;

      const existing = oldCart.find(
        (item) =>
          item.product === product &&
          item.sku === sku
      );

      // ====================================
      // MAXIMUM QUANTITY VALIDATION
      // ====================================

      if (
        existing &&
        existing.qty >= MAX_QUANTITY
      ) {
        return {
          ...previous,

          notice: {
            message:
              `Maximum quantity of ${MAX_QUANTITY} reached.`,

            type: "warning",
          },
        };
      }

      // ====================================
      // INCREASE OR ADD PRODUCT
      // ====================================

      const updatedCart = existing

        ? oldCart.map((item) =>
            item.product === product &&
            item.sku === sku

              ? {
                  ...item,

                  qty: Math.min(
                    MAX_QUANTITY,

                    item.qty + 1
                  ),
                }

              : item
          )

        : [
            ...oldCart,

            {
              product,

              sku,

              qty: MIN_QUANTITY,
            },
          ];

      return {
        cart: updatedCart,

        notice: {
          message: existing

            ? "Cart quantity updated successfully."

            : "Product added to cart successfully.",

          type: "success",
        },
      };
    });

  }, []);

  // ========================================
  // RETURN CART CONTROLS
  // ========================================

  return {
    cart,

    C,

    add,
  };
}