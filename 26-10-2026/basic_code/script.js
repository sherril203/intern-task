// PRODUCTWORLD - MAIN SCRIPT
// Organized common functions, product pages, cart, auth and admin
// ============================================================


const productParams = new URLSearchParams(window.location.search);
const editId = productParams.get("id");

let allProducts = [];
let displayedProducts = [];
let stockChartInstance = null;
let categoryChartInstance = null;

// ============================================================
// COMMON HELPERS
// ============================================================

function getPageName() {
    return window.location.pathname.split("/").pop().toLowerCase();
}

function formatPrice(value) {
    if (value === undefined || value === null || value === "") {
        return "Price not available";
    }

    const number = Number(String(value).replace(/[₹,\s]/g, ""));
    return Number.isFinite(number)
        ? `₹${number.toLocaleString("en-IN")}`
        : "Price not available";
}

function getNumericPrice(value) {
    const number = Number(String(value ?? 0).replace(/[₹,\s]/g, ""));
    return Number.isFinite(number) ? number : 0;
}

function getImageUrl(image) {
    if (!image) return "";
    if (/^https?:\/\//i.test(image)) return image;

    const filename = String(image).split(/[\\/]/).pop();
    return `${API}/files/${encodeURIComponent(filename)}`;
}

async function readJsonResponse(response) {
    const responseText = await response.text();

    let result;
    try {
        result = responseText ? JSON.parse(responseText) : {};
    } catch {
        throw new Error(`Server returned an invalid response (HTTP ${response.status}).`);
    }

    if (!response.ok) {
        throw new Error(result.message || `Request failed (HTTP ${response.status}).`);
    }

    return result;
}

function getQuantity(item) {
    return Number(item.quantity ?? item.Quantity ?? 0);
}

function getStockStatus(quantity) {
    if (quantity <= 0) return "out of stock";
    if (quantity >= 5 && quantity <= 90) return "low stock";
    return "available";
}

function getCartQuantity(item) {
    return Math.max(1, Number(item.quantity) || 1);
}

// ============================================================
// API DATA FUNCTIONS
// ============================================================

async function getAllProducts() {
    const response = await fetch(`${API}/alldata`);
    const result = await readJsonResponse(response);

    const products = Array.isArray(result)
        ? result
        : result.data || result.products;

    if (!Array.isArray(products)) {
        throw new Error("Products response is not an array.");
    }

    return products;
}

async function getCartProducts() {
    const token = localStorage.getItem("token");
    if (!token) return [];

    const response = await fetch(`${API}/cart`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` }
    });

    const result = await readJsonResponse(response);
    return Array.isArray(result.data) ? result.data : [];
}

// ============================================================
// INITIALIZATION - ONE DOMContentLoaded LISTENER
// ============================================================

document.addEventListener("DOMContentLoaded", initializeApp);

function initializeApp() {
    const pageName = getPageName();

    console.log("Current page:", pageName);
    console.log("API:", API);

    updateNavbar();
    initializeAuthMenu();
    initializeTopFilters();
    initializeShowMore();
    initializeContactForm();
    initializeCartDrawer();
    initializeDashboardObservers();

    updateVisibleCartCount();
    updateSideCart();

    if (pageName === "index.html" || pageName === "") {
        loadProducts("home");
    }

    if (pageName === "products.html") {
        loadProducts("all");
        initializeProductFilters();
    }

    if (pageName === "cart.html") {
        loadCart();
        displayRemovedProducts();
    }

    if (pageName === "productform.html") {
        if (editId) loadProduct();

        const quantityInput = document.getElementById("quantity");
        const statusInput = document.getElementById("status");

        if (quantityInput && statusInput) {
            quantityInput.addEventListener("input", () => {
                const rawValue = quantityInput.value;
                const quantity = Number(rawValue);

                if (rawValue === "" || !Number.isFinite(quantity) || quantity < 0) {
                    statusInput.value = "";
                } else {
                    statusInput.value = getStockStatus(quantity);
                }
            });
        }
    }

    if (pageName === "admin.html" || pageName === "adminproducts.html") {
        get();
    }

    if (pageName === "productdetails.html") {
        loadProductDetails();
    }

    if (document.getElementById("profileName")) {
        loadUserProfile();
    }

    if (document.getElementById("adminName")) {
        loadAdminProfile();
    }

    const checkoutButton = document.getElementById("checkoutBtn");
    if (checkoutButton) {
        checkoutButton.addEventListener("click", checkout);
    }
}

// ============================================================
// PRODUCT LIST - HOME AND PRODUCTS PAGE
// ============================================================

async function loadProducts(mode = "all") {
    const productList = document.getElementById("productList");
    const template = document.getElementById("productTemplate");

    if (!productList || !template) return;

    productList.innerHTML = "<p>Loading products...</p>";

    try {
        allProducts = await getAllProducts();

        displayedProducts = mode === "home"
            ? allProducts.slice(0, 4)
            : [...allProducts];

        displayProducts(displayedProducts);
    } catch (error) {
        console.error("Product loading error:", error);
        productList.innerHTML = "<p>Unable to load products. Please try again.</p>";
    }
}

function displayProducts(products) {
    const productList = document.getElementById("productList");
    const template = document.getElementById("productTemplate");
    const resultCount = document.getElementById("productResultCount");

    if (!productList || !template) return;

    productList.innerHTML = "";

    if (resultCount) {
        resultCount.textContent = `${products.length} Products Found`;
    }

    if (!products.length) {
        productList.innerHTML = "<p>No products found.</p>";
        return;
    }

    products.forEach(item => {
        const fragment = template.content.cloneNode(true);
        const productElement = fragment.querySelector(".dynamic-product");

        if (productElement) {
            productElement.dataset.category = Array.isArray(item.category)
                ? item.category.join(",")
                : item.category || "";
            productElement.dataset.brand = item.brand || "";
        }

        const image = fragment.querySelector(".product-image");
        const category = fragment.querySelector(".category");
        const title = fragment.querySelector(".title");
        const price = fragment.querySelector(".price");
        const originalPrice = fragment.querySelector(".original-price");
        const cartButton = fragment.querySelector(".cart");
        const buyButton = fragment.querySelector(".buy");

        if (image) {
            image.src = getImageUrl(item.image);
            image.alt = item.product_title || "Product";
            image.style.cursor = "pointer";
            image.addEventListener("click", () => openProduct(item._id));
            image.onerror = function () { this.style.display = "none"; };
        }

        if (category) category.textContent = item.category || "Uncategorized";

        if (title) {
            title.textContent = item.product_title || "No title";
            title.style.cursor = "pointer";
            title.addEventListener("click", () => openProduct(item._id));
        }

        if (price) price.textContent = formatPrice(item.price);

      if (originalPrice) {
    const original = getNumericPrice(item.original_price);
    const current = getNumericPrice(item.price);

    if (original > current) {
        originalPrice.textContent = formatPrice(item.original_price);
        originalPrice.style.display = "block";
    } else {
        originalPrice.textContent = "";
        originalPrice.style.display = "none";
    }
}

        if (cartButton) {
            cartButton.addEventListener("click", async () => {
                await addProductToCart(item);
            });
        }

        if (buyButton) {
            buyButton.addEventListener("click", async () => {
                const added = await addProductToCart(item);
                if (added) window.location.href = "./Cart.html";
            });
        }

        productList.appendChild(fragment);
    });
}

// ============================================================
// TOP FILTERS + SIDEBAR SEARCH/FILTERS
// ============================================================

function initializeTopFilters() {
    const categorySelect = document.getElementById("topCategory");
    const brandSelect = document.getElementById("topBrand");
    const allButton = document.getElementById("filterAll");

    if (categorySelect) categorySelect.addEventListener("change", applyProductFilters);
    if (brandSelect) brandSelect.addEventListener("change", applyProductFilters);

    if (allButton) {
        allButton.addEventListener("click", resetProductFilters);
    }
}

function initializeProductFilters() {
    const searchInput = document.getElementById("searchInput");
    const searchButton = document.getElementById("searchBtn");

    if (searchButton) {
        searchButton.addEventListener("click", applyProductFilters);
    }

    if (searchInput) {
        searchInput.addEventListener("input", applyProductFilters);
        searchInput.addEventListener("keydown", event => {
            if (event.key === "Enter") applyProductFilters();
        });
    }

    document.querySelectorAll("[data-filter]").forEach(filter => {
        filter.addEventListener("change", applyProductFilters);
    });
}

function applyProductFilters() {
    const searchValue = (document.getElementById("searchInput")?.value || "")
        .trim().toLowerCase();

    const topCategory = (document.getElementById("topCategory")?.value || "")
        .trim().toLowerCase();

    const topBrand = (document.getElementById("topBrand")?.value || "")
        .trim().toLowerCase();

    const selectedCategories = Array.from(
        document.querySelectorAll('[data-filter="category"]:checked')
    ).map(input => input.value.trim().toLowerCase());

    const selectedBrands = Array.from(
        document.querySelectorAll('[data-filter="brand"]:checked')
    ).map(input => input.value.trim().toLowerCase());

    const selectedPrices = Array.from(
        document.querySelectorAll('[data-filter="price"]:checked')
    ).map(input => input.value);

    displayedProducts = allProducts.filter(item => {
        const title = String(item.product_title || "").toLowerCase();
        const category = String(item.category || "").toLowerCase();
        const brand = String(item.brand || "").toLowerCase();
        const price = getNumericPrice(item.price);

        const matchesSearch =
            !searchValue ||
            title.includes(searchValue) ||
            category.includes(searchValue) ||
            brand.includes(searchValue);

        const matchesTopCategory =
            !topCategory || category.includes(topCategory);

        const matchesTopBrand =
            !topBrand || brand === topBrand;

        const matchesCategory =
            !selectedCategories.length || selectedCategories.includes(category);

        const matchesBrand =
            !selectedBrands.length || selectedBrands.includes(brand);

        const matchesPrice =
            !selectedPrices.length || selectedPrices.some(range => {
                if (range === "0-999") return price >= 0 && price < 1000;
                if (range === "1000-3000") return price >= 1000 && price <= 3000;
                if (range === "3000-5000") return price > 3000 && price <= 5000;
                if (range === "5000-7000") return price > 5000 && price <= 7000;
                if (range === "7000+") return price > 7000;
                return false;
            });

        return matchesSearch && matchesTopCategory && matchesTopBrand &&
            matchesCategory && matchesBrand && matchesPrice;
    });

    displayProducts(displayedProducts);
}

function resetProductFilters() {
    const categorySelect = document.getElementById("topCategory");
    const brandSelect = document.getElementById("topBrand");
    const searchInput = document.getElementById("searchInput");

    if (categorySelect) categorySelect.value = "";
    if (brandSelect) brandSelect.value = "";
    if (searchInput) searchInput.value = "";

    document.querySelectorAll("[data-filter]:checked").forEach(input => {
        input.checked = false;
    });

    displayedProducts = [...allProducts];
    displayProducts(displayedProducts);
}

// ============================================================
// CART - ADD, LOAD, REMOVE, QUANTITY, SUMMARY
// ============================================================

async function addProductToCart(item) {
    const token = localStorage.getItem("token");

    if (!token) {
        alert("Please login to add products to cart.");
        window.location.href = "./login.html";
        return false;
    }

    try {
        const response = await fetch(`${API}/cart`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                image: item.image,
                category: item.category,
                product_title: item.product_title,
                price: item.price,
                original_price: item.original_price,
                brand: item.brand
            })
        });

        const result = await readJsonResponse(response);
        console.log("Add to cart response:", result);

        await updateSideCart();
        await updateVisibleCartCount();

        alert("Product added to cart!");
        return true;
    } catch (error) {
        console.error("Add to cart error:", error);
        alert(error.message);
        return false;
    }
}

async function updateVisibleCartCount() {
    const cartCount = document.getElementById("cartCount");
    if (!cartCount) return;

    if (!localStorage.getItem("token")) {
        cartCount.textContent = "0";
        return;
    }

    try {
        const products = await getCartProducts();
        const totalItems = products.reduce(
            (sum, item) => sum + getCartQuantity(item), 0
        );
        cartCount.textContent = totalItems;
    } catch (error) {
        console.error("Cart count error:", error);
        cartCount.textContent = "0";
    }
}

function updateCartSummary(products) {
    const totalItemsElement = document.getElementById("totalItems");
    const totalPriceElement = document.getElementById("totalPrice");

    const totalItems = products.reduce(
        (sum, item) => sum + getCartQuantity(item), 0
    );

    const total = products.reduce(
        (sum, item) => sum + getNumericPrice(item.price) * getCartQuantity(item), 0
    );

    if (totalItemsElement) totalItemsElement.textContent = totalItems;
    if (totalPriceElement) totalPriceElement.textContent = formatPrice(total);
}

async function loadCart() {
    const productList = document.getElementById("productList");
    const template = document.getElementById("cartTemplate");

    if (!productList || !template) return;

    if (!localStorage.getItem("token")) {
        productList.innerHTML = "<p>Please login to view your cart.</p>";
        updateCartSummary([]);
        const count = document.getElementById("cartCount");
        if (count) count.textContent = "0";
        return;
    }

    productList.innerHTML = "<p>Loading cart...</p>";

    try {
        const products = await getCartProducts();
        productList.innerHTML = "";
        updateCartSummary(products);

        const totalItems = products.reduce(
            (sum, item) => sum + getCartQuantity(item), 0
        );
        const cartCount = document.getElementById("cartCount");
        if (cartCount) cartCount.textContent = totalItems;

        if (!products.length) {
            productList.innerHTML = "<p>Your cart is empty!</p>";
            return;
        }

        products.forEach(item => {
            const fragment = template.content.cloneNode(true);
            const image = fragment.querySelector("img");
            const category = fragment.querySelector(".category");
            const title = fragment.querySelector(".title");
            const price = fragment.querySelector(".price");
            const removeButton = fragment.querySelector(".cart");
            const buyButton = fragment.querySelector(".buy");

            if (image) {
                image.src = getImageUrl(item.image);
                image.alt = item.product_title || "Product";
                image.onerror = function () { this.style.display = "none"; };
            }

            if (category) category.textContent = item.category || "";
            if (title) title.textContent = item.product_title || "";
            if (price) {
                price.textContent = `${formatPrice(item.price)} × ${getCartQuantity(item)}`;
            }

            if (removeButton) {
                removeButton.addEventListener("click", () => removeCartProduct(item));
            }
            if (buyButton) buyButton.addEventListener("click", checkout);

            productList.appendChild(fragment);
        });
    } catch (error) {
        console.error("Cart loading error:", error);
        productList.innerHTML = `<p>${error.message || "Unable to load cart products."}</p>`;
    }
}

async function removeCartProduct(item) {
    if (!confirm("Remove this product from cart?")) return;

    const token = localStorage.getItem("token");
    if (!token) {
        alert("Please login first.");
        window.location.href = "./login.html";
        return;
    }

    try {
        const response = await fetch(`${API}/cart/${item._id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
        });

        await readJsonResponse(response);

        let removedProducts = [];
        try {
            removedProducts = JSON.parse(localStorage.getItem("recentlyRemoved") || "[]");
        } catch {
            removedProducts = [];
        }

        removedProducts.unshift({
            image: item.image,
            product_title: item.product_title,
            price: item.price,
            category: item.category
        });

        localStorage.setItem("recentlyRemoved", JSON.stringify(removedProducts.slice(0, 5)));

        displayRemovedProducts();
        await refreshCartViews();
        alert("Product removed from cart!");
    } catch (error) {
        console.error("Remove cart error:", error);
        alert(error.message);
    }
}


async function updateCartQuantity(id, quantity) {
    const token = localStorage.getItem("token");

    if (!token) {
        alert("Please login first.");
        return;
    }

    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) {
        alert("Quantity must be at least 1.");
        return;
    }

    const url = `${API}/cart/${id}`;

    console.log("Quantity update URL:", url);
    console.log("Cart ID:", id);
    console.log("Quantity:", quantity);

    try {
        const response = await fetch(url, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                quantity: Number(quantity)
            })
        });

        const result = await readJsonResponse(response);

        console.log("Cart quantity updated:", result);

        await refreshCartViews();

    } catch (error) {
        console.error("Quantity update error:", error);
        alert(error.message);
    }
}


// Keep this alias if any existing HTML calls changeCartQuantity().
async function changeCartQuantity(id, quantity) {
    return updateCartQuantity(id, quantity);
}

async function refreshCartViews() {
    await updateSideCart();
    await updateVisibleCartCount();

    if (document.getElementById("cartTemplate")) {
        await loadCart();
    }
}

async function checkout() {
    try {
        const products = await getCartProducts();

        if (!products.length) {
            alert("Your cart is empty!");
            return;
        }

        const totalItems = products.reduce(
            (sum, item) => sum + getCartQuantity(item), 0
        );

        const total = products.reduce(
            (sum, item) => sum + getNumericPrice(item.price) * getCartQuantity(item), 0
        );

        const confirmed = confirm(
            `Total Items: ${totalItems}\nTotal Amount: ${formatPrice(total)}\n\nDo you want to continue?`
        );

        if (confirmed) {
            alert("Your cart is ready for checkout!");
        }
    } catch (error) {
        console.error("Checkout error:", error);
        alert(error.message || "Unable to proceed with checkout.");
    }
}

// ============================================================
// SIDE CART DRAWER
// ============================================================

async function updateSideCart() {
    const aside = document.getElementById("cartAside");
    const container = document.getElementById("sideCartProducts");
    const template = document.getElementById("sideCartProductTemplate");
    const itemsText = document.getElementById("sideCartItems");
    const totalText = document.getElementById("sideCartTotal");
    const cartCount = document.getElementById("cartCount");

    if (!aside || !container || !template || !itemsText || !totalText) return;

    if (!localStorage.getItem("token")) {
        container.innerHTML = "<p>Please login to view your cart.</p>";
        itemsText.textContent = "0 items in your cart";
        totalText.textContent = formatPrice(0);
        if (cartCount) cartCount.textContent = "0";
        return;
    }

    try {
        const products = await getCartProducts();
        container.innerHTML = "";

        let subtotal = 0;
        let totalItems = 0;

        if (!products.length) {
            container.innerHTML = "<p>Your cart is empty!</p>";
        }

        products.forEach(item => {
            const quantity = getCartQuantity(item);
            const itemTotal = getNumericPrice(item.price) * quantity;

            subtotal += itemTotal;
            totalItems += quantity;

            const fragment = template.content.cloneNode(true);
            const image = fragment.querySelector(".side-product-image");
            const name = fragment.querySelector(".side-product-name");
            const price = fragment.querySelector(".side-product-price");
            const quantityText = fragment.querySelector(".side-product-quantity");
            const minusButton = fragment.querySelector(".quantity-minus");
            const plusButton = fragment.querySelector(".quantity-plus");
            const deleteButton = fragment.querySelector(".side-cart-delete");

            if (image) {
                image.src = getImageUrl(item.image);
                image.alt = item.product_title || "Product";
            }
            if (name) name.textContent = item.product_title || "Product";
            if (price) price.textContent = formatPrice(itemTotal);
            if (quantityText) quantityText.textContent = quantity;

            if (minusButton) {
                minusButton.disabled = quantity <= 1;
                minusButton.addEventListener("click", () => {
                    if (quantity > 1) updateCartQuantity(item._id, quantity - 1);
                });
            }

            if (plusButton) {
                plusButton.addEventListener("click", () => {
                    updateCartQuantity(item._id, quantity + 1);
                });
            }

            if (deleteButton) {
                deleteButton.addEventListener("click", () => removeCartProduct(item));
            }

            container.appendChild(fragment);
        });

        itemsText.textContent = `${totalItems} items in your cart`;
        totalText.textContent = formatPrice(subtotal);
        if (cartCount) cartCount.textContent = totalItems;
    } catch (error) {
        console.error("Side cart error:", error);
        container.innerHTML = "<p>Unable to load cart.</p>";
    }
}

function initializeCartDrawer() {
    const cartToggle = document.getElementById("cartToggle");
    const cartAside = document.getElementById("cartAside");
    const cartOverlay = document.getElementById("cartOverlay");
    const closeCart = document.getElementById("closeCart");

    if (!cartToggle || !cartAside || !cartOverlay || !closeCart) return;

    const closeDrawer = () => {
        cartAside.classList.remove("open");
        cartOverlay.classList.remove("show");
    };

    cartToggle.addEventListener("click", async event => {
        event.preventDefault();
        cartAside.classList.toggle("open");
        cartOverlay.classList.toggle("show");

        if (cartAside.classList.contains("open")) {
            await updateSideCart();
        }
    });

    closeCart.addEventListener("click", closeDrawer);
    cartOverlay.addEventListener("click", closeDrawer);
}

function goToCart() {
    window.location.href = "./Cart.html";
}

// ============================================================
// PRODUCT DETAILS
// ============================================================

function openProduct(id) {
    if (!id) {
        alert("Product ID not found.");
        return;
    }

    window.location.href = `./ProductDetails.html?id=${encodeURIComponent(id)}`;
}

async function loadProductDetails() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    try {
        const products = await getAllProducts();
        const product = products.find(item => String(item._id) === String(id));

        if (!product) {
            const details = document.getElementById("productDetails");
            if (details) details.innerHTML = "<h2>Product not found</h2>";
            return;
        }

        const image = document.getElementById("detailImage");
        const title = document.getElementById("detailTitle");
        const category = document.getElementById("detailCategory");
        const price = document.getElementById("detailPrice");
        const originalPrice = document.getElementById("detailOriginalPrice");
        const quantity = document.getElementById("detailQuantity");

        if (image) {
            image.src = getImageUrl(product.image);
            image.alt = product.product_title || "Product";
        }
        if (title) title.textContent = product.product_title || "No title";
        if (category) category.textContent = product.category || "N/A";
        if (price) price.textContent = formatPrice(product.price);
        if (originalPrice) {
            const original = getNumericPrice(product.original_price);
            const current = getNumericPrice(product.price);
            originalPrice.textContent = original > current
                ? formatPrice(product.original_price)
                : "";
        }
        if (quantity) {
            quantity.textContent = `Quantity: ${getQuantity(product)}`;
        }

        const cartButton = document.getElementById("detailCart");
        const buyButton = document.getElementById("detailBuy");

        if (cartButton) {
            cartButton.onclick = () => addProductToCart(product);
        }
        if (buyButton) {
            buyButton.onclick = async () => {
                const added = await addProductToCart(product);
                if (added) window.location.href = "./Cart.html";
            };
        }
    } catch (error) {
        console.error("Product details error:", error);
    }
}

// ============================================================
// AUTHENTICATION - SIGNUP, LOGIN, LOGOUT
// ============================================================

async function signup(event) {
    event.preventDefault();

    try {
        const name = document.getElementById("name")?.value.trim();
        const email = document.getElementById("email")?.value.trim();
        const password = document.getElementById("password")?.value;
        const role = (document.getElementById("role")?.value || "user").trim().toLowerCase();

        if (!name || !email || !password) {
            alert("Please fill all fields.");
            return;
        }

        const endpoint = role === "admin" ? "/adminRegister" : "/userRegister";

        const response = await fetch(`${API}${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            // Include both keys to support controllers expecting either name or username.
            body: JSON.stringify({ name, username: name, email, password })
        });

        const result = await readJsonResponse(response);
        alert(result.message || "Registration successful!");

        document.getElementById("signupForm")?.reset();
        window.location.href = "./login.html";
    } catch (error) {
        console.error("Signup error:", error);
        alert(error.message || "Unable to connect to server.");
    }
}

async function login(event) {
    event.preventDefault();

    const email = document.getElementById("email")?.value.trim();
    const password = document.getElementById("password")?.value;
    const selectedRole = (document.getElementById("role")?.value || "user").trim().toLowerCase();

    if (!email || !password) {
        alert("Please enter email and password.");
        return;
    }

    try {
        const endpoint = selectedRole === "admin" ? "/adminLogin" : "/userLogin";
        const response = await fetch(`${API}${endpoint}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, password })
        });

        const result = await readJsonResponse(response);
        console.log("Login response:", result);

        const data = result.data || result;
        const account = selectedRole === "admin"
            ? (data.admin || data.Admin || data.user || data.User)
            : (data.User || data.user || data.userData || data.account);

        const token = data.token || result.token;

        if (!token || !account) {
            throw new Error("Login response is missing the account or token. Check the backend response format.");
        }

        const actualRole = String(account.role || selectedRole).trim().toLowerCase();

        if (actualRole !== selectedRole) {
            throw new Error(`Role mismatch. Selected: ${selectedRole}, account role: ${actualRole}.`);
        }

        localStorage.setItem("token", token);
        localStorage.setItem("role", actualRole);
        localStorage.setItem("username", account.username || account.name || account.adminname || "");
        localStorage.setItem("email", account.email || email);

        window.location.href = actualRole === "admin"
            ? "./Admin.html"
            : "./index.html";
    } catch (error) {
        console.error("Login error:", error);
        alert(error.message || "Login failed.");
    }
}

function logoutUser(event) {
    if (event) event.preventDefault();

    ["token", "role", "username", "email", "admin", "user"].forEach(key => {
        localStorage.removeItem(key);
    });

    window.location.replace("./login.html");
}

function logout(event) {
    logoutUser(event);
}

function openAdmin() {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    window.location.href = token && role === "admin"
        ? "./Admin.html"
        : "./login.html";
}

function handleAuth() {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    if (!token) {
        window.location.href = "./login.html";
    } else if (role === "admin") {
        window.location.href = "./Admin.html";
    } else {
        window.location.href = "./index.html";
    }
}

function updateNavbar() {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    const authText = document.getElementById("authText");

    if (authText) {
        authText.textContent = !token
            ? "Login"
            : role === "admin"
                ? "Admin Dashboard"
                : "Logout";
    }

    const authButton = document.getElementById("authBtn");
    const menuContainer = document.getElementById("menuContainer");

    if (authButton && menuContainer) {
        authButton.style.display = token ? "none" : "block";
        menuContainer.style.display = token ? "block" : "none";
    }
}

function initializeAuthMenu() {
    const menuContainer = document.getElementById("menuContainer");
    const menuButton = document.getElementById("menuBtn");
    const dropdownMenu = document.getElementById("dropdownMenu");

    if (!menuContainer || !menuButton || !dropdownMenu) return;

    menuButton.addEventListener("click", event => {
        event.stopPropagation();
        dropdownMenu.classList.toggle("show");
    });

    document.addEventListener("click", event => {
        if (!menuContainer.contains(event.target)) {
            dropdownMenu.classList.remove("show");
        }
    });
}

// ============================================================
// ADMIN - ADD, EDIT, LOAD AND DELETE PRODUCTS
// ============================================================

async function post(event) {
    event.preventDefault();

    const token = localStorage.getItem("token");
    if (!token) {
        alert("Please login first.");
        window.location.href = "./login.html";
        return;
    }

    const imageInput = document.getElementById("image");
    const quantityInput = document.getElementById("quantity");

    if (!imageInput || !quantityInput) {
        alert("Required product form fields are missing.");
        return;
    }

    const quantity = Number(quantityInput.value);

    if (quantityInput.value === "" || !Number.isFinite(quantity) || quantity < 0) {
        alert("Please enter a valid quantity.");
        return;
    }

    if (!editId && !imageInput.files?.[0]) {
        alert("Please select a product image.");
        return;
    }

    const formData = new FormData();

    if (imageInput.files?.[0]) {
        formData.append("image", imageInput.files[0]);
    }

    const fields = ["product_title", "category", "price", "original_price", "brand"];

    for (const field of fields) {
        const element = document.getElementById(field);
        if (!element) {
            alert(`Missing form field: ${field}`);
            return;
        }
        formData.append(field, element.value);
    }

    formData.append("quantity", quantity);
    formData.append("status", getStockStatus(quantity));

    try {
        const response = await fetch(
            editId ? `${API}/updatedata/${editId}` : `${API}/postdata`,
            {
                method: editId ? "PUT" : "POST",
                headers: { Authorization: `Bearer ${token}` },
                body: formData
            }
        );

        const result = await readJsonResponse(response);
        console.log("Product save response:", result);

        alert(editId ? "Product updated successfully!" : "Product added successfully!");
        window.location.href = "./AdminProducts.html";
    } catch (error) {
        console.error("Product submit error:", error);
        alert(error.message);
    }
}

async function loadProduct() {
    if (!editId) return;

    try {
        const response = await fetch(`${API}/product/${editId}`);
        const result = await readJsonResponse(response);
        const product = result.data || result.product || result;

        const fields = [
            ["product_title", product.product_title],
            ["category", product.category],
            ["price", product.price],
            ["original_price", product.original_price],
            ["brand", product.brand],
            ["quantity", product.quantity ?? product.Quantity ?? 0],
            ["status", product.status ?? product.Status ?? getStockStatus(getQuantity(product))]
        ];

        fields.forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element) element.value = value ?? "";
        });

        const preview = document.getElementById("imagePreview");
        if (preview && product.image) {
            preview.src = getImageUrl(product.image);
            preview.style.display = "block";
        }
    } catch (error) {
        console.error("Load product error:", error);
        alert(error.message);
    }
}

async function get() {
    const productList = document.getElementById("adminProductList");
    const template = document.getElementById("adminProductTemplate");

    if (!productList || !template) {
        console.error("Admin product list or template not found.");
        return;
    }

    try {
        const products = await getAllProducts();
        productList.innerHTML = "";

        const productCount = document.getElementById("productCount");
        const categoryCount = document.getElementById("categoryCount");
        const availableCount = document.getElementById("availableCount");
        const lowStockCount = document.getElementById("lowStockCount");
        const outOfStockCount = document.getElementById("outOfStockCount");

        if (productCount) productCount.textContent = products.length;

        const categories = [...new Set(
            products.map(item => String(item.category || "").trim().toLowerCase()).filter(Boolean)
        )];

        if (categoryCount) categoryCount.textContent = categories.length;

        const available = products.filter(item => getStockStatus(getQuantity(item)) === "available").length;
        const lowStock = products.filter(item => getStockStatus(getQuantity(item)) === "low stock").length;
        const outOfStock = products.filter(item => getStockStatus(getQuantity(item)) === "out of stock").length;

        if (availableCount) availableCount.textContent = available;
        if (lowStockCount) lowStockCount.textContent = lowStock;
        if (outOfStockCount) outOfStockCount.textContent = outOfStock;

        if (!products.length) {
            productList.textContent = "No products found.";
            updateDashboardCharts(products);
            return;
        }

        products.forEach(item => {
            const fragment = template.content.cloneNode(true);

            const img = fragment.querySelector(".admin-product-img");
            const name = fragment.querySelector(".admin-product-name");
            const category = fragment.querySelector(".admin-product-category");
            const price = fragment.querySelector(".admin-product-price");
            const quantityElement = fragment.querySelector(".admin-product-quantity");
            const statusElement = fragment.querySelector(".admin-product-status");

            if (img) {
                if (item.image) img.src = getImageUrl(item.image);
                img.alt = item.product_title || "Product";
            }

            if (name) name.textContent = item.product_title || "";
            if (category) category.textContent = item.category || "";
            if (price) price.textContent = formatPrice(item.price);

            const quantity = getQuantity(item);
            const status = getStockStatus(quantity);

            if (quantityElement) quantityElement.textContent = quantity;
            if (statusElement) {
                statusElement.textContent = status;
                statusElement.classList.remove("stock-available", "stock-low", "stock-out");
                statusElement.classList.add(
                    status === "available"
                        ? "stock-available"
                        : status === "low stock"
                            ? "stock-low"
                            : "stock-out"
                );
            }

            const editButton = fragment.querySelector(".edit-product");
            const deleteButton = fragment.querySelector(".delete-product");

            if (editButton) {
                editButton.addEventListener("click", () => editProduct(item._id));
            }
            if (deleteButton) {
                deleteButton.addEventListener("click", () => deleted(item._id));
            }

            productList.appendChild(fragment);
        });

        // Chart data comes directly from API products, not assumed HTML row classes.
        updateDashboardCharts(products);
    } catch (error) {
        console.error("Admin products error:", error);
        productList.textContent = "Unable to load products.";
    }
}

function editProduct(id) {
    window.location.href = `./productForm.html?id=${encodeURIComponent(id)}`;
}

async function deleted(id) {
    if (!confirm("Are you sure you want to delete this product?")) return;

    const token = localStorage.getItem("token");
    if (!token) {
        alert("Please login first.");
        window.location.href = "./login.html";
        return;
    }

    try {
        const response = await fetch(`${API}/deletedata/${id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` }
        });

        await readJsonResponse(response);
        alert("Product deleted successfully!");
        await get();
    } catch (error) {
        console.error("Delete failed:", error);
        alert(error.message);
    }
}

// ============================================================
// ADMIN DASHBOARD CHARTS + STOCK LABEL COLORS
// ============================================================

function updateDashboardCharts(products) {
    if (!Array.isArray(products)) return;

    const available = products.filter(item =>
        getStockStatus(getQuantity(item)) === "available"
    ).length;

    const lowStock = products.filter(item =>
        getStockStatus(getQuantity(item)) === "low stock"
    ).length;

    const outOfStock = products.filter(item =>
        getStockStatus(getQuantity(item)) === "out of stock"
    ).length;

    const categories = {};
    products.forEach(item => {
        const category = String(item.category || "Uncategorized").trim() || "Uncategorized";
        categories[category] = (categories[category] || 0) + 1;
    });

    const stockCanvas = document.getElementById("stockChart");
    if (stockCanvas && typeof Chart !== "undefined") {
        if (stockChartInstance) stockChartInstance.destroy();

        stockChartInstance = new Chart(stockCanvas, {
            type: "doughnut",
            data: {
                labels: ["Available", "Low Stock", "Out of Stock"],
                datasets: [{
                    data: [available, lowStock, outOfStock],
                    backgroundColor: ["#16A34A", "#F59E0B", "#DC2626"],
                    borderWidth: 0,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: { padding: 20, usePointStyle: true }
                    }
                },
                cutout: "65%"
            }
        });
    }

    const categoryCanvas = document.getElementById("categoryChart");
    if (categoryCanvas && typeof Chart !== "undefined") {
        if (categoryChartInstance) categoryChartInstance.destroy();

        categoryChartInstance = new Chart(categoryCanvas, {
            type: "bar",
            data: {
                labels: Object.keys(categories),
                datasets: [{
                    label: "Products",
                    data: Object.values(categories),
                    backgroundColor: "#3B82F6",
                    borderRadius: 6,
                    maxBarThickness: 45
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: { precision: 0 }
                    }
                }
            }
        });
    }
}

function colorStockStatuses() {
    document.querySelectorAll(".admin-product-status").forEach(statusElement => {
        const value = statusElement.textContent.trim().toLowerCase();

        statusElement.classList.remove("stock-available", "stock-low", "stock-out");

        if (value.includes("out of stock") || value.includes("out-of-stock")) {
            statusElement.classList.add("stock-out");
        } else if (value.includes("low stock") || value.includes("low-stock")) {
            statusElement.classList.add("stock-low");
        } else if (value.includes("available") || value === "in stock") {
            statusElement.classList.add("stock-available");
        }
    });
}

function initializeDashboardObservers() {
    const productList = document.getElementById("adminProductList");
    if (!productList) return;

    const observer = new MutationObserver(() => colorStockStatuses());
    observer.observe(productList, {
        childList: true,
        subtree: true,
        characterData: true
    });

    colorStockStatuses();
}

// ============================================================
// USER AND ADMIN PROFILES
// ============================================================

async function loadUserProfile() {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.replace("./login.html");
        return;
    }

    try {
        const response = await fetch(`${API}/profile`, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` }
        });

        const result = await readJsonResponse(response);
        const data = result.data || result;

        const name = document.getElementById("profileName");
        const email = document.getElementById("profileEmail");
        const role = document.getElementById("profileRole");

        if (name) name.textContent = data.username || data.name || "";
        if (email) email.textContent = data.email || "";
        if (role) role.textContent = data.role || "user";
    } catch (error) {
        console.error("Profile error:", error);
        // Profile endpoint must exist in the backend for this page to load.
    }
}

async function loadAdminProfile() {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.replace("./login.html");
        return;
    }

    try {
        const response = await fetch(`${API}/adminProfile`, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` }
        });

        const result = await readJsonResponse(response);
        const data = result.data || result;

        const name = document.getElementById("adminName");
        const email = document.getElementById("adminEmail");
        const role = document.getElementById("adminRole");

        if (name) name.textContent = data.username || data.name || data.adminname || "";
        if (email) email.textContent = data.email || "";
        if (role) role.textContent = `Role: ${data.role || "admin"}`;
    } catch (error) {
        console.error("Admin profile error:", error);
    }
}

// ============================================================
// CONTACT FORM, SHOW MORE, RECENTLY REMOVED
// ============================================================

function initializeContactForm() {
    const contactForm = document.getElementById("contactForm");
    if (!contactForm) return;

    contactForm.addEventListener("submit", async event => {
        event.preventDefault();

        const name = document.getElementById("name")?.value.trim();
        const email = document.getElementById("email")?.value.trim();
        const message = document.getElementById("message")?.value.trim();

        if (!name || !email || !message) {
            alert("Please fill all fields.");
            return;
        }

        try {
            const response = await fetch(`${API}/contact`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, message })
            });

            const result = await readJsonResponse(response);
            alert(result.message || "Feedback submitted successfully!");
            contactForm.reset();
        } catch (error) {
            console.error("Contact error:", error);
            alert(error.message || "Something went wrong.");
        }
    });
}

function initializeShowMore() {
    document.querySelectorAll(".show-more").forEach(button => {
        button.addEventListener("click", () => {
            const list = document.getElementById(button.dataset.target);
            if (!list) return;

            list.classList.toggle("show-all");
            button.textContent = list.classList.contains("show-all")
                ? "Show Less"
                : "Show More";
        });
    });
}

function displayRemovedProducts() {
    const container = document.getElementById("removedProducts");
    if (!container) return;

    let removedProducts = [];
    try {
        removedProducts = JSON.parse(localStorage.getItem("recentlyRemoved") || "[]");
        if (!Array.isArray(removedProducts)) removedProducts = [];
    } catch {
        removedProducts = [];
    }

    container.replaceChildren();

    if (!removedProducts.length) {
        const emptyMessage = document.createElement("p");
        emptyMessage.textContent = "No recently removed products";
        container.appendChild(emptyMessage);
        return;
    }

    removedProducts.forEach(product => {
        const item = document.createElement("div");
        item.className = "removed-item";

        const image = document.createElement("img");
        image.src = getImageUrl(product.image);
        image.alt = product.product_title || "Product";

        const details = document.createElement("div");
        const title = document.createElement("h4");
        title.textContent = product.product_title || "Product";

        const price = document.createElement("p");
        price.textContent = formatPrice(product.price);

        details.append(title, price);
        item.append(image, details);
        container.appendChild(item);
    });
}