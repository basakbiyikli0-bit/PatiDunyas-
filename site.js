const CART_KEY = "pati-dunyasi-cart";
const USERS_KEY = "pati-dunyasi-users";
const SESSION_KEY = "pati-dunyasi-session";
const PASSWORD_ITERATIONS = 310000;
const INSTALLMENT_RATES = Object.freeze({ 1: 0, 2: 0.03, 3: 0.06, 6: 0.12 });

function showMessage(element, message, type) {
    element.textContent = message;
    element.className = `alert alert-${type} mt-3 mb-0`;
    element.classList.remove("d-none");
}

function readStoredArray(key, label) {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const value = JSON.parse(raw);
    if (!Array.isArray(value)) throw new Error(`${label} verisi okunamadı.`);
    return value;
}

function readSession() {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
}

function getPasswordDigest(password, salt) {
    if (!window.crypto || !window.crypto.subtle) {
        throw new Error("Güvenli kayıt için sayfayı HTTPS veya localhost üzerinden açın.");
    }

    const encoder = new TextEncoder();
    const saltBytes = Uint8Array.from(salt.match(/.{2}/g), (byte) => parseInt(byte, 16));
    return window.crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"])
        .then((key) => window.crypto.subtle.deriveBits({
            name: "PBKDF2",
            salt: saltBytes,
            iterations: PASSWORD_ITERATIONS,
            hash: "SHA-256"
        }, key, 256))
        .then((bits) => Array.from(new Uint8Array(bits), (byte) => byte.toString(16).padStart(2, "0")).join(""));
}

function randomSalt() {
    if (!window.crypto || !window.crypto.getRandomValues) {
        throw new Error("Güvenli kayıt için modern bir tarayıcı kullanın.");
    }
    return Array.from(window.crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function formatPrice(amount) {
    return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 }).format(amount);
}

function formatInstallmentPrice(amount) {
    return new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: "TRY",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(amount);
}

function createModal(id, title, content) {
    const wrapper = document.createElement("div");
    wrapper.innerHTML = `<div class="modal fade" id="${id}" tabindex="-1" aria-labelledby="${id}Label" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered"><div class="modal-content">
            <div class="modal-header"><h2 class="modal-title fs-5" id="${id}Label">${title}</h2>
                <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Kapat"></button></div>
            <div class="modal-body">${content}</div>
        </div></div></div>`;
    document.body.append(wrapper.firstElementChild);
    return document.getElementById(id);
}

function createAccountModal() {
    const modal = createModal("accountModal", "Pati Dünyası hesabı", `
        <div id="accountStatus" class="alert alert-success d-none" role="status"></div>
        <ul class="nav nav-pills nav-fill mb-3" role="tablist">
            <li class="nav-item" role="presentation"><button class="nav-link active" id="login-tab" data-bs-toggle="pill" data-bs-target="#login-pane" type="button" role="tab">Giriş Yap</button></li>
            <li class="nav-item" role="presentation"><button class="nav-link" id="register-tab" data-bs-toggle="pill" data-bs-target="#register-pane" type="button" role="tab">Kayıt Ol</button></li>
        </ul>
        <div class="tab-content">
            <div class="tab-pane fade show active" id="login-pane" role="tabpanel" aria-labelledby="login-tab">
                <form id="loginForm">
                    <div class="mb-3"><label class="form-label" for="loginEmail">E-posta</label><input class="form-control" id="loginEmail" type="email" autocomplete="email" required></div>
                    <div class="mb-3"><label class="form-label" for="loginPassword">Şifre</label><input class="form-control" id="loginPassword" type="password" autocomplete="current-password" required></div>
                    <button class="btn btn-primary w-100" type="submit">Giriş Yap</button>
                    <div id="loginMessage" class="d-none" role="alert"></div>
                </form>
            </div>
            <div class="tab-pane fade" id="register-pane" role="tabpanel" aria-labelledby="register-tab">
                <form id="registerForm">
                    <div class="mb-3"><label class="form-label" for="registerName">Ad Soyad</label><input class="form-control" id="registerName" autocomplete="name" minlength="2" required></div>
                    <div class="mb-3"><label class="form-label" for="registerEmail">E-posta</label><input class="form-control" id="registerEmail" type="email" autocomplete="email" required></div>
                    <div class="mb-3"><label class="form-label" for="registerPassword">Şifre (en az 8 karakter)</label><input class="form-control" id="registerPassword" type="password" autocomplete="new-password" minlength="8" required></div>
                    <button class="btn btn-primary w-100" type="submit">Hesap Oluştur</button>
                    <div id="registerMessage" class="d-none" role="alert"></div>
                </form>
            </div>
        </div>
        <div id="signedInPanel" class="d-none">
            <p class="mb-3">Merhaba, <strong id="signedInName"></strong>!</p>
            <button type="button" class="btn btn-outline-secondary w-100" id="logoutButton">Çıkış Yap</button>
        </div>`);

    const accountStatus = modal.querySelector("#accountStatus");
    const tabList = modal.querySelector(".nav-pills");
    const tabContent = modal.querySelector(".tab-content");
    const signedInPanel = modal.querySelector("#signedInPanel");

    function updateAccountView() {
        const user = readSession();
        const accountButton = document.getElementById("accountButton");
        tabList.classList.toggle("d-none", Boolean(user));
        tabContent.classList.toggle("d-none", Boolean(user));
        signedInPanel.classList.toggle("d-none", !user);
        accountStatus.classList.add("d-none");
        if (user) {
            modal.querySelector("#signedInName").textContent = user.name;
            accountButton.innerHTML = '<i class="bi bi-person-check me-1"></i>Hesabım';
            accountButton.setAttribute("aria-label", `Hesabım: ${user.name}`);
        } else {
            accountButton.innerHTML = '<i class="bi bi-person-circle me-1"></i>Giriş / Kayıt';
            accountButton.setAttribute("aria-label", "Giriş yap veya kayıt ol");
        }
    }

    modal.querySelector("#registerForm").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const message = modal.querySelector("#registerMessage");
        message.classList.add("d-none");
        if (!form.reportValidity()) return;

        try {
            const users = readStoredArray(USERS_KEY, "Hesap");
            const email = modal.querySelector("#registerEmail").value.trim().toLowerCase();
            if (users.some((user) => user.email === email)) {
                showMessage(message, "Bu e-posta adresiyle daha önce hesap oluşturulmuş.", "warning");
                return;
            }
            const salt = randomSalt();
            const passwordHash = await getPasswordDigest(modal.querySelector("#registerPassword").value, salt);
            const user = { name: modal.querySelector("#registerName").value.trim(), email, salt, passwordHash };
            users.push(user);
            localStorage.setItem(USERS_KEY, JSON.stringify(users));
            sessionStorage.setItem(SESSION_KEY, JSON.stringify({ name: user.name, email: user.email }));
            form.reset();
            updateAccountView();
            showMessage(accountStatus, "Hesabınız oluşturuldu ve giriş yapıldı.", "success");
        } catch (error) {
            showMessage(message, error.message || "Kayıt sırasında bir hata oluştu.", "danger");
        }
    });

    modal.querySelector("#loginForm").addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const message = modal.querySelector("#loginMessage");
        message.classList.add("d-none");
        if (!form.reportValidity()) return;

        try {
            const email = modal.querySelector("#loginEmail").value.trim().toLowerCase();
            const users = readStoredArray(USERS_KEY, "Hesap");
            const user = users.find((entry) => entry.email === email);
            const password = modal.querySelector("#loginPassword").value;
            if (!user || (await getPasswordDigest(password, user.salt)) !== user.passwordHash) {
                showMessage(message, "E-posta veya şifre hatalı.", "danger");
                return;
            }
            sessionStorage.setItem(SESSION_KEY, JSON.stringify({ name: user.name, email: user.email }));
            form.reset();
            updateAccountView();
            showMessage(accountStatus, "Başarıyla giriş yaptınız.", "success");
        } catch (error) {
            showMessage(message, error.message || "Giriş sırasında bir hata oluştu.", "danger");
        }
    });

    modal.querySelector("#logoutButton").addEventListener("click", () => {
        sessionStorage.removeItem(SESSION_KEY);
        updateAccountView();
        showMessage(accountStatus, "Hesabınızdan çıkış yaptınız.", "info");
    });

    modal.addEventListener("show.bs.modal", updateAccountView);
    return modal;
}

function createCartModal() {
    const modal = createModal("cartModal", "Alışveriş sepetiniz", `
        <div id="cartView">
            <div id="cartItems" class="cart-items"></div>
            <div class="d-flex justify-content-between align-items-center border-top pt-3 mt-3">
                <strong>Toplam</strong><strong id="cartTotal" class="price">₺0</strong>
            </div>
            <button type="button" class="btn btn-primary w-100 mt-3" id="checkoutButton" disabled>Siparişi Tamamla</button>
            <button type="button" class="btn btn-outline-danger w-100 mt-2" id="clearCartButton">Sepeti Temizle</button>
        </div>
        <form id="checkoutForm" class="d-none" novalidate>
            <div class="mb-3"><label class="form-label" for="checkoutName">Ad Soyad</label><input class="form-control" id="checkoutName" autocomplete="name" minlength="2" required></div>
            <div class="row g-3">
                <div class="col-md-6"><label class="form-label" for="checkoutEmail">E-posta</label><input class="form-control" id="checkoutEmail" type="email" autocomplete="email" required></div>
                <div class="col-md-6"><label class="form-label" for="checkoutPhone">Telefon</label><input class="form-control" id="checkoutPhone" type="tel" autocomplete="tel" required></div>
            </div>
            <div class="mt-3"><label class="form-label" for="checkoutAddress">Adres</label><textarea class="form-control" id="checkoutAddress" rows="2" autocomplete="street-address" required></textarea></div>
            <div class="row g-3 mt-1">
                <div class="col-md-6"><label class="form-label" for="checkoutCity">İl / İlçe</label><input class="form-control" id="checkoutCity" autocomplete="address-level2" required></div>
                <div class="col-md-6"><label class="form-label" for="checkoutPostalCode">Posta kodu</label><input class="form-control" id="checkoutPostalCode" autocomplete="postal-code" inputmode="numeric" required></div>
            </div>
            <div class="mt-3"><label class="form-label" for="checkoutInstallments">Taksit seçeneği</label><select class="form-select" id="checkoutInstallments" required><option value="1">Tek çekim (%0 fark)</option><option value="2">2 taksit (%3 fark)</option><option value="3">3 taksit (%6 fark)</option><option value="6">6 taksit (%12 fark)</option></select></div>
            <div class="border-top pt-3 mt-3">
                <div class="d-flex justify-content-between"><span>Ürünler toplamı</span><span id="checkoutSubtotal">₺0</span></div>
                <div class="d-flex justify-content-between small text-secondary mt-1"><span id="checkoutSurchargeLabel">Taksit farkı (%0)</span><span id="checkoutSurcharge">₺0</span></div>
                <div class="d-flex justify-content-between align-items-center mt-2"><strong>Sipariş toplamı</strong><strong id="checkoutTotal" class="price">₺0</strong></div>
                <p id="installmentBreakdown" class="small text-secondary mt-2 mb-0"></p>
            </div>
            <div id="checkoutMessage" class="alert d-none mt-3" role="status" aria-live="polite"></div>
            <button type="submit" class="btn btn-primary w-100 mt-3">Siparişi Tamamla</button>
            <button type="button" class="btn btn-outline-secondary w-100 mt-2" id="backToCartButton">Sepete Dön</button>
        </form>
        <div id="checkoutConfirmation" class="d-none" role="status" aria-live="polite">
            <div class="text-center py-3"><i class="bi bi-check-circle-fill text-success display-4"></i><h3 class="h5 mt-3">Siparişiniz oluşturuldu</h3><p id="checkoutConfirmationText" class="mb-0"></p></div>
            <button type="button" class="btn btn-primary w-100 mt-3" data-bs-dismiss="modal">Alışverişe Devam Et</button>
        </div>`);
    const itemsContainer = modal.querySelector("#cartItems");
    const cartView = modal.querySelector("#cartView");
    const checkoutForm = modal.querySelector("#checkoutForm");
    const checkoutConfirmation = modal.querySelector("#checkoutConfirmation");
    const checkoutButton = modal.querySelector("#checkoutButton");
    const checkoutInstallments = modal.querySelector("#checkoutInstallments");
    let cartSubtotal = 0;

    function showCartView() {
        cartView.classList.remove("d-none");
        checkoutForm.classList.add("d-none");
        checkoutConfirmation.classList.add("d-none");
    }

    function updateCheckoutSummary() {
        const installmentCount = Number(checkoutInstallments.value);
        const rate = INSTALLMENT_RATES[installmentCount];
        if (rate === undefined) throw new Error("Geçersiz taksit seçeneği.");

        const surcharge = Math.round(cartSubtotal * rate);
        const total = cartSubtotal + surcharge;
        modal.querySelector("#checkoutSubtotal").textContent = formatPrice(cartSubtotal);
        modal.querySelector("#checkoutSurchargeLabel").textContent = `Taksit farkı (%${rate * 100})`;
        modal.querySelector("#checkoutSurcharge").textContent = formatPrice(surcharge);
        modal.querySelector("#checkoutTotal").textContent = formatPrice(total);
        modal.querySelector("#installmentBreakdown").textContent = installmentCount === 1
            ? "Tek çekim"
            : `${installmentCount} taksit × ${formatInstallmentPrice(total / installmentCount)}`;

        return { installmentCount, surcharge, total };
    }

    function updateCartView() {
        const cart = readStoredArray(CART_KEY, "Sepet");
        const count = cart.reduce((total, item) => total + item.quantity, 0);
        const counter = document.getElementById("cartCount");
        if (counter) counter.textContent = String(count);
        itemsContainer.replaceChildren();

        if (!cart.length) {
            const emptyMessage = document.createElement("p");
            emptyMessage.className = "text-secondary mb-0";
            emptyMessage.textContent = "Sepetiniz henüz boş.";
            itemsContainer.append(emptyMessage);
        }

        let total = 0;
        cart.forEach((item, index) => {
            const row = document.createElement("div");
            row.className = "cart-row";
            const details = document.createElement("div");
            const name = document.createElement("strong");
            name.textContent = item.name;
            const quantity = document.createElement("div");
            quantity.className = "small text-secondary";
            quantity.textContent = `${item.quantity} adet × ${formatPrice(item.price)}`;
            details.append(name, quantity);

            const actions = document.createElement("div");
            actions.className = "d-flex align-items-center gap-2";
            const subtotal = document.createElement("strong");
            subtotal.textContent = formatPrice(item.quantity * item.price);
            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "btn btn-sm btn-outline-secondary";
            remove.setAttribute("aria-label", `${item.name} ürününü sepetten kaldır`);
            remove.innerHTML = '<i class="bi bi-trash"></i>';
            remove.addEventListener("click", () => {
                cart.splice(index, 1);
                localStorage.setItem(CART_KEY, JSON.stringify(cart));
                updateCartView();
            });
            actions.append(subtotal, remove);
            row.append(details, actions);
            itemsContainer.append(row);
            total += item.quantity * item.price;
        });
        cartSubtotal = total;
        modal.querySelector("#cartTotal").textContent = formatPrice(total);
        updateCheckoutSummary();
        checkoutButton.disabled = cart.length === 0;
    }

    modal.querySelector("#clearCartButton").addEventListener("click", () => {
        localStorage.setItem(CART_KEY, JSON.stringify([]));
        updateCartView();
    });

    checkoutButton.addEventListener("click", () => {
        const cart = readStoredArray(CART_KEY, "Sepet");
        if (!cart.length) return;
        cartView.classList.add("d-none");
        checkoutConfirmation.classList.add("d-none");
        checkoutForm.classList.remove("d-none");
    });

    modal.querySelector("#backToCartButton").addEventListener("click", showCartView);
    checkoutInstallments.addEventListener("change", updateCheckoutSummary);

    checkoutForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const message = modal.querySelector("#checkoutMessage");
        message.classList.add("d-none");
        if (!checkoutForm.reportValidity()) return;

        const cart = readStoredArray(CART_KEY, "Sepet");
        if (!cart.length) {
            showMessage(message, "Sepet boş. Sipariş oluşturmak için önce ürün ekleyin.", "warning");
            return;
        }

        cartSubtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
        const { installmentCount, surcharge, total } = updateCheckoutSummary();
        localStorage.setItem(CART_KEY, JSON.stringify([]));
        checkoutForm.reset();
        checkoutForm.classList.add("d-none");
        cartView.classList.add("d-none");
        checkoutConfirmation.classList.remove("d-none");
        modal.querySelector("#checkoutConfirmationText").textContent =
            `${formatPrice(cartSubtotal)} ürün tutarı + ${formatPrice(surcharge)} taksit farkı = ${formatPrice(total)} toplam. ${installmentCount === 1 ? "Tek çekim" : `${installmentCount} taksit × ${formatInstallmentPrice(total / installmentCount)}`}.`;
        updateCartView();
    });

    modal.addEventListener("show.bs.modal", () => {
        showCartView();
        updateCartView();
    });
    updateCartView();
    return modal;
}

function initializeProductDetails() {
    const productCards = document.querySelectorAll(".product-card");
    if (!productCards.length) return;

    const modal = createModal("productDetailsModal", "Ürün Detayları", `
        <div class="row g-4 align-items-center">
            <div class="col-md-6"><img class="product-detail-image" id="productDetailImage" alt=""></div>
            <div class="col-md-6">
                <span class="badge badge-category mb-2" id="productDetailCategory"></span>
                <h3 class="h4 fw-bold" id="productDetailName"></h3>
                <p class="text-secondary" id="productDetailDescription"></p>
                <p class="price mb-3" id="productDetailPrice"></p>
                <button class="btn btn-primary" type="button" id="productDetailAdd"><i class="bi bi-basket me-1"></i>Sepete Ekle</button>
            </div>
        </div>`);
    const detailImage = modal.querySelector("#productDetailImage");
    const detailCategory = modal.querySelector("#productDetailCategory");
    const detailName = modal.querySelector("#productDetailName");
    const detailDescription = modal.querySelector("#productDetailDescription");
    const detailPrice = modal.querySelector("#productDetailPrice");
    const detailAddButton = modal.querySelector("#productDetailAdd");
    const detailDialog = new window.bootstrap.Modal(modal);
    let activeCard = null;

    productCards.forEach((card) => {
        const image = card.querySelector(".card-img-top");
        const title = card.querySelector(".card-title");
        if (!image || !title) return;

        const trigger = document.createElement("button");
        trigger.type = "button";
        trigger.className = "product-image-trigger";
        trigger.setAttribute("aria-label", `${title.textContent.trim()} ürününü incele`);
        trigger.innerHTML = '<span><i class="bi bi-zoom-in me-1" aria-hidden="true"></i>Ürünü İncele</span>';
        trigger.addEventListener("click", () => {
            activeCard = card;
            detailImage.src = image.currentSrc || image.src;
            detailImage.alt = image.alt || title.textContent.trim();
            detailCategory.textContent = card.querySelector(".badge-category")?.textContent.trim() || "Ürün";
            detailName.textContent = title.textContent.trim();
            detailDescription.textContent = card.querySelector(".card-text")?.textContent.trim() || "Ürün hakkında detaylı bilgi.";
            detailPrice.textContent = card.querySelector(".price")?.textContent.trim() || "";
            detailDialog.show();
        });
        card.append(trigger);
    });

    detailAddButton.addEventListener("click", () => {
        const cartButton = activeCard?.querySelector(".add-to-cart");
        if (!cartButton) return;
        cartButton.click();
        detailDialog.hide();
    });

    modal.addEventListener("hidden.bs.modal", () => {
        activeCard = null;
        detailImage.removeAttribute("src");
    });
}

function initializeStorefront() {
    const cartButton = document.querySelector(".btn-cart");
    const cartCounter = document.getElementById("cartCount");
    if (!cartButton || !cartCounter) return;

    cartButton.setAttribute("data-bs-toggle", "modal");
    cartButton.setAttribute("data-bs-target", "#cartModal");
    cartButton.setAttribute("aria-label", "Sepeti görüntüle");

    const accountItem = document.createElement("li");
    accountItem.className = "nav-item ms-lg-2";
    accountItem.innerHTML = '<button type="button" class="btn btn-outline-primary btn-sm account-button" id="accountButton" data-bs-toggle="modal" data-bs-target="#accountModal"><i class="bi bi-person-circle me-1"></i>Giriş / Kayıt</button>';
    cartButton.closest("li").before(accountItem);

    createAccountModal();
    createCartModal();
    const bootstrap = window.bootstrap;
    if (!bootstrap || !bootstrap.Modal) {
        throw new Error("Bootstrap modal bileşeni yüklenemedi.");
    }

    initializeProductDetails();

    document.querySelectorAll(".add-to-cart").forEach((button) => {
        button.addEventListener("click", () => {
            try {
                const card = button.closest(".product-card");
                const name = card.querySelector(".card-title").textContent.trim();
                const price = Number(card.querySelector(".price").textContent.replace(/[^\d]/g, ""));
                if (!name || !Number.isFinite(price) || price <= 0) throw new Error("Ürün bilgisi eksik veya hatalı.");

                const cart = readStoredArray(CART_KEY, "Sepet");
                const existing = cart.find((item) => item.name === name);
                if (existing) existing.quantity += 1;
                else cart.push({ name, price, quantity: 1 });
                localStorage.setItem(CART_KEY, JSON.stringify(cart));
                cartCounter.textContent = String(cart.reduce((total, item) => total + item.quantity, 0));

                const originalText = button.innerHTML;
                button.innerHTML = '<i class="bi bi-check-lg me-1"></i>Sepete Eklendi';
                button.classList.remove("btn-primary");
                button.classList.add("btn-success");
                window.setTimeout(() => {
                    button.innerHTML = originalText;
                    button.classList.remove("btn-success");
                    button.classList.add("btn-primary");
                }, 1200);
            } catch (error) {
                window.alert(error.message || "Ürün sepete eklenemedi.");
            }
        });
    });

    try {
        cartCounter.textContent = String(readStoredArray(CART_KEY, "Sepet").reduce((total, item) => total + item.quantity, 0));
    } catch (error) {
        window.alert(error.message || "Sepet bilgisi okunamadı.");
    }
}

initializeStorefront();
