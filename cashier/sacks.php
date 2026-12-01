<?php require __DIR__ . '/../shared/guard.php'; ?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#00291c">
  <meta name="description" content="Guinhawa Poultry Supply whole-sack cashier sales.">
  <title>Sacks &amp; Whole Bags &middot; Guinhawa Admin</title>

  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/theme-init.js?v=cleanup-20261122-2')) ?>"></script>
  <link rel="icon" type="image/png" href="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('assets/images/guinhawa-logo.png')) ?>">
  <link rel="stylesheet" href="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/bootstrap5/css/bootstrap.min.css')) ?>">
  <link rel="stylesheet" href="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/bootstrap-icons/bootstrap-icons.min.css')) ?>">
  <link rel="stylesheet" href="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/css/style.css')) ?>">
</head>
<body data-area="cashier" data-page="sacks">
  <a class="skip-link" href="#mainContent">Skip to content</a>

  <div id="sidebarRoot"></div>
  <div id="offcanvasRoot"></div>

  <div class="app-main">
    <div id="topbarRoot"></div>

    <main class="page-content" id="mainContent">
      <div class="page-head">
        <div>
          <div class="page-eyebrow"><i class="bi bi-bag" aria-hidden="true"></i> Cashier</div>
          <h1 class="page-title">Sacks &amp; Whole Bags</h1>
          <p class="page-sub">
            Sell whole sacks of feeds, cat food and dog food at the sack price.
            Selling by kilogram or peso amount? Use the POS page.
          </p>
        </div>
        <div class="page-actions">
          <span class="badge-soft" id="sackDate">&mdash;</span>
          <a class="btn btn-outline-app" href="index.php">
            <i class="bi bi-basket" aria-hidden="true"></i> Sell by kg
          </a>
          <a class="btn btn-outline-app" href="attendance.php">
            <i class="bi bi-calendar2-check" aria-hidden="true"></i> My attendance
          </a>
          <a class="btn btn-outline-app" href="transactions.php">
            <i class="bi bi-receipt-cutoff" aria-hidden="true"></i> All transactions
          </a>
        </div>
      </div>

      <div class="pos-layout mb-3">
        <section class="panel" aria-label="Whole-sack catalog">
          <div class="pos-toolbar">
            <div class="search-field">
              <i class="bi bi-search" aria-hidden="true"></i>
              <input class="form-control" type="search" id="sackSearch" placeholder="Search sacks by product, SKU, or category" aria-label="Search sack products">
            </div>
            <span class="pill-count" id="sackCount">0 products</span>
          </div>
          <div class="pos-categories" id="sackCategories" role="group" aria-label="Sack product categories"></div>
          <div class="pos-grid" id="sackGrid"></div>
        </section>

        <aside class="panel pos-cart" aria-label="Current sack sale">
          <div class="pos-cart__head">
            <h2 class="pos-cart__title"><i class="bi bi-bag-check" aria-hidden="true"></i> Current sale</h2>
            <div class="d-flex align-items-center gap-2">
              <span class="pos-cart__count" id="sackCartCount">0 sacks</span>
              <button class="btn btn-icon" type="button" id="sackClearCart" aria-label="Clear cart" title="Clear cart">
                <i class="bi bi-trash3" aria-hidden="true"></i>
              </button>
            </div>
          </div>

          <div class="pos-cart__customer">
            <div class="pos-customer-grid">
              <div style="grid-column:1/-1">
                <label class="form-label" for="sackCustomer">Customer</label>
                <div class="pos-input-icon">
                  <i class="bi bi-person" aria-hidden="true"></i>
                  <input class="form-control form-control-sm" id="sackCustomer" type="text" list="sackCustomerOptions" value="Walk-in Customer" placeholder="Walk-in Customer">
                </div>
                <datalist id="sackCustomerOptions"></datalist>
              </div>
            </div>
          </div>

          <div class="pos-cart__items" id="sackCartItems"></div>

          <div class="pos-summary">
            <div class="pos-summary__row">
              <span>Subtotal</span>
              <strong class="text-tabular" id="sackSubtotal">&#8369;0.00</strong>
            </div>
            <div class="pos-summary__row">
              <label for="sackDiscount">Discount</label>
              <span class="pos-discount-input">
                <span aria-hidden="true">&#8369;</span>
                <input class="pos-summary__discount" id="sackDiscount" type="number" min="0" step="0.01" value="0" aria-label="Discount amount">
              </span>
            </div>
            <div class="pos-summary__row pos-summary__total">
              <span>Total</span>
              <strong class="text-tabular" id="sackTotal">&#8369;0.00</strong>
            </div>
          </div>

          <div class="pos-payment">
            <div>
              <label class="form-label d-flex align-items-center justify-content-between">
                <span>Payment method</span>
                <span class="pos-payment__hint">Cash or GCash only</span>
              </label>
              <div class="pay-methods" id="sackPaymentGroup" role="radiogroup" aria-label="Payment method">
                <button class="pay-method is-active" type="button" role="radio" aria-checked="true" data-value="Cash">
                  <span class="pay-method__icon"><i class="bi bi-cash-stack" aria-hidden="true"></i></span>
                  <span class="pay-method__body">
                    <span class="pay-method__name">Cash</span>
                    <span class="pay-method__meta">Counter payment</span>
                  </span>
                  <i class="bi bi-check-circle-fill pay-method__check" aria-hidden="true"></i>
                </button>
                <button class="pay-method" type="button" role="radio" aria-checked="false" data-value="GCash">
                  <span class="pay-method__icon"><i class="bi bi-phone" aria-hidden="true"></i></span>
                  <span class="pay-method__body">
                    <span class="pay-method__name">GCash</span>
                    <span class="pay-method__meta">Send via app</span>
                  </span>
                  <i class="bi bi-check-circle-fill pay-method__check" aria-hidden="true"></i>
                </button>
              </div>
              <input id="sackPayment" type="hidden" value="Cash">
            </div>

            <div class="pos-cash-panel" id="sackCashRow">
              <div class="pos-cash-panel__field">
                <label class="form-label" for="sackCash">Cash received</label>
                <div class="pos-money-input">
                  <span aria-hidden="true">&#8369;</span>
                  <input class="form-control form-control-sm" id="sackCash" type="number" min="0" step="0.01" placeholder="0.00">
                </div>
              </div>
              <div class="pos-change" id="sackChange">
                <span>Change</span>
                <strong class="text-tabular" id="sackChangeValue">&#8369;0.00</strong>
              </div>
            </div>

            <div class="pos-gcash-note d-none" id="sackGcashNote">
              <i class="bi bi-shield-check" aria-hidden="true"></i>
              <span>Confirm the GCash payment in your app before completing the sale.</span>
            </div>

            <button class="btn btn-brand pos-checkout" type="button" id="sackCheckout">
              <span><i class="bi bi-check2-circle" aria-hidden="true"></i> Complete sale</span>
              <span class="pos-checkout__total text-tabular" id="sackCheckoutTotal">&#8369;0.00</span>
            </button>
          </div>
        </aside>
      </div>

      <section class="panel">
        <div class="panel__header">
          <div>
            <h2 class="panel__title"><i class="bi bi-clock-history" aria-hidden="true"></i> Recent sack sales</h2>
            <p class="panel__sub">Latest whole-sack transactions from this counter</p>
          </div>
          <a class="panel-link" href="transactions.php">Full journal <i class="bi bi-arrow-right"></i></a>
        </div>
        <div class="panel__body panel__body--flush">
          <div class="table-responsive">
            <table class="table table-app align-middle">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Date &amp; time</th>
                  <th>Customer</th>
                  <th>Cashier</th>
                  <th>Payment</th>
                  <th class="text-end">Total</th>
                  <th class="text-end">Receipt</th>
                </tr>
              </thead>
              <tbody id="sackSalesBody"></tbody>
            </table>
          </div>
        </div>
      </section>
    </main>

    <div id="footerRoot"></div>
  </div>

  <!-- Receipt modal -->
  <div class="modal fade" id="sackReceiptModal" tabindex="-1" aria-labelledby="sackReceiptTitle" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <div class="d-flex align-items-center gap-3">
            <div class="modal-icon"><i class="bi bi-receipt" aria-hidden="true"></i></div>
            <div>
              <h2 class="modal-title" id="sackReceiptTitle">Sale receipt</h2>
              <div class="text-app-muted" style="font-size:.8rem" id="sackReceiptSub">&mdash;</div>
            </div>
          </div>
          <button type="button" class="btn-close btn-close-app" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body" id="sackReceiptBody"></div>
        <div class="modal-footer justify-content-between">
          <button type="button" class="btn btn-outline-app" data-bs-dismiss="modal">New sale</button>
          <button type="button" class="btn btn-brand" id="sackPrintReceipt">
            <i class="bi bi-printer" aria-hidden="true"></i> Print receipt
          </button>
        </div>
      </div>
    </div>
  </div>

  <div class="toast-container" id="toastContainer"></div>

  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/bootstrap5/js/bootstrap.bundle.min.js')) ?>" defer></script>
  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/store.js?v=sales-split-20261201-1')) ?>" defer></script>
  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/app.js?v=sales-split-20261201-1')) ?>" defer></script>
  <script src="<?= \Guinhawa\Web::e(\Guinhawa\Web::url('shared/js/sacks.js?v=sales-split-20261201-1')) ?>" defer></script>
</body>
</html>
