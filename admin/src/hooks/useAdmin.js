import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useSelector } from "react-redux";

import {
  api,
  restore,
  setAuth,
  errorText,
} from "../api";

import { useToast } from "../components/Feedback";

import { templates } from "../constants/templates";
import { columns } from "../constants/columns";
import { nextStatus } from "../constants/orderStatus";

import { getId } from "../utils/getId";
import { referenceName } from "../utils/formatValue";
import { validateDraft } from "../utils/validation";

// ========================================
// RESOURCE CONFIGURATION
// ========================================

const ADMIN_TABS = [
  "orders",
  "categories",
  "branches",
  "products",
  "inventory",
  "pages",
];

const MANAGER_TABS = [
  "orders",
  "inventory",
];

const EDITABLE_TABS = [
  "categories",
  "branches",
  "products",
  "inventory",
  "pages",
];

const REFERENCE_TABS = [
  "branches",
  "categories",
  "products",
];

// ========================================
// ERROR MESSAGE HELPER
// ========================================

function getErrorMessage(
  error,
  fallback = "Something went wrong."
) {
  return String(
    errorText(error) ||
    error?.message ||
    fallback
  );
}

// ========================================
// ADMIN HOOK
// ========================================

export default function useAdmin() {
  const user = useSelector(
    (state) => state.auth.user
  );

  const { notify } = useToast();

  const [tab, T] = useState("overview");

  const [rows, R] = useState([]);

  const [error, E] = useState("");

  const [tableError, setTableError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [draft, D] = useState(null);

  const [id, I] = useState(null);

  const [search, setSearch] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [branches, setBranches] =
    useState([]);

  const [categories, setCategories] =
    useState([]);

  const [products, setProducts] =
    useState([]);

  const [branchFilter, setBranchFilter] =
    useState("");

  const [stockFilter, setStockFilter] =
    useState("");

  const tableRequest = useRef(0);

  const referenceRequest = useRef(0);

  const mutationInProgress = useRef(false);

  const activeScope = useRef("");

  const activeAccount = useRef("");

  const [loadedScope, setLoadedScope] =
    useState("");

  const isAdmin = user?.role === "admin";

  const isManager =
    user?.role === "branch_manager";

  const accountKey = user
    ? JSON.stringify([
        user._id || user.id || user.email,
        user.role,
        getId(user.branch),
      ])
    : "";

  const scopeKey = JSON.stringify([
    accountKey,
    tab,
  ]);

  // ========================================
  // PERMISSION CHECKS
  // ========================================

  const canLoad =
    Boolean(user) &&
    (
      (isAdmin && ADMIN_TABS.includes(tab)) ||
      (isManager && MANAGER_TABS.includes(tab))
    );

  const canEdit =
    isAdmin && EDITABLE_TABS.includes(tab);

  // ========================================
  // LOAD TABLE RECORDS
  // ========================================

  const load = useCallback(async () => {
    if (
      !canLoad ||
      activeScope.current !== scopeKey
    ) {
      return;
    }

    const requestId = ++tableRequest.current;

    setLoading(true);

    setTableError("");

    try {
      const result = await api.get(
        "/admin/" + tab
      );

      if (!Array.isArray(result)) {
        throw new Error(
          "Unexpected table response format."
        );
      }

      if (
        requestId === tableRequest.current &&
        activeScope.current === scopeKey
      ) {
        R(result);

        setLoadedScope(scopeKey);
      }

    } catch (err) {
      if (
        requestId === tableRequest.current &&
        activeScope.current === scopeKey
      ) {
        const message = getErrorMessage(
          err,
          "Unable to load records."
        );

        setTableError(message);

        notify(
          "Unable to load records.",
          "error"
        );
      }

    } finally {
      if (
        requestId === tableRequest.current &&
        activeScope.current === scopeKey
      ) {
        setLoading(false);
      }
    }

  }, [
    canLoad,
    scopeKey,
    tab,
    notify,
  ]);

  // ========================================
  // LOAD REFERENCE DATA
  // ========================================

  const loadReferences = useCallback(
    async () => {
      if (
        !isAdmin ||
        activeAccount.current !== accountKey
      ) {
        return;
      }

      const requestId =
        ++referenceRequest.current;

      const requests = [
        {
          name: "Branches",
          url: "/admin/branches",
          setter: setBranches,
        },

        {
          name: "Categories",
          url: "/admin/categories",
          setter: setCategories,
        },

        {
          name: "Products",
          url: "/admin/products",
          setter: setProducts,
        },
      ];

      const errors = [];

      await Promise.allSettled(
        requests.map(
          async ({ name, url, setter }) => {
            try {
              const response =
                await api.get(url);

              const data = [
                response,
                response?.data,
                response?.items,
                response?.data?.items,
                response?.data?.data,
                response?.products,
                response?.data?.products,
                response?.branches,
                response?.data?.branches,
                response?.categories,
                response?.data?.categories,
              ].find(Array.isArray);

              if (!data) {
                throw new Error(
                  "Unexpected API response format."
                );
              }

              if (
                requestId ===
                  referenceRequest.current &&
                activeAccount.current ===
                  accountKey
              ) {
                setter(data);
              }

            } catch (err) {
              errors.push(
                `${name}: ${getErrorMessage(err)}`
              );
            }
          }
        )
      );

      if (
        errors.length &&
        requestId === referenceRequest.current &&
        activeAccount.current === accountKey
      ) {
        E(errors.join(" | "));

        notify(
          "Some dropdown data could not be loaded.",
          "warning"
        );
      }
    },

    [
      isAdmin,
      accountKey,
      notify,
    ]
  );

  // ========================================
  // RESTORE SESSION
  // ========================================

  useEffect(() => {
    restore().catch(() => {});
  }, []);

  // ========================================
  // LOAD REFERENCES ON ACCOUNT CHANGE
  // ========================================

  useEffect(() => {
    activeAccount.current = accountKey;

    setBranches([]);

    setCategories([]);

    setProducts([]);

    if (isAdmin) {
      loadReferences();
    }

    return () => {
      referenceRequest.current++;

      activeAccount.current = "";
    };

  }, [
    accountKey,
    isAdmin,
    loadReferences,
  ]);

  // ========================================
  // RESET DATA ON TAB OR ACCOUNT CHANGE
  // ========================================

  useEffect(() => {
    activeScope.current = scopeKey;

    R([]);

    setLoadedScope("");

    E("");

    setTableError("");

    setSuccess("");

    D(null);

    I(null);

    setSearch("");

    setBranchFilter("");

    setStockFilter("");

    if (canLoad) {
      load();
    } else {
      setLoading(false);

      if (
        accountKey &&
        (
          (isManager &&
            !["overview", ...MANAGER_TABS].includes(tab)) ||
          (isAdmin &&
            !["overview", "users", ...ADMIN_TABS].includes(tab))
        )
      ) {
        T("overview");
      }
    }

    return () => {
      tableRequest.current++;

      activeScope.current = "";
    };

  }, [
    scopeKey,
    canLoad,
    load,
    accountKey,
    isAdmin,
    isManager,
    tab,
  ]);

  // ========================================
  // OPEN CREATE FORM
  // ========================================

  function createRecord() {
    if (
      saving ||
      mutationInProgress.current ||
      !canEdit ||
      !templates[tab]
    ) {
      return;
    }

    I(null);

    E("");

    setSuccess("");

    D(structuredClone(templates[tab]));
  }

  // ========================================
  // OPEN EDIT FORM
  // ========================================

  function editRow(row) {
    if (
      saving ||
      mutationInProgress.current ||
      !canEdit ||
      !templates[tab] ||
      !row?._id
    ) {
      return;
    }

    I(row._id);

    E("");

    setSuccess("");

    const {
      _id,
      __v,
      createdAt,
      updatedAt,
      ...rest
    } = row;

    const data = {
      ...structuredClone(templates[tab]),
      ...structuredClone(rest),
    };

    if (tab === "inventory") {
      data.product = getId(data.product);

      data.branch = getId(data.branch);
    }

    if (tab === "products") {
      data.category = getId(data.category);
    }

    D(data);
  }

  // ========================================
  // CANCEL EDIT FORM
  // ========================================

  function cancelForm() {
    if (
      saving ||
      mutationInProgress.current
    ) {
      return;
    }

    D(null);

    I(null);

    E("");
  }

  // ========================================
  // SAVE RECORD
  // ========================================

  async function saveData(event) {
    event.preventDefault();

    if (
      saving ||
      mutationInProgress.current ||
      !draft ||
      !canEdit
    ) {
      return;
    }

    mutationInProgress.current = true;

    setSaving(true);

    E("");

    setSuccess("");

    try {
      // VALIDATE FORM

      const payload = validateDraft(
        draft,
        {
          tab,
          rows,
          products,
          id,
        }
      );

      // CREATE OR UPDATE

      await api[id ? "put" : "post"](
        "/admin/" +
          tab +
          (id ? "/" + id : ""),

        payload
      );

      if (
        activeScope.current !== scopeKey
      ) {
        return;
      }

      const message = id
        ? "Record updated successfully."
        : "Record created successfully.";

      setSuccess(message);

      // SUCCESS TOAST

      notify(message, "success");

      D(null);

      I(null);

      // REFRESH DATA

      await load();

      if (REFERENCE_TABS.includes(tab)) {
        await loadReferences();
      }

    } catch (err) {
      if (
        activeScope.current === scopeKey
      ) {
        const message = getErrorMessage(
          err,
          "Unable to save record."
        );

        E(message);

        notify(
          "Unable to save record.",
          "error"
        );
      }

    } finally {
      mutationInProgress.current = false;

      setSaving(false);
    }
  }

  // ========================================
  // DELETE RECORD
  // ========================================

  async function deleteRecord(row) {
    if (
      saving ||
      mutationInProgress.current ||
      !canEdit ||
      !row?._id
    ) {
      return;
    }

    const recordName =
      row.name ||
      row.title ||
      row.sku ||
      "this record";

    const confirmed = window.confirm(
      `Are you sure you want to delete "${recordName}"?\n\n` +
      "This action cannot be undone."
    );

    if (!confirmed) {
      return;
    }

    mutationInProgress.current = true;

    setSaving(true);

    E("");

    setSuccess("");

    try {
      await api.delete(
        "/admin/" + tab + "/" + row._id
      );

      if (
        activeScope.current !== scopeKey
      ) {
        return;
      }

      const message =
        "Record deleted successfully.";

      setSuccess(message);

      notify(message, "success");

      D(null);

      I(null);

      await load();

      if (REFERENCE_TABS.includes(tab)) {
        await loadReferences();
      }

    } catch (err) {
      if (
        activeScope.current === scopeKey
      ) {
        E(
          getErrorMessage(
            err,
            "Unable to delete record."
          )
        );

        notify(
          "Unable to delete record.",
          "error"
        );
      }

    } finally {
      mutationInProgress.current = false;

      setSaving(false);
    }
  }

  // ========================================
  // ADVANCE ORDER STATUS
  // ========================================

  async function advanceOrder(row) {
    if (
      saving ||
      mutationInProgress.current ||
      tab !== "orders" ||
      !canLoad ||
      !row?._id ||
      !nextStatus[row.status]
    ) {
      return;
    }

    mutationInProgress.current = true;

    setSaving(true);

    E("");

    setSuccess("");

    try {
      await api.patch(
        "/admin/orders/" + row._id,

        {
          status: nextStatus[row.status],
        }
      );

      if (
        activeScope.current !== scopeKey
      ) {
        return;
      }

      const message =
        "Order status updated successfully.";

      setSuccess(message);

      notify(message, "success");

      await load();

    } catch (err) {
      if (
        activeScope.current === scopeKey
      ) {
        E(
          getErrorMessage(
            err,
            "Unable to update order status."
          )
        );

        notify(
          "Unable to update order status.",
          "error"
        );
      }

    } finally {
      mutationInProgress.current = false;

      setSaving(false);
    }
  }

  // ========================================
  // TABLE COLUMNS
  // ========================================

  const fields = columns[tab] || [];

  const visibleRows =
    loadedScope === scopeKey
      ? rows
      : [];

  // ========================================
  // SEARCH AND FILTERS
  // ========================================

  const filteredRows = visibleRows.filter(
    (row) => {
      const text = [
        JSON.stringify(row),

        referenceName(
          row.branch,
          branches
        ),

        referenceName(
          row.product,
          products
        ),

        referenceName(
          row.category,
          categories
        ),
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        text.includes(
          search.toLowerCase().trim()
        );

      const matchesBranch =
        !branchFilter ||
        getId(row.branch) === branchFilter;

      const matchesStock =
        !stockFilter ||

        (
          stockFilter === "available" &&
          row.stock > 10
        ) ||

        (
          stockFilter === "low" &&
          row.stock > 0 &&
          row.stock <= 10
        ) ||

        (
          stockFilter === "out" &&
          row.stock === 0
        );

      return (
        matchesSearch &&
        matchesBranch &&
        matchesStock
      );
    }
  );

  // ========================================
  // LOGOUT
  // ========================================

  async function logout() {
    if (
      saving ||
      mutationInProgress.current
    ) {
      return;
    }

    mutationInProgress.current = true;

    setSaving(true);

    try {
      await api.post("/auth/logout");

      tableRequest.current++;

      referenceRequest.current++;

      activeScope.current = "";

      activeAccount.current = "";

      R([]);

      D(null);

      I(null);

      E("");

      setTableError("");

      setSuccess("");

      setLoadedScope("");

      setBranches([]);

      setCategories([]);

      setProducts([]);

      T("overview");

      setAuth(null);

      notify(
        "Logged out successfully.",
        "success"
      );

    } catch (err) {
      E(
        getErrorMessage(
          err,
          "Unable to logout."
        )
      );

      notify(
        "Unable to logout.",
        "error"
      );

    } finally {
      mutationInProgress.current = false;

      setSaving(false);
    }
  }

  // ========================================
  // RETURN ADMIN CONTROLS
  // ========================================

  return {
    user,

    tab,

    T,

    rows: visibleRows,

    error,

    tableError,

    retryTable: load,

    success,

    draft,

    D,

    id,

    search,

    setSearch,

    loading:
      loading ||
      (
        canLoad &&
        loadedScope !== scopeKey &&
        !tableError
      ),

    saving,

    branches,

    categories,

    products,

    branchFilter,

    setBranchFilter,

    stockFilter,

    setStockFilter,

    fields,

    filteredRows,

    createRecord,

    editRow,

    cancelForm,

    saveData,

    deleteRecord,

    advanceOrder,

    logout,
  };
}