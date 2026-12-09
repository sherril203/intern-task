// PRODUCTWORLD - MAIN SCRIPT
// Organized common functions, product pages, cart, auth and admin
// ============================================================


const productParams = new URLSearchParams(window.location.search);
const editId = productParams.get("id");

let allProducts = [];
let displayedProducts = [];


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

    // Common functions
    updateNavbar();
    initializeAuthMenu();
    initializeTopFilters();
    initializeShowMore();
    initializeContactForm();

    // Cart sidebar - common for all pages that contain it
    if (document.getElementById("cartAside")) {
        initializeCartDrawer();
        updateSideCart();
        updateVisibleCartCount();
    }

    // Home page
    if (pageName === "index.html" || pageName === "") {
        loadProducts("home");
    }

    // Products page
    if (pageName === "products.html") {
        loadProducts("all");
        initializeProductFilters();
    }

    // Cart page
    if (pageName === "cart.html") {
        loadCart();
        displayRemovedProducts();
    }

    // Product details page
    if (pageName === "productdetails.html") {
        loadProductDetails();
    }

    // User profile
    if (document.getElementById("profileName")) {
        loadUserProfile();
    }
// My Orders page
if (pageName === "orders.html") {
    getOrders();
}
    // Checkout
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
    cartButton.onclick = async () => {
        await addProductToCart({
            ...item,
            quantity: 1
        });
    };
}

if (buyButton) {
    buyButton.onclick = () => {
        buyNow(item);
    };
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
     showValidation(
        "Please login to add products to cart.",
        "Login Required",
        "error"
    );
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
                brand: item.brand,
                quantity: item.quantity || 1
            })
        });

        const result = await readJsonResponse(response);
        console.log("Add to cart response:", result);

        await updateSideCart();
        await updateVisibleCartCount();
showValidation(
    "Product added to cart successfully!",
    "Added to Cart",
    "success"
);
return true;
    } catch (error) {
    console.error("Add to cart error:", error);
    showValidation(error.message, "Add to Cart Failed", "error");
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

    const token = localStorage.getItem("token");
   if (!token) {
    showValidation(
        "Please login first.",
        "Login Required",
        "error"
    );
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
    } catch (error) {
        console.error("Remove cart error:", error);
       showValidation(error.message);
    }
}


async function updateCartQuantity(id, quantity) {
    const token = localStorage.getItem("token");

    if (!token) {
        showValidation("Please login first.");
        return;
    }

    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) {
        showValidation("Quantity must be at least 1.");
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
            showValidation("Your cart is empty!");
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
            showValidation("Your cart is ready for checkout!");
        }
    } catch (error) {
        console.error("Checkout error:", error);
        showValidation(error.message || "Unable to proceed with checkout.");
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
        showValidation("Product ID not found.");
        return;
    }

    window.location.href = `./ProductDetails.html?id=${encodeURIComponent(id)}`;
}


async function loadProductDetails() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");

    try {
        const products = await getAllProducts();

        const product = products.find(
            item => String(item._id) === String(id)
        );

        if (!product) {
            const details = document.getElementById("productDetails");

            if (details) {
                details.innerHTML = "<h2>Product not found</h2>";
            }
            return;
        }

        // Store product and reset quantity
        currentDetailProduct = product;
        selectedDetailQuantity = 1;

        const image = document.getElementById("detailImage");
        const title = document.getElementById("detailTitle");
        const category = document.getElementById("detailCategory");
        const originalPrice = document.getElementById("detailOriginalPrice");
        const quantity = document.getElementById("detailQuantity");

        const minusButton = document.getElementById("detailMinus");
        const plusButton = document.getElementById("detailPlus");

        const cartButton = document.getElementById("detailCart");
        const buyButton = document.getElementById("detailBuy");

        // Display product details
        if (image) {
            image.src = getImageUrl(product.image);
            image.alt = product.product_title || "Product";
        }

        if (title) {
            title.textContent = product.product_title || "No title";
        }

        if (category) {
            category.textContent = product.category || "N/A";
        }

        if (originalPrice) {
            const original = getNumericPrice(product.original_price);
            const current = getNumericPrice(product.price);

            originalPrice.textContent = original > current
                ? formatPrice(product.original_price)
                : "";
        }

        if (quantity) {
            quantity.textContent =
                `Available Stock: ${getQuantity(product)}`;
        }

// Quantity buttons - prevent duplicate click events
if (minusButton) {
    minusButton.replaceWith(minusButton.cloneNode(true));
}

if (plusButton) {
    plusButton.replaceWith(plusButton.cloneNode(true));
}

const newMinusButton = document.getElementById("detailMinus");
const newPlusButton = document.getElementById("detailPlus");

if (newMinusButton) {
    newMinusButton.onclick = () => {
        if (selectedDetailQuantity > 1) {
            selectedDetailQuantity -= 1;
            updateDetailAmount();
        }
    };
}

if (newPlusButton) {
    newPlusButton.onclick = () => {
        const stock = getQuantity(currentDetailProduct);

        if (selectedDetailQuantity < stock) {
            selectedDetailQuantity += 1;
            updateDetailAmount();
        }
    };
}

        // Display initial quantity and total price
        updateDetailAmount();

        // Add to Cart
        if (cartButton) {
            cartButton.disabled = getQuantity(product) <= 0;

            cartButton.onclick = () => {
                addProductToCart({
                    ...product,
                    quantity: selectedDetailQuantity
                });
            };
        }

// Buy Now
if (buyButton) {
    buyButton.disabled = getQuantity(product) <= 0;

    buyButton.onclick = () => {
        const params = new URLSearchParams({
            id: product._id,
            quantity: selectedDetailQuantity
        });

        window.location.href = `./Purchase.html?${params.toString()}`;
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
            showValidation("Please fill all fields.");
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

showValidation(
    result.message || "Registration successful!",
    "Signup Successful",
    "success",
    () => window.location.href = "./login.html"
);

document.getElementById("signupForm")?.reset(); 
    } catch (error) {
        console.error("Signup error:", error);
        showValidation(error.message || "Unable to connect to server.");
    }
}

async function login(event) {
    event.preventDefault();

    const email = document.getElementById("email")?.value.trim();
    const password = document.getElementById("password")?.value;
    const selectedRole = (document.getElementById("role")?.value || "user").trim().toLowerCase();

    if (!email || !password) {
       showValidation("Please enter email and password.");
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

        showValidation(
    "Login successful!",
    "Welcome",
    "success",
    () => {
        window.location.href = actualRole === "admin"
            ? "./Admin.html"
            : "./index.html";
    }
);
    } catch (error) {
        console.error("Login error:", error);
        showValidation(error.message || "Login failed.");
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
        showValidation(
            "Please login first.",
            "Login Required",
            "error"
        );
        return;
    }

    // Read ID locally to avoid duplicate global declaration
    const editId = new URLSearchParams(
        window.location.search
    ).get("id");

    const imageInput = document.getElementById("image");
    const quantityInput = document.getElementById("quantity");

    const quantity = Number(quantityInput.value);

    if (
        quantityInput.value === "" ||
        !Number.isFinite(quantity) ||
        quantity < 0
    ) {
        showValidation(
            "Please enter a valid quantity.",
            "Invalid Quantity",
            "error"
        );
        return;
    }

    if (!editId && !imageInput.files[0]) {
        showValidation(
            "Please select a product image.",
            "Image Required",
            "error"
        );
        return;
    }

    const formData = new FormData();

    if (imageInput.files[0]) {
        formData.append("image", imageInput.files[0]);
    }

    const fields = [
        "product_title",
        "category",
        "price",
        "original_price",
        "brand"
    ];

    for (const field of fields) {
        const element = document.getElementById(field);

        if (!element || !element.value.trim()) {
            showValidation(
                `Please enter ${field.replace("_", " ")}.`,
                "Required Field",
                "error"
            );
            return;
        }

        formData.append(field, element.value);
    }

    formData.append("quantity", quantity);
    formData.append("status", getStockStatus(quantity));

    const submitBtn = document.getElementById("submitBtn");

    try {
        submitBtn.disabled = true;
        submitBtn.textContent = editId ? "Updating..." : "Submitting...";

        const response = await fetch(
            editId
                ? `${API}/updatedata/${editId}`
                : `${API}/postdata`,
            {
                method: editId ? "PUT" : "POST",
                headers: {
                    Authorization: `Bearer ${token}`
                },
                body: formData
            }
        );

        const result = await readJsonResponse(response);

        if (!response.ok) {
            throw new Error(result.message || "Unable to save product");
        }

        showValidation(
            result.message ||
                (editId
                    ? "Product updated successfully!"
                    : "Product added successfully!"),
            "Success",
            "success",
            () => {
                window.location.href = "./AdminProducts.html";
            }
        );

    } catch (error) {
        console.error("Product submit error:", error);

        showValidation(
            error.message || "Unable to save product.",
            "Save Failed",
            "error"
        );

    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = editId
            ? "Update Product"
            : "Submit";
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
            showValidation(
    "Please fill all fields.",
    "Required Fields",
    "error"
);
            return;
        }

        try {
            const response = await fetch(`${API}/contact`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name, email, message })
            });

            const result = await readJsonResponse(response);
  showValidation(
    result.message || "Feedback submitted successfully!",
    "Message Sent",
    "success"
);
            contactForm.reset();
        } catch (error) {
            console.error("Contact error:", error);
            showValidation(
    error.message || "Something went wrong.");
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

// ============================================================
// PRODUCT DETAILS QUANTITY AND AMOUNT
// ============================================================

let selectedDetailQuantity = 1;
let currentDetailProduct = null;

function updateDetailAmount() {
    if (!currentDetailProduct) return;

    const price = getNumericPrice(currentDetailProduct.price);
    const stock = getQuantity(currentDetailProduct);

    const quantityText = document.getElementById("selectedQuantity");
    const priceText = document.getElementById("detailPrice");
    const minusButton = document.getElementById("detailMinus");
    const plusButton = document.getElementById("detailPlus");

    if (quantityText) {
        quantityText.textContent = selectedDetailQuantity;
    }

    if (priceText) {
        priceText.textContent = formatPrice(
            price * selectedDetailQuantity
        );
    }

    if (minusButton) {
        minusButton.disabled = selectedDetailQuantity <= 1;
    }

    if (plusButton) {
        plusButton.disabled = selectedDetailQuantity >= stock;
    }
}
// ============================================================
// COMMON CENTER POPUP
// ============================================================

let validationCallback = null;

function showValidation(
    message,
    title = "Notification",
    type = "success",
    callback = null
) {
    const popup = document.getElementById("validationPopup");

    if (!popup) {
        console.error("Popup HTML not found");
        return;
    }

  const icon = document.getElementById("validationIcon");
const cancelBtn = document.getElementById("validationCancel");
const confirmBtn = document.getElementById("validationConfirm");
const closeBtn = document.getElementById("validationClose");
const titleElement = document.getElementById("validationTitle");
const messageElement = document.getElementById("validationMessage");

if (!icon || !closeBtn || !titleElement || !messageElement) {
    console.error("Validation popup elements are missing");
    return;
}

    document.getElementById("validationTitle").textContent = title;
    document.getElementById("validationMessage").textContent = message;

    validationCallback = callback;

    if (type === "success") {
        icon.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
        icon.style.background = "#dcfce7";
        icon.style.color = "#16a34a";
    } else if (type === "error") {
        icon.innerHTML = '<i class="fa-solid fa-circle-xmark"></i>';
        icon.style.background = "#fee2e2";
        icon.style.color = "#dc2626";
    } else {
        icon.innerHTML = '<i class="fa-solid fa-circle-exclamation"></i>';
        icon.style.background = "#fef3c7";
        icon.style.color = "#d97706";
    }

const isConfirmation = typeof callback === "function";

if (cancelBtn) {
    cancelBtn.style.display = isConfirmation ? "inline-block" : "none";
}

if (confirmBtn) {
    confirmBtn.style.display = isConfirmation ? "inline-block" : "none";
}

closeBtn.style.display = isConfirmation ? "none" : "inline-block";

    popup.classList.add("active");
}

function closeValidation() {
    document.getElementById("validationPopup")?.classList.remove("active");
    validationCallback = null;
}

function initializeValidationPopup() {

    const popup = document.getElementById("validationPopup");
    if (!popup) {
        return;
    }

    document.getElementById("validationCancel")
        ?.addEventListener("click", closeValidation);

    document.getElementById("validationClose")
        ?.addEventListener("click", closeValidation);

    document.getElementById("validationConfirm")
        ?.addEventListener("click", async () => {

            console.log("Confirm clicked");

            const callback = validationCallback;
            validationCallback = null;

            popup.classList.remove("active");

            if (typeof callback === "function") {
                await callback();
            }
        });

    popup.addEventListener("click", function (event) {
        if (event.target === popup) {
            closeValidation();
        }
    });
}

// Initialize popup
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeValidationPopup);
} else {
    initializeValidationPopup();
}

//purchase
async function postpurchase(event) {
    event.preventDefault();

    const token = localStorage.getItem("token");

    if (!token) {
        showValidation("Please login first.", "Login Required", "error");
        return;
    }

    const quantity = Number(document.getElementById("quantity").value);
    const price = Number(document.getElementById("price").value);

    if (!Number.isInteger(quantity) || quantity <= 0) {
        showValidation("Please enter a valid quantity.", "Invalid Quantity", "error");
        return;
    }

    if (purchaseMaxStock !== null && purchaseMaxStock <= 0) {
        showValidation("This product is currently out of stock.", "Out of Stock", "error");
        return;
    }

    if (purchaseMaxStock !== null && quantity > purchaseMaxStock) {
        showValidation(`Only ${purchaseMaxStock} item(s) available in stock.`, "Stock Limit Exceeded", "error");
        return;
    }

    if (!Number.isFinite(price) || price <= 0) {
        showValidation("Please enter a valid price.", "Invalid Price", "error");
        return;
    }

    const fields = {
        product_image: document.getElementById("image").dataset.image || document.getElementById("image").value || "",
        product_name: document.getElementById("product_title").value.trim(),
        Category: document.getElementById("category").value.trim(),
        Brand: document.getElementById("brand").value.trim(),
        Quantity: quantity,
        price: price,
        customer_name: document.getElementById("name").value.trim(),
        email: document.getElementById("email").value.trim(),
        phone_no: document.getElementById("phone_number").value.trim(),
        address: document.getElementById("address").value.trim(),
        mode_of_payment: document.getElementById("paymentMode").value
    };

    for (const [key, value] of Object.entries(fields)) {
        if (value === "") {
            showValidation(
                `Please enter ${key.replaceAll("_", " ")}.`,
                "Required Field",
                "error"
            );
            return;
        }
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(fields.email)) {
        showValidation("Please enter a valid email address.", "Invalid Email", "error");
        return;
    }

    if (!/^\d{10}$/.test(fields.phone_no)) {
        showValidation("Please enter a valid 10-digit phone number.", "Invalid Phone Number", "error");
        return;
    }

    const submitBtn = document.getElementById("submitBtn");

    try {
        submitBtn.disabled = true;
        submitBtn.textContent = "Processing...";

        const response = await fetch(`${API}/purchase`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(fields)
        });

        const result = await readJsonResponse(response);

        if (!response.ok) {
            throw new Error(result.message || "Purchase failed");
        }

        showValidation(
            result.message || "Purchase completed successfully!",
            "Purchase Successful",
            "success",
            () => {
                window.location.href = "./index.html";
            }
        );

    } catch (error) {
        console.error("Purchase Error:", error);

        showValidation(
            error.message || "Unable to complete purchase.",
            "Purchase Failed",
            "error"
        );

    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Purchase";
    }
}

//Buy now
let purchaseUnitPrice = 0;
let purchaseMaxStock = null;

function updatePurchaseAmount() {
    const quantityInput = document.getElementById("quantity");
    const priceInput = document.getElementById("price");

    if (!quantityInput || !priceInput) return;

    const quantity = Number(quantityInput.value);

    if (!Number.isFinite(quantity) || quantity < 1) {
        priceInput.value = 0;
        return;
    }

    priceInput.value = Number((purchaseUnitPrice * quantity).toFixed(2));
}

async function loadPurchaseDetails() {

    const params = new URLSearchParams(window.location.search);

    const id = params.get("id");
    const quantity = Math.max(1, Number(params.get("quantity")) || 1);

    if (!id) {
        showValidation("No product selected for purchase.", "Product Missing", "error");
        return;
    }

    try {
        const response = await fetch(`${API}/product/${id}`);
        const result = await readJsonResponse(response);

        if (!response.ok) {
            throw new Error(result.message || "Product not found");
        }

        const product = result.data || result.product || result;

        purchaseUnitPrice = getNumericPrice(product.price);
        const hasStockField = product.quantity !== undefined || product.Quantity !== undefined;
        purchaseMaxStock = hasStockField ? getQuantity(product) : null;

        document.getElementById("product_title").value =
            product.product_title || "";

        document.getElementById("category").value =
            product.category || "";

        document.getElementById("brand").value =
            product.brand || "";

        const quantityInput = document.getElementById("quantity");
        quantityInput.value = quantity;

        if (purchaseMaxStock !== null && purchaseMaxStock > 0) {
            quantityInput.max = purchaseMaxStock;
        }

        updatePurchaseAmount();

        quantityInput.oninput = updatePurchaseAmount;
        quantityInput.onchange = () => {
            if (!Number.isInteger(Number(quantityInput.value)) || Number(quantityInput.value) < 1) {
                quantityInput.value = 1;
            }
            updatePurchaseAmount();
        };

        const imageInput = document.getElementById("image");
        imageInput.value = product.image || "";
        imageInput.dataset.image = product.image || "";

        const preview = document.getElementById("imagePreview");

        if (product.image) {
            preview.src = getImageUrl(product.image);
            preview.style.display = "block";
        }

        if (purchaseMaxStock !== null && purchaseMaxStock <= 0) {
            showValidation("This product is currently out of stock.", "Out of Stock", "error");
        }

    } catch (error) {
        console.error("Purchase details error:", error);

        showValidation(error.message, "Error", "error");
    }
}

document.addEventListener("DOMContentLoaded", () => {

    // Run only on Purchase page
    if (document.querySelector(".purchase-container")) {
        loadPurchaseDetails();
    }

});
function buyNow(product) {
    if (!product || !product._id) {
        showValidation("Product ID not found.", "Error", "error");
        return;
    }

    const params = new URLSearchParams({
        id: product._id,
        quantity: 1
    });

    window.location.href = `./Purchase.html?${params.toString()}`;
}
//order
// Get logged-in user's orders
// const getPurchaseData = async (req, res) => {
//     try {
//         const userId = req.user.id;

//         const display = await PurchaseModel.find({ userId })
//             .sort({ _id: -1 });

//         return res.status(200).json({
//             data: display
//         });

//     } catch (err) {
//         console.error("Error in get purchase:", err);

//         return res.status(500).json({
//             message: err.message
//         });
//     }
// };

// ============================================================
// MY ORDERS
// ============================================================
async function getOrders() {
    const ordersList = document.getElementById("ordersList");
    if (!ordersList) return;

    const token = localStorage.getItem("token");

    if (!token) {
        ordersList.innerHTML = "<p>Please login to view your orders.</p>";
        return;
    }

    ordersList.innerHTML = "<p>Loading your orders...</p>";

    try {
        console.log("API:", API);
        console.log("Token exists:", !!token);

        const response = await fetch(`${API}/getpurchase`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const responseText = await response.text();

        console.log("Requested URL:", response.url);
        console.log("Status:", response.status);
        console.log("Backend response:", responseText);

        if (!response.ok) {
            throw new Error(
                `HTTP ${response.status}: ${responseText}`
            );
        }

        const result = JSON.parse(responseText);
        const orders = result.data;

        if (!Array.isArray(orders) || orders.length === 0) {
            ordersList.innerHTML = "<h3>No orders found!</h3>";
            return;
        }

        ordersList.innerHTML = orders.map((order, index) => {
            const total =
                Number(order.price || 0) *
                Number(order.Quantity || 0);

            return `
    <div class="order-card">
        <div class="order-heading">
            <h3>Order #${index + 1}</h3>
            <span>Purchased</span>
        </div>

        <div class="order-product">
            <img src="${getImageUrl(order.product_image)}"
                 alt="${order.product_name || 'Product'}"
                 onerror="this.src='./logo/favicon.ico'">

            <div class="product-info">
                <h3>${order.product_name || "N/A"}</h3>
                <p>Category: ${order.Category || "N/A"}</p>
                <p>Brand: ${order.Brand || "N/A"}</p>
                <p>Quantity: ${order.Quantity || 0}</p>
                <p>Price: ${formatPrice(order.price)}</p>
                <p>Mode of Payment: ${order.mode_of_payment || "N/A"}</p>
            </div>
        </div>

        <div>
        <button
    class="cancel-order-btn"
    onclick="cancelOrder('${order._id}', this)"
    ${order.status === "Cancelled" ? "disabled" : ""}
>
    ${order.status === "Cancelled" ? "Cancelled" : "Cancel Order"}
</button>
        </div>

        <div class="order-footer">
            <h3>Total Amount: ${formatPrice(total)}</h3>
        </div>
    </div>
`;
        }).join("");

    } catch (error) {
        console.error("Get Orders Error:", error);
        ordersList.innerHTML = `<p>${error.message}</p>`;
    }
}
async function cancelOrder(orderId, button) {
    const token = localStorage.getItem("token");

    try {
        const response = await fetch(`${API}/purchase/${orderId}/cancel`, {
            method: "PATCH",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message);
        }

        button.innerText = "Cancelled";
        button.disabled = true;
        button.classList.add("cancelled");

    } catch (error) {
        alert(error.message);
    }
}
