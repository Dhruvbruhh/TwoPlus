// Opens Razorpay checkout for an order the Worker already created for the
// signed-in member. The amount shown comes from the order; only the signed
// webhook records the payment, so nothing here can mark anything paid.
(function () {
  var p = new URLSearchParams(location.hash.slice(1));
  var title = document.getElementById("title");
  var note = document.getElementById("note");
  var retry = document.getElementById("retry");

  function show(t, n, canRetry) {
    title.textContent = t;
    note.textContent = n;
    retry.hidden = !canRetry;
  }

  if (!p.get("order") || !p.get("key") || !window.Razorpay) {
    show("Payment could not open", "Go back to the app and tap Pay again. You have not been charged.", false);
    return;
  }

  function open() {
    new window.Razorpay({
      key: p.get("key"),
      order_id: p.get("order"),
      amount: Number(p.get("amount")),
      currency: p.get("currency") || "INR",
      name: "Gym payment",
      description: p.get("label") || "",
      handler: function () {
        show("Payment sent", "Close this page to go back to the app. Your gym's records update within a minute.", false);
      },
      modal: {
        ondismiss: function () {
          show("Payment not finished", "You have not been charged.", true);
        },
      },
    }).open();
  }

  retry.addEventListener("click", open);
  open();
})();
