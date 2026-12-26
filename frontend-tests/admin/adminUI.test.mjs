import test from "node:test";

import assert from "node:assert/strict";

import {
  withUI,
  visible,
  hidden,
  noOverflow,
} from "../fixtures/uiMock.mjs";

// ========================================
// ADMIN TEST RUNNER
// ========================================

function run(
  name,
  role,
  callback,
  options = {}
) {
  return test(
    name,

    { timeout: 45000 },

    () =>
      withUI(
        "admin",

        role,

        callback,

        options
      )
  );
}

// ========================================
// ADMIN NAVIGATION
// ========================================

async function openTab(page, name) {
  await visible(
    page.getByRole("heading", {
      name: "Management Dashboard",

      exact: true,
    })
  );

  await page.getByRole("navigation", {
    name: "Admin navigation",
  }).getByRole("button", {
    name,

    exact: true,
  }).click();
}

// ========================================
// TEST 1 — STAFF AUTHENTICATION
// ========================================

run(
  "Admin: guest cannot access management dashboard",

  null,

  async ({ page, goto }) => {
    await goto("/");

    await visible(
      page.getByRole("heading", {
        name: /Bartwal administration/i,
      })
    );

    await hidden(
      page.getByRole("heading", {
        name: "Management Dashboard",

        exact: true,
      })
    );
  }
);

// ========================================
// TEST 2 — PREMIUM DASHBOARD
// ========================================

run(
  "Admin: dashboard statistics and charts are displayed",

  "admin",

  async ({ page, goto }) => {
    await goto("/");

    await visible(
      page.getByRole("heading", {
        name: "Management Dashboard",

        exact: true,
      })
    );

    await visible(
      page.getByRole("heading", {
        name: "Sales Overview",

        exact: true,
      })
    );

    await visible(
      page.getByRole("heading", {
        name: "Branch Performance",

        exact: true,
      })
    );

    assert.equal(
      await page.locator(
        ".dashboard-stats .stats-card"
      ).count(),

      8
    );
  }
);

// ========================================
// TEST 3 — ROLE PERMISSIONS
// ========================================

run(
  "Manager: navigation is restricted to permitted tabs",

  "branch_manager",

  async ({ page, goto }) => {
    await goto("/");

    const navigation =
      page.getByRole("navigation", {
        name: "Admin navigation",
      });

    await visible(navigation);

    const labels =
      await navigation.getByRole("button")
        .allTextContents();

    assert.deepEqual(
      labels.map(
        (label) => label.trim()
      ),

      [
        "Overview",
        "Orders",
        "Inventory",
      ]
    );

    await openTab(
      page,

      "Inventory"
    );

    await visible(
      page.getByRole("cell", {
        name: "besan-250",

        exact: true,
      })
    );

    await hidden(
      page.getByRole("button", {
        name: /Create New/i,
      })
    );

    await hidden(
      page.getByRole("button", {
        name: "Delete",

        exact: true,
      })
    );

    await hidden(
      page.getByRole("button", {
        name: "Export CSV",

        exact: true,
      })
    );
  }
);

// ========================================
// TEST 4 — TABLE LOADING
// ========================================

run(
  "Admin: inventory table displays loading skeleton",

  "admin",

  async ({ page, fake, goto }) => {
    fake.delayNext(
      "/admin/inventory",

      2000
    );

    await goto("/");

    await openTab(
      page,

      "Inventory"
    );

    await visible(
      page.locator(
        ".bws-table-skeleton"
      )
    );

    await visible(
      page.getByRole("cell", {
        name: "besan-250",

        exact: true,
      })
    );

    await hidden(
      page.locator(
        ".bws-table-skeleton"
      )
    );
  }
);

// ========================================
// TEST 5 — ADMIN API RETRY
// ========================================

run(
  "Admin: table error and retry work",

  "admin",

  async ({ page, fake, goto }) => {
    fake.failNext(
      "/admin/inventory",

      500
    );

    await goto("/");

    await openTab(
      page,

      "Inventory"
    );

    await visible(
      page.getByRole("heading", {
        name: "Unable to load records",

        exact: true,
      })
    );

    await visible(
      page.locator(
        ".bws-toast-error"
      )
    );

    await page.getByRole("button", {
      name: "Try Again",

      exact: true,
    }).click();

    await visible(
      page.getByRole("cell", {
        name: "besan-250",

        exact: true,
      })
    );
  }
);

// ========================================
// TEST 6 — CATEGORY SEARCH
// ========================================

run(
  "Admin: category management search filters records",

  "admin",

  async ({ page, goto }) => {
    await goto("/");

    await openTab(
      page,

      "Categories"
    );

    await visible(
      page.getByRole("cell", {
        name: "Laddu",

        exact: true,
      })
    );

    await page.getByPlaceholder(
      /Search categories/i
    ).fill("Barfi");

    await visible(
      page.getByRole("cell", {
        name: "Barfi",

        exact: true,
      })
    );

    await hidden(
      page.getByRole("cell", {
        name: "Laddu",

        exact: true,
      })
    );
  }
);

// ========================================
// TEST 7 — MOCK CREATE AND DELETE
// ========================================

run(
  "Admin: category create and delete display success notifications",

  "admin",

  async ({ page, fake, goto }) => {
    await goto("/");

    await openTab(
      page,

      "Categories"
    );

    await visible(
      page.getByRole("cell", {
        name: "Laddu",

        exact: true,
      })
    );

    await page.getByRole("button", {
      name: /Create New/i,
    }).click();

    const dialog =
      page.getByRole("dialog");

    await visible(dialog);

    await dialog.getByLabel(
      /Category Name/i
    ).fill("UI Test Sweets");

    await dialog.getByRole("button", {
      name: /Create Category/i,
    }).click();

    await hidden(dialog);

    await visible(
      page.locator(
        ".bws-toast-success"
      ).getByText(
        "Record created successfully."
      )
    );

    const row = page.getByRole("row").filter({
      hasText: "UI Test Sweets",
    });

    await visible(row);

    assert.ok(
      fake.db.categories.some(
        (category) =>
          category.name === "UI Test Sweets"
      )
    );

    // Accept the mock delete confirmation.

    page.once(
      "dialog",

      (confirmation) =>
        confirmation.accept()
    );

    await row.getByRole("button", {
      name: "Delete",

      exact: true,
    }).click();

    await hidden(row);

    await visible(
      page.locator(
        ".bws-toast-success"
      ).getByText(
        "Record deleted successfully."
      )
    );

    assert.equal(
      fake.db.categories.some(
        (category) =>
          category.name === "UI Test Sweets"
      ),

      false
    );
  }
);

// ========================================
// TEST 8 — CSV EXPORT
// ========================================

run(
  "Admin: CSV export starts and displays notification",

  "admin",

  async ({ page, goto }) => {
    await goto("/");

    await openTab(
      page,

      "Categories"
    );

    await visible(
      page.getByRole("cell", {
        name: "Laddu",

        exact: true,
      })
    );

    const downloadPromise =
      page.waitForEvent("download");

    await page.getByRole("button", {
      name: "Export CSV",

      exact: true,
    }).click();

    const download =
      await downloadPromise;

    assert.match(
      download.suggestedFilename(),

      /^bartwal-categories-.*\.csv$/
    );

    await visible(
      page.locator(
        ".bws-toast-info"
      ).getByText(
        "CSV download started."
      )
    );
  }
);

// ========================================
// TEST 9 — MOBILE ADMIN LAYOUT
// ========================================

run(
  "Admin: dashboard and inventory fit a mobile screen",

  "branch_manager",

  async ({ page, goto }) => {
    await goto("/");

    await visible(
      page.getByRole("heading", {
        name: "Sales Overview",

        exact: true,
      })
    );

    await noOverflow(page);

    await openTab(
      page,

      "Inventory"
    );

    await visible(
      page.getByRole("cell", {
        name: "besan-250",

        exact: true,
      })
    );

    await noOverflow(page);
  },

  {
    viewport: {
      width: 390,

      height: 844,
    },
  }
);