/* ==========================================================================
   GUINHAWA — Unified Reports / Analytics
   Both tabs are backed by the live MySQL state and /api/analytics.
   ========================================================================== */

(function (window, document) {
  "use strict";

  var Store = window.GuinhawaStore;
  var Charts = window.GuinhawaCharts;
  var UI = window.GuinhawaUI;
  if (!Store || !Charts || !UI) return;

  var $ = function (id) { return document.getElementById(id); };
  var state = {
    start: Store.addDaysISO(-29),
    end: Store.todayISO(),
    tab: "reports",
    topLimit: 10,
  };
  var cache = {
    analytics: null,
    previous: null,
    daily: [],
    best: [],
    categories: [],
    payments: [],
  };
  var cancelledStatuses = ["cancelled", "void", "refunded"];

  /* ------------------------------- Helpers -------------------------------- */

  function money(value) { return Store.money(Number(value) || 0); }
  function count(value) { return Store.number(Number(value) || 0); }
  function fixed(value) { return (Number(value) || 0).toFixed(2); }
  function dayList() {
    var out = [];
    var cursor = new Date(state.start + "T00:00:00");
    var end = new Date(state.end + "T00:00:00");
    while (cursor <= end && out.length < 5000) {
      out.push(
        cursor.getFullYear() + "-" +
        String(cursor.getMonth() + 1).padStart(2, "0") + "-" +
        String(cursor.getDate()).padStart(2, "0")
      );
      cursor.setDate(cursor.getDate() + 1);
    }
    return out;
  }
  function inRange(value) {
    var day = String(value || "").slice(0, 10);
    return !!day && day >= state.start && day <= state.end;
  }
  function shiftISO(iso, days) {
    var d = new Date(String(iso).slice(0, 10) + "T00:00:00");
    d.setDate(d.getDate() + Number(days || 0));
    return (
      d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0")
    );
  }
  function previousRange() {
    var days = dayList().length || 1;
    var end = shiftISO(state.start, -1);
    var start = shiftISO(end, -(days - 1));
    return { start: start, end: end };
  }
  function rangeLabel() {
    if (state.start === state.end && state.start === Store.todayISO()) return "Today";
    if (state.start === Store.addDaysISO(-6) && state.end === Store.todayISO()) return "Last 7 days";
    if (state.start === Store.addDaysISO(-29) && state.end === Store.todayISO()) return "Last 30 days";
    if (state.start === Store.addDaysISO(-89) && state.end === Store.todayISO()) return "Last 90 days";
    if (state.start === Store.addDaysISO(-364) && state.end === Store.todayISO()) return "Last 12 months";
    return Store.formatDate(state.start) + " \u2013 " + Store.formatDate(state.end);
  }
  function imageFor(row) {
    var image = row.image || (row.product && row.product.image) || "";
    if (!image) return "/guinhawa_system/shared/assets/products/generic.svg";
    if (/^https?:|^data:|^\//.test(image)) return image;
    return "/guinhawa_system/shared/assets/products/" + image;
  }
  function tile(label, value, sub, icon, accent) {
    return (
      '<div class="col-6 col-md-4 col-xl-2"><div class="report-tile">' +
      '<div class="report-tile__label">' + label + "</div>" +
      '<div class="report-tile__value' + (accent ? " text-app-brand" : "") + '">' + value + "</div>" +
      '<div class="report-tile__meta">' + sub + "</div></div></div>"
    );
  }

  /* ------------------------------- Loading -------------------------------- */

  function loadData() {
    cache.analytics = Store.getAnalytics(state.start, state.end);
    var prev = previousRange();
    cache.previous = Store.getAnalytics(prev.start, prev.end);
    var a = cache.analytics || {};
    cache.daily = (a.daily || []).map(function (row) {
      return {
        date: row.date,
        label: String(row.date).slice(5),
        fullLabel: row.date,
        value: Number(row.sales) || 0,
        count: Number(row.transactions) || 0,
      };
    });
    cache.best = a.best_sellers || [];
    cache.categories = a.categories || [];
    cache.payments = a.payments || [];
  }

  /* ---------------------------- Report rendering -------------------------- */

  function renderReportTiles() {
    var sales = cache.analytics ? cache.analytics.sales || cache.analytics.summary : null;
    var s = (sales && (sales.total_sales !== undefined ? sales : sales.summary)) || {};
    var summary = s.total_sales !== undefined ? s : ((cache.analytics && cache.analytics.summary) || {});
    var inventoryValue = Store.inventoryValue();
    var movements = (Store.data.history || []).filter(function (row) { return inRange(row.date); }).length;
    var cancelled = cancelledTransactions().length;
    $("reportTiles").innerHTML =
      tile("Gross sales", money(summary.total_sales), "Completed only", "bi-cash-stack", true) +
      tile("Transactions", count(summary.transactions), count(summary.items_sold) + " items", "bi-receipt") +
      tile("Daily average", money(cache.daily.length ? summary.total_sales / cache.daily.length : 0), "Per active day", "bi-calculator") +
      tile("Inventory value", money(inventoryValue), "Current at cost", "bi-box-seam") +
      tile("Stock movements", count(movements), "In selected range", "bi-arrow-left-right") +
      tile("Cancelled sales", count(cancelled), "Excluded from revenue", "bi-x-circle");
  }

  function renderSalesReport() {
    var total = cache.daily.reduce(function (sum, row) { return sum + row.value; }, 0);
    $("reportSalesTotal").textContent = money(total) + " total";
    $("reportSalesSub").textContent = "Daily completed sales \u00B7 " + rangeLabel();
    $("reportDailyBody").innerHTML = cache.daily.length
      ? cache.daily.slice().reverse().map(function (row) {
          return (
            "<tr><td>" + UI.escape(Store.formatDate(row.date)) + "</td>" +
            '<td class="text-end text-tabular">' + count(row.count) + "</td>" +
            '<td class="text-end text-tabular">' + count(row.items || 0) + "</td>" +
            '<td class="text-end text-tabular"><strong>' + money(row.value) + "</strong></td></tr>"
          );
        }).join("")
      : UI.emptyRow(4, "bi-cash-stack", "No sales in this range", "Try a wider date range.");

    Charts.lineChart($("reportSalesChart"), cache.daily, { currency: true, height: 230 });
  }

  function renderCategories() {
    var rows = cache.categories;
    Charts.barChart(
      $("reportCategoryChart"),
      rows.map(function (row) { return { label: row.category, value: row.sales }; }),
      { currency: true, height: 250 }
    );
    $("reportCategoryLegend").innerHTML = rows.length
      ? rows.map(function (row) {
          return (
            '<div class="d-flex justify-content-between"><span>' + UI.escape(row.category) + "</span>" +
            "<span><strong>" + money(row.sales) + "</strong> <span class=\"cell-sub\">" + count(row.quantity) + " units</span></span></div>"
          );
        }).join("")
      : '<div class="cell-sub">No category sales in this range.</div>';
  }

  function renderPayments() {
    var segments = cache.payments.map(function (row, index) {
      return {
        label: row.method,
        value: row.sales,
        color: Charts.palette[index % Charts.palette.length],
        display: money(row.sales),
      };
    });
    var total = segments.reduce(function (sum, row) { return sum + row.value; }, 0);
    Charts.donutChart($("reportPaymentChart"), segments, {
      centerLabel: "Collected",
      centerValue: money(total),
    });
    $("reportPaymentLegend").innerHTML = segments.length
      ? segments.map(function (row) {
          return (
            '<div class="d-flex justify-content-between"><span>' + UI.escape(row.label) + "</span>" +
            "<strong>" + money(row.value) + "</strong></div>"
          );
        }).join("")
      : '<div class="cell-sub">No payments recorded.</div>';
  }

  function renderInventory() {
    var products = (Store.data.products || []).filter(function (p) { return !p.archived; });
    $("reportInventoryBody").innerHTML = products.length
      ? products.map(function (p) {
          var stock = Store.stockState(p);
          var expiry = Store.expiryState(p);
          return (
            '<tr><td><div class="product-cell"><img class="product-thumb" src="' + UI.escape(Store.productImage(p)) +
              '" alt="" width="36" height="36"><div><span class="cell-strong">' + UI.escape(p.name) +
              '</span><span class="cell-sub">' + UI.escape(p.sku) + "</span></div></div></td>" +
            "<td>" + UI.escape(p.category) + "</td>" +
            '<td class="text-end text-tabular">' + count(p.qty) + " " + UI.escape(Store.unitLabel(p.unit, p.qty)) + "</td>" +
            '<td class="text-end text-tabular">' + count(p.minStock) + "</td>" +
            "<td>" + UI.statusBadge(stock.label, stock.badge) + "</td>" +
            "<td>" + (p.expiry ? UI.statusBadge(expiry.label, expiry.badge) : '<span class="cell-sub">No expiry</span>') + "</td>" +
            '<td class="text-end text-tabular">' + money(Number(p.qty) * Number(p.cost)) + "</td></tr>"
          );
        }).join("")
      : UI.emptyRow(7, "bi-box-seam", "No products", "Products appear here once added.");
  }

  function renderMovements() {
    var rows = (Store.data.history || []).filter(function (row) { return inRange(row.date); });
    $("reportMovementBody").innerHTML = rows.length
      ? rows.map(function (row) {
          return (
            "<tr><td class=\"text-nowrap\">" + UI.escape(Store.formatDateTime ? Store.formatDateTime(row.date) : row.date) + "</td>" +
            "<td>" + UI.escape(row.productName) + "</td>" +
            "<td>" + UI.escape(row.reason) + "</td>" +
            '<td class="text-end text-tabular">' + (row.type === "in" ? "+" : "\u2212") + count(row.qty) + " " + UI.escape(row.unit) + "</td>" +
            '<td class="text-end text-tabular">' + count(row.before) + "</td>" +
            '<td class="text-end text-tabular">' + count(row.after) + "</td>" +
            "<td>" + UI.escape(row.ref || "\u2014") + "</td>" +
            "<td>" + UI.escape(row.user || "\u2014") + "</td></tr>"
          );
        }).join("")
      : UI.emptyRow(8, "bi-arrow-left-right", "No movements in this range", "Try a wider date range.");
  }

  function cancelledTransactions() {
    return (Store.data.transactions || []).filter(function (txn) {
      var status = String(txn.status || "").toLowerCase();
      return cancelledStatuses.indexOf(status) !== -1 && inRange(txn.date);
    });
  }

  function renderCancelled() {
    var rows = cancelledTransactions();
    $("reportCancelledBody").innerHTML = rows.length
      ? rows.map(function (txn) {
          return (
            "<tr><td>" + UI.escape(txn.invoice) + "</td>" +
            "<td>" + UI.escape(Store.formatDate(txn.date)) + "</td>" +
            "<td>" + UI.escape(txn.customer) + "</td>" +
            "<td>" + UI.escape(txn.cashier || "\u2014") + "</td>" +
            "<td>" + UI.statusBadge(txn.status, "neutral") + "</td>" +
            '<td class="text-end text-tabular">' + money(txn.total) + "</td></tr>"
          );
        }).join("")
      : UI.emptyRow(6, "bi-check-circle", "No cancelled transactions", "No voided or cancelled sales in this range.");
  }

  /* --------------------------- Analytics rendering ------------------------ */

  function renderAnalyticsTiles() {
    var s = (cache.analytics && cache.analytics.summary) || {};
    var prev = (cache.previous && cache.previous.summary) || {};
    var growth = Number(prev.total_sales) > 0
      ? ((Number(s.total_sales) - Number(prev.total_sales)) / Number(prev.total_sales)) * 100
      : 0;
    var expiring = (Store.data.products || []).filter(function (p) {
      var e = Store.expiryState(p);
      return e.key === "near" || e.key === "expired";
    }).length;
    $("analyticsTiles").innerHTML =
      tile("Business sales", money(s.total_sales), "Completed only", "bi-cash-stack", true) +
      tile("Sales growth", (growth >= 0 ? "+" : "") + growth.toFixed(1) + "%", "vs previous period", growth >= 0 ? "bi-graph-up" : "bi-graph-down") +
      tile("Transactions", count(s.transactions), count(s.items_sold) + " items sold", "bi-receipt") +
      tile("Average sale", money(s.average_sale), "Per transaction", "bi-calculator") +
      tile("Active products", count((Store.data.products || []).length), "In catalog", "bi-box-seam") +
      tile("Expiry watch", count(expiring), "Expired or near expiry", "bi-calendar2-week");
  }

  function renderTrend() {
    var prev = (cache.previous && cache.previous.summary) || {};
    var now = (cache.analytics && cache.analytics.summary) || {};
    var change = Number(prev.total_sales) > 0
      ? ((Number(now.total_sales) - Number(prev.total_sales)) / Number(prev.total_sales)) * 100
      : 0;
    $("analyticsGrowth").textContent = (change >= 0 ? "+" : "") + change.toFixed(1) + "% vs previous";
    $("analyticsTrendSub").textContent = "Daily completed sales \u00B7 " + rangeLabel();
    Charts.lineChart($("analyticsTrend"), cache.daily, { currency: true, height: 260 });
  }

  function renderBest() {
    var list = cache.best.slice(0, Number(state.topLimit) || 10);
    $("analyticsBestBody").innerHTML = list.length
      ? list.map(function (item) {
          return (
            "<tr><td><span class=\"badge-soft\">#" + item.rank + "</span></td>" +
            '<td><div class="product-cell"><img class="product-thumb" src="' + UI.escape(imageFor(item)) +
              '" alt="" width="36" height="36"><div><span class="cell-strong">' + UI.escape(item.product_name) +
              "</span></div></div></td>" +
            "<td>" + UI.escape(item.category || "\u2014") + "</td>" +
            '<td class="text-end text-tabular">' + count(item.quantity) + "</td>" +
            '<td class="text-end text-tabular"><strong>' + money(item.revenue) + "</strong></td>" +
            '<td class="text-end text-tabular">' + count(item.orders_count) + "</td></tr>"
          );
        }).join("")
      : UI.emptyRow(6, "bi-trophy", "No sales yet", "Completed POS sales will appear here.");

    Charts.barChart(
      $("analyticsBestChart"),
      list.map(function (item) { return { label: item.product_name.slice(0, 16), value: item.quantity }; }),
      { height: 240 }
    );
  }

  function renderSlow() {
    var sold = {};
    cache.best.forEach(function (row) {
      if (row.product_id) sold[Number(row.product_id)] = row;
    });
    var products = (Store.data.products || []).filter(function (p) { return !p.archived; });
    var rows = products.map(function (p) {
      var sale = sold[Number(p.productId)] || null;
      return {
        product: p,
        name: p.name,
        category: p.category,
        quantity: sale ? Number(sale.quantity) : 0,
        revenue: sale ? Number(sale.revenue) : 0,
      };
    }).sort(function (a, b) {
      return a.quantity - b.quantity || a.product.qty - b.product.qty;
    }).slice(0, 10);

    $("analyticsSlowBody").innerHTML = rows.length
      ? rows.map(function (row) {
          var stock = Store.stockState(row.product);
          return (
            '<tr><td><div class="product-cell"><img class="product-thumb" src="' + UI.escape(Store.productImage(row.product)) +
              '" alt="" width="36" height="36"><div><span class="cell-strong">' + UI.escape(row.name) +
              '</span><span class="cell-sub">' + UI.escape(row.product.sku) + "</span></div></div></td>" +
            "<td>" + UI.escape(row.category) + "</td>" +
            '<td class="text-end text-tabular">' + count(row.quantity) + "</td>" +
            '<td class="text-end text-tabular">' + money(row.revenue) + "</td>" +
            '<td class="text-end text-tabular">' + count(row.product.qty) + "</td>" +
            "<td>" + UI.statusBadge(stock.label, stock.badge) + "</td></tr>"
          );
        }).join("")
      : UI.emptyRow(6, "bi-hourglass-split", "No products", "Add products to see slow movers.");
  }

  function renderInsights() {
    var s = (cache.analytics && cache.analytics.summary) || {};
    var best = cache.best[0] || null;
    var topCategory = cache.categories[0] || null;
    var payment = cache.payments.slice().sort(function (a, b) { return b.sales - a.sales; })[0] || null;
    var expiring = (Store.data.products || []).filter(function (p) {
      var e = Store.expiryState(p);
      return e.key === "near" || e.key === "expired";
    }).length;
    var insights = [
      best
        ? "Top product: <strong>" + UI.escape(best.product_name) + "</strong> with " + count(best.quantity) + " units sold."
        : "No completed product sales in this range yet.",
      topCategory
        ? "Leading category: <strong>" + UI.escape(topCategory.category) + "</strong> (" + money(topCategory.sales) + ")."
        : "No category revenue recorded in this range.",
      payment
        ? "Most used payment method: <strong>" + UI.escape(payment.method) + "</strong>."
        : "No payment records in this range.",
      "Average transaction value is <strong>" + money(s.average_sale) + "</strong> across " + count(s.transactions) + " sales.",
      expiring
        ? "<strong>" + count(expiring) + " products</strong> are expired or expire within 30 days."
        : "No products are near expiry.",
    ];
    $("analyticsInsights").innerHTML = insights.map(function (text) {
      return '<div class="insight-item"><i class="bi bi-lightbulb" aria-hidden="true"></i><span>' + text + "</span></div>";
    }).join("");
  }

  /* --------------------------------- Export ------------------------------- */

  function exportCSV(filename, headers, rows) {
    UI.exportCSV(filename, headers, rows);
    UI.toast(filename + " exported.", { title: "Export ready" });
  }

  function exportReport(kind) {
    if (kind === "sales") {
      exportCSV("guinhawa-sales-" + state.start + "-to-" + state.end + ".csv",
        ["Date", "Transactions", "Items sold", "Gross sales"],
        cache.daily.map(function (r) { return [r.date, r.count, r.items || 0, fixed(r.value)]; }));
    } else if (kind === "categories") {
      exportCSV("guinhawa-categories-" + state.start + ".csv",
        ["Category", "Quantity", "Revenue"],
        cache.categories.map(function (r) { return [r.category, r.quantity, fixed(r.sales)]; }));
    } else if (kind === "inventory") {
      exportCSV("guinhawa-inventory-" + Store.todayISO() + ".csv",
        ["Product", "SKU", "Category", "On hand", "Minimum", "Status", "Expiry", "At cost"],
        (Store.data.products || []).filter(function (p) { return !p.archived; }).map(function (p) {
          return [p.name, p.sku, p.category, p.qty, p.minStock, Store.stockState(p).label, p.expiry || "", fixed(Number(p.qty) * Number(p.cost))];
        }));
    } else if (kind === "movements") {
      exportCSV("guinhawa-stock-movement-" + state.start + "-to-" + state.end + ".csv",
        ["Date", "Product", "Type", "Quantity", "Before", "After", "Reference", "User"],
        (Store.data.history || []).filter(function (r) { return inRange(r.date); }).map(function (r) {
          return [r.date, r.productName, r.reason, r.qty, r.before, r.after, r.ref, r.user];
        }));
    } else if (kind === "cancelled") {
      exportCSV("guinhawa-cancelled-" + state.start + "-to-" + state.end + ".csv",
        ["Invoice", "Date", "Customer", "Cashier", "Status", "Total"],
        cancelledTransactions().map(function (t) { return [t.invoice, t.date, t.customer, t.cashier, t.status, fixed(t.total)]; }));
    } else if (kind === "best") {
      exportCSV("guinhawa-best-sellers-" + state.start + "-to-" + state.end + ".csv",
        ["Rank", "Product", "Category", "Quantity sold", "Revenue", "Transactions"],
        cache.best.slice(0, Number(state.topLimit) || 10).map(function (r) {
          return [r.rank, r.product_name, r.category || "", r.quantity, fixed(r.revenue), r.orders_count];
        }));
    } else if (kind === "slow") {
      var slow = [];
      var bestIds = {};
      cache.best.forEach(function (r) { if (r.product_id) bestIds[Number(r.product_id)] = r; });
      (Store.data.products || []).forEach(function (p) {
        var sale = bestIds[Number(p.productId)];
        if (!sale || Number(sale.quantity) < 2) {
          slow.push([p.name, p.sku, p.category, sale ? sale.quantity : 0, sale ? fixed(sale.revenue) : "0.00", p.qty]);
        }
      });
      exportCSV("guinhawa-slow-moving-" + state.start + ".csv",
        ["Product", "SKU", "Category", "Units sold", "Revenue", "On hand"], slow);
    }
  }

  /* --------------------------------- Render -------------------------------- */

  function renderAll() {
    loadData();
    $("reportRangeLabel").textContent = rangeLabel();
    renderReportTiles();
    renderSalesReport();
    renderCategories();
    renderPayments();
    renderInventory();
    renderMovements();
    renderCancelled();
    renderAnalyticsTiles();
    renderTrend();
    renderBest();
    renderSlow();
    renderInsights();
    Array.prototype.forEach.call(document.querySelectorAll(".report-range [data-days]"), function (button) {
      var active = Number(button.getAttribute("data-days")) === (dayList().length || 1);
      button.classList.toggle("active", active);
    });
  }

  function setRange(start, end) {
    if (start > end) { var tmp = start; start = end; end = tmp; }
    state.start = start;
    state.end = end;
    $("reportStart").value = start;
    $("reportEnd").value = end;
    renderAll();
  }

  function showTab(name) {
    state.tab = name;
    $("reportsPane").classList.toggle("d-none", name !== "reports");
    $("analyticsPane").classList.toggle("d-none", name !== "analytics");
    Array.prototype.forEach.call(document.querySelectorAll("[data-report-tab]"), function (button) {
      var active = button.getAttribute("data-report-tab") === name;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
    });
  }

  function bindEvents() {
    Array.prototype.forEach.call(document.querySelectorAll(".report-range [data-days]"), function (button) {
      button.addEventListener("click", function () {
        var days = Number(button.getAttribute("data-days"));
        setRange(Store.addDaysISO(-(days - 1)), Store.todayISO());
      });
    });
    $("reportApply").addEventListener("click", function () {
      setRange($("reportStart").value || state.start, $("reportEnd").value || state.end);
    });
    $("reportStart").value = state.start;
    $("reportEnd").value = state.end;
    $("reportPrint").addEventListener("click", function () { window.print(); });
    $("reportExportAll").addEventListener("click", function () {
      exportCSV("guinhawa-reports-" + state.start + "-to-" + state.end + ".csv",
        ["Section", "Label", "Value"],
        cache.daily.map(function (r) { return ["Sales Report", r.date, fixed(r.value)]; })
          .concat(cache.best.map(function (r) { return ["Best Seller", r.product_name, r.quantity]; })));
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-export]"), function (button) {
      button.addEventListener("click", function () { exportReport(button.getAttribute("data-export")); });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-report-tab]"), function (button) {
      button.addEventListener("click", function () { showTab(button.getAttribute("data-report-tab")); });
    });
    if ($("analyticsTopLimit")) {
      $("analyticsTopLimit").addEventListener("change", function (event) {
        state.topLimit = Number(event.target.value) || 10;
        renderBest();
      });
    }
    document.addEventListener("guinhawa:themechange", renderAll);
  }

  function init() {
    if (!$("reportTiles")) return;
    bindEvents();
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
