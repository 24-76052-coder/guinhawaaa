/* ==========================================================================
   GUINHAWA — Cashier / whole-sack sales
   ========================================================================== */

(function (window, document) {
  "use strict";

  var Store = window.GuinhawaStore;
  var UI = window.GuinhawaUI;
  if (!Store || !UI) return;
  var appBase = new URL("../../", document.currentScript.src).pathname.replace(/\/$/, "");

  var $ = function (id) {
    return document.getElementById(id);
  };

  var state = {
    search: "",
    category: "",
    cart: [],
  };

  // Whole sacks only. Kilogram and peso-amount sales live on the POS page.
  var SELL_CATEGORIES = ["Feeds", "Cat Food", "Dog Food"];
  var MIN_PESO_SALE = 20;

  var lastSale = null;

  /* ------------------------------- Helpers -------------------------------- */

  function user() {
    return Store.getCurrentUser();
  }

  function unitLabel(product, qty) {
    return Store.unitLabel(product.unit, qty == null ? product.qty : qty);
  }

  function round(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
  }

  function isSackUnit(unit) {
    return /sack|bag/i.test(String(unit || ""));
  }

  function cartLine(productId) {
    for (var i = 0; i < state.cart.length; i++) {
      if (state.cart[i].productId === productId) return state.cart[i];
    }
    return null;
  }

  function subtotal() {
    return state.cart.reduce(function (sum, line) {
      var product = Store.findProduct(line.productId);
      return sum + (product ? line.qty * Number(product.price) : 0);
    }, 0);
  }

  function discountValue() {
    var input = $("sackDiscount");
    var value = input ? Number(input.value) : 0;
    if (!isFinite(value) || value < 0) value = 0;
    return Math.min(round(value), subtotal());
  }

  function total() {
    return Math.max(0, round(subtotal() - discountValue()));
  }

  function paymentMethod() {
    return $("sackPayment") ? $("sackPayment").value : "Cash";
  }

  function syncChoiceGroup(groupId, value) {
    var group = $(groupId);
    if (!group) return;
    var buttons = group.querySelectorAll("[data-value]");
    Array.prototype.forEach.call(buttons, function (button) {
      var active = button.getAttribute("data-value") === value;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-checked", active ? "true" : "false");
    });
  }

  function bindChoiceGroup(groupId, hiddenId, onChange) {
    var group = $(groupId);
    var hidden = $(hiddenId);
    if (!group || !hidden) return;

    var buttons = group.querySelectorAll("[data-value]");

    function choose(value) {
      hidden.value = value;
      syncChoiceGroup(groupId, value);
      if (onChange) onChange(value);
    }

    group.addEventListener("click", function (event) {
      var button = event.target.closest("[data-value]");
      if (!button) return;
      choose(button.getAttribute("data-value"));
    });

    group.addEventListener("keydown", function (event) {
      var keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
      if (keys.indexOf(event.key) === -1) return;
      event.preventDefault();

      var current = hidden.value;
      var index = 0;
      for (var i = 0; i < buttons.length; i++) {
        if (buttons[i].getAttribute("data-value") === current) {
          index = i;
          break;
        }
      }
      var direction = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
      var next = buttons[(index + direction + buttons.length) % buttons.length];
      choose(next.getAttribute("data-value"));
      next.focus();
    });
  }

  function cashReceived() {
    var input = $("sackCash");
    return input ? Number(input.value) || 0 : 0;
  }

  /* ------------------------------- Catalog -------------------------------- */

  function sackProducts() {
    return Store.data.products.filter(function (product) {
      if (product.status && product.status !== "Active") return false;
      if (SELL_CATEGORIES.indexOf(product.category) === -1) return false;
      return isSackUnit(product.unit);
    });
  }

  function categories() {
    var seen = {};
    sackProducts().forEach(function (product) {
      seen[product.category] = true;
    });
    return Object.keys(seen).sort();
  }

  function renderCategories() {
    var host = $("sackCategories");
    if (!host) return;

    var html =
      '<button class="pos-cat' +
      (state.category === "" ? " active" : "") +
      '" type="button" data-category="">All sacks</button>';

    html += categories()
      .map(function (category) {
        return (
          '<button class="pos-cat' +
          (state.category === category ? " active" : "") +
          '" type="button" data-category="' +
          UI.escape(category) +
          '">' +
          UI.escape(category) +
          "</button>"
        );
      })
      .join("");

    host.innerHTML = html;
  }

  function filteredProducts() {
    var query = state.search.trim().toLowerCase();
    return sackProducts().filter(function (product) {
      if (state.category && product.category !== state.category) return false;
      if (!query) return true;
      return (
        (product.name + " " + product.sku + " " + product.category)
          .toLowerCase()
          .indexOf(query) > -1
      );
    });
  }

  function renderProducts() {
    var host = $("sackGrid");
    if (!host) return;

    var products = filteredProducts();

    if ($("sackCount")) {
      $("sackCount").textContent =
        products.length + (products.length === 1 ? " product" : " products");
    }

    if (!products.length) {
      host.innerHTML =
        '<div class="empty-state" style="grid-column:1/-1"><div class="empty-state__icon"><i class="bi bi-bag"></i></div><h6>No whole sacks found</h6><p>Add a Sacks or Bags variant to a feed, cat food, or dog food product to sell it here.</p></div>';
      return;
    }

    host.innerHTML = products
      .map(function (product) {
        var available = Number(product.qty) || 0;
        var out = available <= 0;
        return (
          '<button class="pos-product' +
          (out ? " is-disabled" : "") +
          '" type="button" data-product-id="' +
          UI.escape(product.id) +
          '"' +
          (out ? ' disabled aria-disabled="true"' : "") +
          ">" +
          '<span class="pos-product__add"><i class="bi bi-plus-lg" aria-hidden="true"></i></span>' +
          '<span class="pos-product__img"><img src="' +
          Store.productImage(product) +
          '" alt="" width="62" height="62"></span>' +
          '<span class="pos-product__body">' +
          '<span class="pos-product__cat">' +
          UI.escape(product.category + " \u00B7 " + unitLabel(product, 2)) +
          "</span>" +
          '<span class="pos-product__name">' +
          UI.escape(product.name) +
          "</span>" +
          '<span class="pos-product__price">' +
          Store.money(product.price) +
          ' <small>/ ' +
          UI.escape(unitLabel(product, 1)) +
          "</small>" +
          "</span>" +
          '<span class="pos-product__stock">' +
          Store.number(available) +
          " " +
          UI.escape(unitLabel(product, available)) +
          " available" +
          "</span>" +
          "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  /* --------------------------------- Cart --------------------------------- */

  function renderCart() {
    var host = $("sackCartItems");
    if (!host) return;

    if (!state.cart.length) {
      host.innerHTML =
        '<div class="pos-cart__empty">' +
        '<span class="pos-cart__empty-icon"><i class="bi bi-bag" aria-hidden="true"></i></span>' +
        "<strong>Your cart is empty</strong>" +
        "<span>Tap a whole sack from the catalog to start a sale.</span>" +
        "</div>";
    } else {
      host.innerHTML = state.cart
        .map(function (line) {
          var product = Store.findProduct(line.productId);
          if (!product) return "";
          return (
            '<div class="cart-line" data-line="' +
            UI.escape(product.id) +
            '">' +
            '<img src="' +
            Store.productImage(product) +
            '" alt="" width="38" height="38">' +
            '<span class="min-w-0">' +
            '<span class="cart-line__name">' +
            UI.escape(product.name) +
            "</span>" +
            '<span class="cart-line__meta">' +
            Store.money(product.price) +
            " / " +
            UI.escape(unitLabel(product, 1)) +
            "</span>" +
            "</span>" +
            '<span class="cart-line__qty">' +
            '<button type="button" data-cart="dec" aria-label="Decrease sacks">&minus;</button>' +
            '<input type="number" min="1" step="1" value="' +
            line.qty +
            '" data-cart="input" aria-label="Sacks of ' +
            UI.escape(product.name) +
            '">' +
            '<button type="button" data-cart="inc" aria-label="Increase sacks">+</button>' +
            "</span>" +
            '<span class="cart-line__total text-tabular">' +
            Store.money(line.qty * Number(product.price)) +
            "</span>" +
            '<button class="cart-line__remove" type="button" data-cart="remove" aria-label="Remove ' +
            UI.escape(product.name) +
            '" title="Remove"><i class="bi bi-x-lg" aria-hidden="true"></i></button>' +
            "</div>"
          );
        })
        .join("");
    }

    var itemCount = state.cart.reduce(function (sum, line) {
      return sum + line.qty;
    }, 0);

    if ($("sackCartCount")) {
      $("sackCartCount").textContent =
        itemCount + (itemCount === 1 ? " sack" : " sacks");
    }

    renderSummary();
  }

  function renderSummary() {
    var subtotalValue = subtotal();
    var totalValue = total();

    if ($("sackSubtotal")) $("sackSubtotal").textContent = Store.money(subtotalValue);
    if ($("sackTotal")) $("sackTotal").textContent = Store.money(totalValue);
    if ($("sackCheckoutTotal")) {
      $("sackCheckoutTotal").textContent = Store.money(totalValue);
    }

    renderChange();

    if ($("sackCheckout")) {
      $("sackCheckout").disabled = state.cart.length === 0;
    }
    if ($("sackClearCart")) {
      $("sackClearCart").disabled = state.cart.length === 0;
    }
  }

  function renderChange() {
    var cashRow = $("sackCashRow");
    var changeBox = $("sackChange");
    var changeValue = $("sackChangeValue");
    var gcashNote = $("sackGcashNote");
    if (!changeBox || !changeValue) return;

    var isCash = paymentMethod() === "Cash";
    if (cashRow) cashRow.classList.toggle("d-none", !isCash);
    if (gcashNote) gcashNote.classList.toggle("d-none", isCash);

    if (!isCash) {
      changeBox.classList.remove("is-short");
      changeValue.textContent = "\u2014";
      return;
    }

    var change = round(cashReceived() - total());
    changeBox.classList.toggle("is-short", change < 0);
    changeValue.textContent = Store.money(Math.max(0, change));
  }

  function setCartQty(productId, qty) {
    var product = Store.findProduct(productId);
    var line = cartLine(productId);
    if (!product || !line) return;

    var max = Math.floor(Number(product.qty) || 0);
    var next = Math.floor(Number(qty) || 0);

    if (next <= 0) {
      removeLine(productId);
      return;
    }

    if (next > max) {
      next = max;
      UI.toast(
        "Only " +
          Store.number(max) +
          " " +
          unitLabel(product, max) +
          " of " +
          product.name +
          " is available.",
        { type: "warning", title: "Not enough stock" }
      );
    }

    if (next <= 0) {
      removeLine(productId);
      return;
    }

    line.qty = next;
    renderCart();
  }

  function addToCart(productId, qty) {
    var product = Store.findProduct(productId);
    if (!product) return;

    var amount = Math.max(1, Math.floor(Number(qty) || 0));
    var existing = cartLine(productId);
    var next = (existing ? existing.qty : 0) + amount;
    var available = Math.floor(Number(product.qty) || 0);

    if (next > available) {
      UI.toast(
        "Only " +
          Store.number(available) +
          " " +
          unitLabel(product, available) +
          " of " +
          product.name +
          " is available.",
        { type: "warning", title: "Not enough stock" }
      );
      return;
    }

    if (existing) {
      existing.qty = next;
    } else {
      state.cart.push({ productId: productId, qty: amount });
    }

    renderCart();
    UI.toast(
      product.name +
        " added (" +
        Store.number(amount) +
        " " +
        unitLabel(product, amount) +
        ").",
      { type: "success", title: "Added to cart", delay: 2200 }
    );
  }

  function removeLine(productId) {
    state.cart = state.cart.filter(function (line) {
      return line.productId !== productId;
    });
    renderCart();
  }

  function clearCart(silent) {
    state.cart = [];
    var discount = $("sackDiscount");
    if (discount) discount.value = "0";
    var cash = $("sackCash");
    if (cash) cash.value = "";
    var customer = $("sackCustomer");
    if (customer) customer.value = "Walk-in Customer";
    var payment = $("sackPayment");
    if (payment) payment.value = "Cash";
    syncChoiceGroup("sackPaymentGroup", "Cash");
    renderCart();
    if (!silent) {
      UI.toast("The current sale was cleared.", { type: "info", delay: 2000 });
    }
  }

  /* -------------------------------- Receipt ------------------------------- */

  function receiptRow(label, value, className) {
    return (
      '<div class="receipt__row' +
      (className ? " " + className : "") +
      '"><span>' +
      label +
      "</span><span>" +
      value +
      "</span></div>"
    );
  }

  function receiptValues(txn, tendered, change) {
    if (txn.payment !== "Cash") return { paid: null, change: null };
    var paid = tendered != null ? tendered : Number(txn.amountTendered) || 0;
    if (paid <= 0) return { paid: null, change: null };
    var due = change != null ? change : Number(txn.changeDue);
    if (!isFinite(due)) due = paid - Number(txn.total || 0);
    return { paid: paid, change: Math.max(0, due) };
  }

  function receiptBody(txn, tendered, change) {
    var settings = Store.data.settings;
    var cash = receiptValues(txn, tendered, change);
    var items = (txn.items || [])
      .map(function (item) {
        return (
          '<div class="receipt__item">' +
          '<div class="receipt__item-name">' +
          UI.escape(item.name) +
          "</div>" +
          receiptRow(
            Store.number(item.qty) +
              " " +
              UI.escape(Store.unitLabel(item.unit || "", item.qty)) +
              " &times; " +
              Store.money(item.price),
            Store.money(item.qty * item.price)
          ) +
          "</div>"
        );
      })
      .join("");

    return (
      '<div class="receipt">' +
      '<div class="receipt__brand">' +
      '<img src="' + appBase + '/assets/images/guinhawa-logo.png" alt="" width="52" height="52">' +
      "<div><strong>GUINHAWA POULTRY SUPPLY</strong>" +
      "<span>" +
      UI.escape(settings.address || "") +
      "</span><span>" +
      UI.escape(settings.phone || "") +
      "</span></div>" +
      "</div>" +
      '<div class="receipt__title">SALES RECEIPT</div>' +
      '<div class="receipt__divider"></div>' +
      receiptRow("Transaction no.", UI.escape(txn.invoice)) +
      receiptRow("Date &amp; time", UI.escape(Store.formatDateTime(txn.date))) +
      receiptRow("Cashier", UI.escape(txn.cashier || "-")) +
      receiptRow("Customer", UI.escape(txn.customer || "Walk-in Customer")) +
      receiptRow("Order type", UI.escape(txn.orderType || "Walk-in")) +
      '<div class="receipt__divider"></div>' +
      '<div class="receipt__head"><span>ITEM / QTY &times; PRICE</span><span>AMOUNT</span></div>' +
      items +
      '<div class="receipt__divider"></div>' +
      receiptRow("Subtotal", Store.money(txn.subtotal)) +
      (Number(txn.discount) > 0
        ? receiptRow("Discount", "&minus;" + Store.money(txn.discount))
        : "") +
      receiptRow("Payment method", UI.escape(txn.payment || "Cash")) +
      receiptRow("TOTAL AMOUNT", Store.money(txn.total), "receipt__row--total") +
      (cash.paid != null
        ? '<div class="receipt__divider"></div>' +
          receiptRow("Amount received", Store.money(cash.paid)) +
          receiptRow("Change", Store.money(cash.change))
        : "") +
      '<div class="receipt__divider"></div>' +
      '<div class="receipt__foot">' +
      UI.escape(settings.receiptFooter || "Thank you for your business!") +
      "<br>Sales receipt &middot; no tax computation" +
      "</div>" +
      "</div>"
    );
  }

  function showReceipt(txn, tendered, change) {
    if (!txn) return;
    lastSale = { transaction: txn, tendered: tendered, change: change };

    if ($("sackReceiptTitle")) $("sackReceiptTitle").textContent = txn.invoice;
    if ($("sackReceiptSub")) {
      $("sackReceiptSub").innerHTML =
        Store.formatDateTime(txn.date) +
        " &middot; " +
        UI.statusBadge(
          txn.status,
          txn.status === "Completed" ? "success" : "warning"
        );
    }
    if ($("sackReceiptBody")) {
      $("sackReceiptBody").innerHTML = receiptBody(txn, tendered, change);
    }

    bootstrap.Modal.getOrCreateInstance($("sackReceiptModal")).show();
  }

  function printReceipt() {
    if (!lastSale || !lastSale.transaction) return;
    var txn = lastSale.transaction;
    var win = window.open("", "_blank", "width=420,height=720");
    if (!win) {
      UI.toast("Allow pop-ups to print the receipt.", { type: "warning" });
      return;
    }
    var style =
      "@page{size:80mm auto;margin:0}" +
      "*{box-sizing:border-box}" +
      "body{font-family:'Courier New',Consolas,monospace;font-size:12px;line-height:1.4;color:#111;margin:0 auto;padding:6mm;width:80mm;background:#fff}" +
      ".receipt{width:100%}" +
      ".receipt__brand{display:flex;align-items:center;gap:8px;text-align:left}" +
      ".receipt__brand img{width:44px;height:44px;object-fit:contain}" +
      ".receipt__brand strong{display:block;font-size:13px;letter-spacing:.4px}" +
      ".receipt__brand span{display:block;font-size:9px;color:#444}" +
      ".receipt__title{text-align:center;font-weight:700;letter-spacing:1px;margin:6px 0}" +
      ".receipt__divider{border-top:1px dashed #555;margin:6px 0}" +
      ".receipt__row{display:flex;justify-content:space-between;gap:8px;font-size:11px;margin:2px 0}" +
      ".receipt__row span:last-child{text-align:right;white-space:nowrap}" +
      ".receipt__head{display:flex;justify-content:space-between;font-size:9px;font-weight:700;border-bottom:1px solid #999;padding-bottom:3px}" +
      ".receipt__item{margin:4px 0}" +
      ".receipt__item-name{font-size:11px;font-weight:600}" +
      ".receipt__foot{text-align:center;font-size:10px;margin-top:8px}" +
      "@media print{body{padding:4mm}.no-print{display:none}}";
    win.document.write(
      "<!DOCTYPE html><html><head><meta charset='utf-8'><title>" +
        UI.escape(txn.invoice) +
        "</title><style>" +
        style +
        "</style></head><body>" +
        receiptBody(txn, lastSale.tendered, lastSale.change) +
        "<script>window.addEventListener('load',function(){window.focus();window.print()});<\/script>" +
        "</body></html>"
    );
    win.document.close();
    win.focus();
  }

  /* ----------------------------- Recent sales ----------------------------- */

  function isSackTransaction(txn) {
    return (txn.items || []).some(function (item) {
      return isSackUnit(item.unit);
    });
  }

  function renderRecentSales() {
    var tbody = $("sackSalesBody");
    if (!tbody) return;

    var rows = Store.data.transactions.filter(isSackTransaction).slice(0, 8);

    if (!rows.length) {
      tbody.innerHTML = UI.emptyRow(
        7,
        "bi-bag",
        "No sack sales recorded",
        "Complete a whole-sack sale to see it in this list."
      );
      return;
    }

    tbody.innerHTML = rows
      .map(function (txn) {
        return (
          "<tr>" +
          '<td class="text-nowrap"><span class="cell-strong">' +
          UI.escape(txn.invoice) +
          "</span></td>" +
          '<td class="text-nowrap">' +
          Store.formatDateTime(txn.date) +
          "</td>" +
          '<td class="text-truncate" style="max-width:170px">' +
          UI.escape(txn.customer) +
          "</td>" +
          "<td>" +
          UI.escape(txn.cashier) +
          "</td>" +
          '<td class="text-nowrap">' +
          UI.escape(txn.payment) +
          "</td>" +
          '<td class="text-end fw-650 text-tabular text-nowrap">' +
          Store.money(txn.total) +
          "</td>" +
          '<td class="text-end"><button class="btn btn-icon" type="button" data-receipt="' +
          UI.escape(txn.id) +
          '" title="View receipt" aria-label="View receipt for ' +
          UI.escape(txn.invoice) +
          '"><i class="bi bi-receipt"></i></button></td>' +
          "</tr>"
        );
      })
      .join("");
  }

  /* ------------------------------- Checkout ------------------------------- */

  function completeSale() {
    if (!state.cart.length) {
      UI.toast("Add at least one whole sack before completing the sale.", {
        type: "warning",
        title: "Cart is empty",
      });
      if ($("sackSearch")) $("sackSearch").focus();
      return;
    }

    // Re-check stock before sending the sale to the server.
    for (var i = 0; i < state.cart.length; i++) {
      var line = state.cart[i];
      var product = Store.findProduct(line.productId);
      if (!product) {
        UI.toast("A product in this cart is no longer available.", {
          type: "danger",
          title: "Catalog changed",
        });
        renderProducts();
        return;
      }
      var available = Math.floor(Number(product.qty) || 0);
      if (line.qty > available) {
        UI.toast(
          "Only " +
            Store.number(available) +
            " " +
            unitLabel(product, available) +
            " of " +
            product.name +
            " is available.",
          { type: "danger", title: "Not enough stock" }
        );
        renderProducts();
        return;
      }
    }

    var method = paymentMethod();
    var amountDue = total();
    var tendered = method === "Cash" ? cashReceived() : null;

    if (amountDue < MIN_PESO_SALE) {
      UI.toast("The minimum sale amount is \u20B1" + MIN_PESO_SALE + ".", {
        type: "warning",
        title: "Below minimum",
      });
      return;
    }

    if (method === "Cash" && tendered < amountDue) {
      if ($("sackChange")) $("sackChange").classList.add("is-short");
      UI.toast(
        "Cash received (" +
          Store.money(tendered) +
          ") is less than the total (" +
          Store.money(amountDue) +
          ").",
        { type: "danger", title: "Insufficient cash" }
      );
      if ($("sackCash")) $("sackCash").focus();
      return;
    }

    var button = $("sackCheckout");
    UI.busy(button, true, "Completing sale\u2026");

    window.setTimeout(function () {
      var result = Store.addTransaction({
        customer:
          ($("sackCustomer") ? $("sackCustomer").value.trim() : "") ||
          "Walk-in Customer",
        cashierId: user() ? user().id : "",
        payment: method,
        discount: discountValue(),
        amountTendered: method === "Cash" ? tendered : amountDue,
        items: state.cart.map(function (line) {
          return { productId: line.productId, qty: line.qty };
        }),
      });

      UI.busy(button, false);

      if (!result.ok) {
        UI.toast(result.message, { type: "danger", title: "Sale not recorded" });
        return;
      }

      var change = method === "Cash" ? round(tendered - amountDue) : null;

      clearCart(true);
      renderProducts();
      renderRecentSales();
      renderSummary();

      UI.toast(
        result.transaction.invoice +
          " completed for " +
          Store.money(result.transaction.total) +
          ".",
        { type: "success", title: "Sale recorded", delay: 4000 }
      );

      window.setTimeout(function () {
        showReceipt(result.transaction, tendered, change);
      }, 320);
    }, 480);
  }

  /* -------------------------------- Events -------------------------------- */

  function fillCustomers() {
    var list = $("sackCustomerOptions");
    if (!list) return;
    var seen = {};
    var names = [];
    Store.data.transactions.forEach(function (txn) {
      var name = String(txn.customer || "").trim();
      if (!name || seen[name.toLowerCase()]) return;
      seen[name.toLowerCase()] = true;
      names.push(name);
    });
    list.innerHTML = names
      .slice(0, 12)
      .map(function (name) {
        return '<option value="' + UI.escape(name) + '"></option>';
      })
      .join("");
  }

  function bindEvents() {
    if ($("sackSearch")) {
      $("sackSearch").addEventListener("input", function () {
        state.search = this.value;
        renderProducts();
      });
    }

    if ($("sackCategories")) {
      $("sackCategories").addEventListener("click", function (event) {
        var button = event.target.closest("[data-category]");
        if (!button) return;
        state.category = button.getAttribute("data-category") || "";
        renderCategories();
        renderProducts();
      });
    }

    if ($("sackGrid")) {
      $("sackGrid").addEventListener("click", function (event) {
        var button = event.target.closest("[data-product-id]");
        if (!button || button.disabled) return;
        var product = Store.findProduct(button.getAttribute("data-product-id"));
        if (!product) return;
        if (Number(product.qty) <= 0) {
          UI.toast(product.name + " is out of stock.", { type: "warning" });
          return;
        }
        addToCart(product.id, 1);
      });
    }

    if ($("sackCartItems")) {
      $("sackCartItems").addEventListener("click", function (event) {
        var button = event.target.closest("[data-cart]");
        if (!button) return;
        var lineEl = button.closest("[data-line]");
        if (!lineEl) return;
        var productId = lineEl.getAttribute("data-line");
        var line = cartLine(productId);
        if (!line) return;
        var action = button.getAttribute("data-cart");

        if (action === "remove") {
          removeLine(productId);
        } else if (action === "inc") {
          setCartQty(productId, line.qty + 1);
        } else if (action === "dec") {
          setCartQty(productId, line.qty - 1);
        }
      });

      $("sackCartItems").addEventListener("input", function (event) {
        var input = event.target.closest('[data-cart="input"]');
        if (!input) return;
        var lineEl = input.closest("[data-line]");
        if (!lineEl) return;
        setCartQty(lineEl.getAttribute("data-line"), Number(input.value));
      });
    }

    if ($("sackClearCart")) {
      $("sackClearCart").addEventListener("click", function () {
        if (!state.cart.length) {
          UI.toast("The cart is already empty.", { type: "info", delay: 1800 });
          return;
        }
        UI.confirm({
          title: "Clear the current sale?",
          message:
            "All sacks, the discount, and any cash entered will be removed from this cart.",
          confirmLabel: "Clear cart",
          variant: "danger",
          icon: "bi-trash3",
        }).then(function (confirmed) {
          if (confirmed) clearCart();
        });
      });
    }

    if ($("sackDiscount")) {
      $("sackDiscount").addEventListener("input", renderSummary);
      $("sackDiscount").addEventListener("blur", function () {
        var value = Number(this.value);
        var cap = subtotal();
        if (!isFinite(value) || value < 0) value = 0;
        this.value = String(Math.min(round(value), cap));
        renderSummary();
      });
    }

    bindChoiceGroup("sackPaymentGroup", "sackPayment", renderChange);

    if ($("sackCash")) {
      $("sackCash").addEventListener("input", renderChange);
    }

    if ($("sackCheckout")) {
      $("sackCheckout").addEventListener("click", completeSale);
    }

    if ($("sackPrintReceipt")) {
      $("sackPrintReceipt").addEventListener("click", printReceipt);
    }

    if ($("sackSalesBody")) {
      $("sackSalesBody").addEventListener("click", function (event) {
        var button = event.target.closest("[data-receipt]");
        if (!button) return;
        var txn = Store.data.transactions.find(function (item) {
          return item.id === button.getAttribute("data-receipt");
        });
        if (txn) showReceipt(txn, null, null);
      });
    }
  }

  /* --------------------------------- Init --------------------------------- */

  function init() {
    if ($("sackDate")) {
      $("sackDate").textContent = new Date().toLocaleDateString("en-PH", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }

    fillCustomers();
    syncChoiceGroup("sackPaymentGroup", paymentMethod());
    renderCategories();
    renderProducts();
    renderCart();
    renderRecentSales();
    bindEvents();

    if ($("sackSearch")) {
      window.setTimeout(function () {
        $("sackSearch").focus();
      }, 400);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
