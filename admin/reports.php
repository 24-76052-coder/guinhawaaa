<?php require __DIR__ . '/../shared/guard.php'; ?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#00291c">
  <meta name="description" content="Guinhawa Poultry Supply unified reports and business analytics.">
  <title>Reports / Analytics &middot; Guinhawa Admin</title>

  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/theme-init.js?v=cleanup-20261122-2')) ?>"></script>
  <link rel="icon" type="image/png" href="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('assets/images/guinhawa-logo.png')) ?>">
  <link rel="stylesheet" href="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/bootstrap5/css/bootstrap.min.css')) ?>">
  <link rel="stylesheet" href="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/bootstrap-icons/bootstrap-icons.min.css')) ?>">
  <link rel="stylesheet" href="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/css/style.css')) ?>">
</head>
<body data-page="reports">
  <a class="skip-link" href="#mainContent">Skip to content</a>

  <div id="sidebarRoot"></div>
  <div id="offcanvasRoot"></div>

  <div class="app-main">
    <div id="topbarRoot"></div>

    <main class="page-content" id="mainContent">
      <div class="page-head">
        <div>
          <div class="page-eyebrow"><i class="bi bi-bar-chart-line" aria-hidden="true"></i> Administration</div>
          <h1 class="page-title">Reports / Analytics</h1>
          <p class="page-sub">
            Operational reports and business insights from live MySQL records. Cancelled, voided
            and refunded sales are excluded from sales figures.
          </p>
        </div>
        <div class="page-actions">
          <button class="btn btn-outline-app" type="button" id="reportPrint">
            <i class="bi bi-printer" aria-hidden="true"></i> Print
          </button>
          <button class="btn btn-brand" type="button" id="reportExportAll">
            <i class="bi bi-download" aria-hidden="true"></i> Export CSV (Excel)
          </button>
        </div>
      </div>

      <section class="panel mb-3">
        <div class="panel__body panel__body--filters">
          <div class="filter-bar">
            <div class="report-range" role="group" aria-label="Quick date range">
              <button class="btn" type="button" data-days="1">Today</button>
              <button class="btn" type="button" data-days="7">7 days</button>
              <button class="btn active" type="button" data-days="30">30 days</button>
              <button class="btn" type="button" data-days="90">90 days</button>
              <button class="btn" type="button" data-days="365">12 months</button>
            </div>
            <div class="d-flex align-items-center gap-2">
              <input class="form-control form-control-sm" type="date" id="reportStart" aria-label="Report start date" style="width:150px">
              <span class="text-app-muted" style="font-size:.8rem">to</span>
              <input class="form-control form-control-sm" type="date" id="reportEnd" aria-label="Report end date" style="width:150px">
              <button class="btn btn-outline-app btn-sm" type="button" id="reportApply">Apply</button>
            </div>
            <span class="pill-count ms-auto" id="reportRangeLabel">&mdash;</span>
          </div>
        </div>
      </section>

      <div class="reports-tabs" role="tablist" aria-label="Reports and analytics sections">
        <button class="reports-tab is-active" type="button" role="tab" aria-selected="true" data-report-tab="reports">
          <i class="bi bi-file-earmark-bar-graph" aria-hidden="true"></i> Reports
        </button>
        <button class="reports-tab" type="button" role="tab" aria-selected="false" data-report-tab="analytics">
          <i class="bi bi-graph-up-arrow" aria-hidden="true"></i> Analytics &amp; Insights
        </button>
      </div>

      <!-- ============================== REPORTS ============================== -->
      <div class="reports-pane" id="reportsPane" role="tabpanel">
        <div class="row g-3 mb-3" id="reportTiles"></div>

        <section class="panel mb-3">
          <div class="panel__header">
            <div>
              <h2 class="panel__title"><i class="bi bi-graph-up" aria-hidden="true"></i> Sales Report</h2>
              <p class="panel__sub" id="reportSalesSub">Daily completed sales for the selected range</p>
            </div>
            <div class="d-flex gap-2">
              <span class="badge-soft" id="reportSalesTotal">&mdash;</span>
              <button class="btn btn-outline-app btn-sm" type="button" data-export="sales"><i class="bi bi-download" aria-hidden="true"></i> CSV</button>
            </div>
          </div>
          <div class="panel__body">
            <div class="chart-wrap mb-3" id="reportSalesChart"></div>
            <div class="table-responsive table-scroll">
              <table class="table table-app">
                <thead><tr><th>Date</th><th class="text-end">Transactions</th><th class="text-end">Items sold</th><th class="text-end">Gross sales</th></tr></thead>
                <tbody id="reportDailyBody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <div class="row g-3 mb-3">
          <div class="col-12 col-xl-6">
            <section class="panel">
              <div class="panel__header">
                <div>
                  <h2 class="panel__title"><i class="bi bi-pie-chart" aria-hidden="true"></i> Sales by Category</h2>
                  <p class="panel__sub">Revenue from completed sales</p>
                </div>
                <button class="btn btn-outline-app btn-sm" type="button" data-export="categories"><i class="bi bi-download" aria-hidden="true"></i> CSV</button>
              </div>
              <div class="panel__body">
                <div class="chart-wrap" id="reportCategoryChart"></div>
                <div id="reportCategoryLegend" class="mt-2"></div>
              </div>
            </section>
          </div>
          <div class="col-12 col-xl-6">
            <section class="panel">
              <div class="panel__header">
                <div>
                  <h2 class="panel__title"><i class="bi bi-cash-coin" aria-hidden="true"></i> Payment breakdown</h2>
                  <p class="panel__sub">Revenue by payment method</p>
                </div>
              </div>
              <div class="panel__body">
                <div class="chart-wrap" id="reportPaymentChart"></div>
                <div id="reportPaymentLegend" class="mt-2"></div>
              </div>
            </section>
          </div>
        </div>

        <section class="panel mb-3">
          <div class="panel__header">
            <div>
              <h2 class="panel__title"><i class="bi bi-box-seam" aria-hidden="true"></i> Inventory Report</h2>
              <p class="panel__sub">Current catalog stock, valuation and expiry status</p>
            </div>
            <button class="btn btn-outline-app btn-sm" type="button" data-export="inventory"><i class="bi bi-download" aria-hidden="true"></i> CSV</button>
          </div>
          <div class="panel__body panel__body--flush">
            <div class="table-responsive table-scroll">
              <table class="table table-app">
                <thead>
                  <tr>
                    <th>Product</th><th>Category</th><th class="text-end">On hand</th>
                    <th class="text-end">Minimum</th><th>Status</th><th>Expiry</th><th class="text-end">At cost</th>
                  </tr>
                </thead>
                <tbody id="reportInventoryBody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <section class="panel mb-3">
          <div class="panel__header">
            <div>
              <h2 class="panel__title"><i class="bi bi-arrow-left-right" aria-hidden="true"></i> Stock Movement</h2>
              <p class="panel__sub">Receipts, issues, adjustments and sales in the selected range</p>
            </div>
            <button class="btn btn-outline-app btn-sm" type="button" data-export="movements"><i class="bi bi-download" aria-hidden="true"></i> CSV</button>
          </div>
          <div class="panel__body panel__body--flush">
            <div class="table-responsive table-scroll">
              <table class="table table-app">
                <thead>
                  <tr><th>Date</th><th>Product</th><th>Type</th><th class="text-end">Quantity</th><th class="text-end">Before</th><th class="text-end">After</th><th>Reference</th><th>User</th></tr>
                </thead>
                <tbody id="reportMovementBody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel__header">
            <div>
              <h2 class="panel__title"><i class="bi bi-x-circle" aria-hidden="true"></i> Cancelled Transactions</h2>
              <p class="panel__sub">Voided and cancelled sales are never included in revenue</p>
            </div>
            <button class="btn btn-outline-app btn-sm" type="button" data-export="cancelled"><i class="bi bi-download" aria-hidden="true"></i> CSV</button>
          </div>
          <div class="panel__body panel__body--flush">
            <div class="table-responsive table-scroll">
              <table class="table table-app">
                <thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Cashier</th><th>Status</th><th class="text-end">Total</th></tr></thead>
                <tbody id="reportCancelledBody"></tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      <!-- ============================= ANALYTICS ============================= -->
      <div class="reports-pane d-none" id="analyticsPane" role="tabpanel">
        <div class="row g-3 mb-3" id="analyticsTiles"></div>

        <div class="row g-3 mb-3">
          <div class="col-12 col-xl-8">
            <section class="panel">
              <div class="panel__header">
                <div>
                  <h2 class="panel__title"><i class="bi bi-graph-up-arrow" aria-hidden="true"></i> Sales Growth &amp; Trends</h2>
                  <p class="panel__sub" id="analyticsTrendSub">Current range compared with the preceding period</p>
                </div>
                <span class="badge-soft" id="analyticsGrowth">&mdash;</span>
              </div>
              <div class="panel__body"><div class="chart-wrap" id="analyticsTrend"></div></div>
            </section>
          </div>
          <div class="col-12 col-xl-4">
            <section class="panel">
              <div class="panel__header">
                <div>
                  <h2 class="panel__title"><i class="bi bi-lightbulb" aria-hidden="true"></i> Key Business Insights</h2>
                  <p class="panel__sub">Generated from live records</p>
                </div>
              </div>
              <div class="panel__body" id="analyticsInsights"></div>
            </section>
          </div>
        </div>

        <section class="panel mb-3">
          <div class="panel__header">
            <div>
              <h2 class="panel__title"><i class="bi bi-trophy" aria-hidden="true"></i> Best-Selling Products</h2>
              <p class="panel__sub">Ranked by actual quantity sold in completed transactions</p>
            </div>
            <div class="d-flex gap-2 align-items-center">
              <select class="form-select form-select-sm" id="analyticsTopLimit" aria-label="Number of products" style="width:auto">
                <option value="5">Top 5</option>
                <option value="10" selected>Top 10</option>
              </select>
              <button class="btn btn-outline-app btn-sm" type="button" data-export="best"><i class="bi bi-download" aria-hidden="true"></i> CSV</button>
            </div>
          </div>
          <div class="panel__body">
            <div class="chart-wrap mb-3" id="analyticsBestChart"></div>
            <div class="table-responsive table-scroll">
              <table class="table table-app">
                <thead><tr><th>Rank</th><th>Product</th><th>Category</th><th class="text-end">Units sold</th><th class="text-end">Revenue</th><th class="text-end">Transactions</th></tr></thead>
                <tbody id="analyticsBestBody"></tbody>
              </table>
            </div>
          </div>
        </section>

        <section class="panel">
          <div class="panel__header">
            <div>
              <h2 class="panel__title"><i class="bi bi-hourglass-split" aria-hidden="true"></i> Slow-Moving Products</h2>
              <p class="panel__sub">Catalog items with the fewest completed sales in this range</p>
            </div>
            <button class="btn btn-outline-app btn-sm" type="button" data-export="slow"><i class="bi bi-download" aria-hidden="true"></i> CSV</button>
          </div>
          <div class="panel__body panel__body--flush">
            <div class="table-responsive table-scroll">
              <table class="table table-app">
                <thead><tr><th>Product</th><th>Category</th><th class="text-end">Units sold</th><th class="text-end">Revenue</th><th class="text-end">On hand</th><th>Stock status</th></tr></thead>
                <tbody id="analyticsSlowBody"></tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </main>

    <div id="footerRoot"></div>
  </div>

  <div class="toast-container" id="toastContainer"></div>

  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/bootstrap5/js/bootstrap.bundle.min.js')) ?>" defer></script>
  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/store.js?v=sales-split-20261201-1')) ?>" defer></script>
  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/charts.js?v=cleanup-20261122-2')) ?>" defer></script>
  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/app.js?v=sales-split-20261201-1')) ?>" defer></script>
  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/reports.js?v=sales-import-20261130-1')) ?>" defer></script>
</body>
</html>
