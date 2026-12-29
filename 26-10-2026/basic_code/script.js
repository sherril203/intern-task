var validationCallback = null;
const productParams = new URLSearchParams(window.location.search);
const editId = productParams.get("id");
let allProducts = [];
let displayedProducts = [];
let wishlistItems = [];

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
    const quantity = Number(item.quantity ?? item.Quantity ?? 1);

    return Number.isInteger(quantity) && quantity >= 1
        ? quantity
        : 1;
}
async function updateCartQuantity(id, quantity) {
    const token = localStorage.getItem("token");

    if (!token) {
        throw new Error("Please login first.");
    }

    if (!Number.isInteger(Number(quantity)) || Number(quantity) < 1) {
        throw new Error("Quantity must be at least 1.");
    }

    const response = await fetch(`${API}/cart/${id}`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
            quantity: Number(quantity)
        })
    });

    return await readJsonResponse(response);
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

    console.table(products.map(product => ({
        title: product.product_title,
        description: product.description
    })));

    return products;
}

async function getCartProducts() {
    const token = localStorage.getItem("token");

    if (!token) return [];

    const response = await fetch(`${API}/cart`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    const result = await readJsonResponse(response);

    console.log("Cart API Response:", result);

    const products = Array.isArray(result)
        ? result
        : result.data || result.cart || result.items || result.products;

    return Array.isArray(products) ? products : [];
}
// ============================================================
// WISHLIST API FUNCTIONS
// ============================================================

async function getWishlistProducts() {
    const token = localStorage.getItem("token");

    if (!token) return [];

    const response = await fetch(`${API}/wishlist`, {
        method: "GET",
        headers: {
            Authorization: `Bearer ${token}`
        }
    });

    const result = await readJsonResponse(response);

    const wishlist = Array.isArray(result)
        ? result
        : result.data || result.wishlist || result.items || [];

    if (!Array.isArray(wishlist)) {
        throw new Error("Invalid wishlist response.");
    }

    return wishlist;
}
async function loadWishlistState() {
    if (!localStorage.getItem("token")) {
        wishlistItems = [];
        return;
    }

    try {
        wishlistItems = await getWishlistProducts();
    } catch (error) {
        console.error("Wishlist loading error:", error);
        wishlistItems = [];
    }
}

function getWishlistProductId(wishlistItem) {
    const product = wishlistItem.productId ||
        wishlistItem.product ||
        wishlistItem.product_id;

    return String(
        product?._id || product || ""
    );
}
async function addToWishlist(productId) {
    const token = localStorage.getItem("token");

    if (!token) {
        showValidation(
            "Please login to add products to wishlist.",
            "Login Required",
            "error"
        );
        return false;
    }

    try {
        const response = await fetch(`${API}/wishlist`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ productId })
        });

        const result = await readJsonResponse(response);

        showValidation(
            result.message || "Product added to wishlist!",
            "Wishlist",
            "success"
        );

        return true;

    } catch (error) {
        showValidation(
            error.message,
            "Wishlist Failed",
            "error"
        );

        return false;
    }
}
function updateProductWishlistButton(button, wishlistItem) {
    if (!button) return;

    const icon = button.querySelector("i");
    if (!icon) return;

    if (wishlistItem) {
        button.classList.add("active");
        button.dataset.wishlistId = wishlistItem._id;
        icon.className = "fa-solid fa-heart";
        button.setAttribute("aria-label", "Remove from wishlist");
        button.setAttribute("title", "Remove from wishlist");
    } else {
        button.classList.remove("active");
        delete button.dataset.wishlistId;
        icon.className = "fa-regular fa-heart";
        button.setAttribute("aria-label", "Add to wishlist");
        button.setAttribute("title", "Add to wishlist");
    }
}
async function toggleProductWishlist(product, button) {
    if (!localStorage.getItem("token")) {
        showValidation(
            "Please login to add products to wishlist.",
            "Login Required",
            "error"
        );
        return;
    }

    if (button.disabled) return;
    button.disabled = true;

    try {
        const existingItem = wishlistItems.find(item =>
            getWishlistProductId(item) === String(product._id)
        );

        if (existingItem) {
            await removeFromWishlist(existingItem._id);

            wishlistItems = wishlistItems.filter(
                item => item._id !== existingItem._id
            );

            updateProductWishlistButton(button, null);

            showValidation(
                "Product removed from wishlist.",
                "Wishlist Updated",
                "success"
            );

        } else {
            const added = await addToWishlist(product._id);

            if (added) {
                wishlistItems = await getWishlistProducts();

                const savedItem = wishlistItems.find(item =>
                    getWishlistProductId(item) === String(product._id)
                );

                updateProductWishlistButton(
                    button,
                    savedItem || null
                );
            }
        }

    } catch (error) {
        console.error("Product wishlist update error:", error);

        showValidation(
            error.message,
            "Wishlist Error",
            "error"
        );

    } finally {
        button.disabled = false;
    }
}
// ============================================================
// PRODUCT DETAILS WISHLIST
// ============================================================


async function initializeDetailWishlist(product) {
    const wishlistButton = document.getElementById("detailWishlist");

    if (!wishlistButton) return;

    wishlistButton.disabled = false;

    // Default state
   wishlistButton.classList.remove("active");

const wishlistIcon = wishlistButton.querySelector("i");

if (wishlistIcon) {
    wishlistIcon.className = "fa-regular fa-heart";
}

    // Attach click handler FIRST
    wishlistButton.onclick = async () => {

        const token = localStorage.getItem("token");

        // Login check
        if (!token) {
            showValidation(
                "Please login to use wishlist.",
                "Login Required",
                "error"
            );
            return;
        }

        wishlistButton.disabled = true;

        try {
            const wishlistId = wishlistButton.dataset.wishlistId;

            // REMOVE FROM WISHLIST
            if (wishlistId) {

                await removeFromWishlist(wishlistId);

         wishlistButton.classList.remove("active");
if (wishlistIcon) {
    wishlistIcon.className = "fa-regular fa-heart";
}

delete wishlistButton.dataset.wishlistId;
                showValidation(
                    "Product removed from wishlist.",
                    "Wishlist Updated",
                    "success"
                );

            } else {

                // ADD TO WISHLIST
                const added = await addToWishlist(product._id);

                if (added) {

                    wishlistButton.classList.add("active");

                    if (wishlistIcon) {
                        wishlistIcon.className = "fa-solid fa-heart";
                    }

                    // Get saved wishlist record ID
                    await initializeDetailWishlistState(
                        product,
                        wishlistButton
                    );

                    showValidation(
                        "Product added to wishlist.",
                        "Wishlist Updated",
                        "success"
                    );
                }
            }

        } catch (error) {

            showValidation(
                error.message,
                "Wishlist Error",
                "error"
            );

        } finally {
            wishlistButton.disabled = false;
        }
    };

    // Load existing wishlist only when logged in
    if (!localStorage.getItem("token")) return;

    try {
        const wishlist = await getWishlistProducts();

        const existingItem = wishlist.find(item => {
            const savedProductId =
                item.productId?._id || item.productId;

            return String(savedProductId) === String(product._id);
        });

        if (existingItem) {

           wishlistButton.classList.add("active");
if (wishlistIcon) {
    wishlistIcon.className = "fa-solid fa-heart";
}
wishlistButton.dataset.wishlistId = existingItem._id;
        }

    } catch (error) {
        console.error("Wishlist loading error:", error);
    }
}



async function initializeDetailWishlistState(product, button) {
    const wishlist = await getWishlistProducts();

    const existingItem = wishlist.find(item => {
        const savedProductId =
            item.productId?._id || item.productId;

        return String(savedProductId) === String(product._id);
    });

    if (existingItem) {
        button.dataset.wishlistId = existingItem._id;
    }
}

async function removeFromWishlist(wishlistId) {
    const token = localStorage.getItem("token");

    const response = await fetch(
        `${API}/wishlist/${wishlistId}`,
        {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    return await readJsonResponse(response);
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
    if (pageName === "productform.html" && editId) {
    loadProduct();
}
// My Orders page
if (pageName === "orders.html") {
    getOrders();
}
// My Wishlist page
if (pageName === "wishlist.html") {
    loadWishlistPage();
}
    // Checkout
  const checkoutButton = document.getElementById("checkoutBtn");

if (checkoutButton) {
    checkoutButton.addEventListener("click", proceedCartPurchase);
}
}


// ============================================================
// PRODUCT LIST - HOME AND PRODUCTS PAGE
// ============================================================

async function loadProducts(mode = "all") {

    const productList = document.getElementById("productList");
    const template = document.getElementById("productTemplate");

    const loading = document.getElementById("productLoading");
    const errorMessage = document.getElementById("productError");

    if (!productList || !template) return;

    if (loading) loading.hidden = false;
    if (errorMessage) errorMessage.hidden = true;

    productList.replaceChildren();

    try {

        allProducts = await getAllProducts();

        await loadWishlistState();

        displayedProducts = mode === "home"
            ? allProducts.slice(0, 4)
            : [...allProducts];

        displayProducts(displayedProducts);

    } catch (error) {

        console.error("Product loading error:", error);

        if (loading) loading.hidden = true;

        if (errorMessage) {
            errorMessage.hidden = false;
            errorMessage.textContent =
                "Unable to load products. Please try again.";
        }

    } finally {

        if (loading) loading.hidden = true;

    }
}


function displayProducts(products) {

    const productList = document.getElementById("productList");
    const template = document.getElementById("productTemplate");

    const resultCount = document.getElementById("productResultCount");
    const emptyMessage = document.getElementById("productEmpty");

    if (!productList || !template) return;

    productList.replaceChildren();

    if (resultCount) {
        resultCount.textContent = `${products.length} Products Found`;
    }

    if (emptyMessage) {
        emptyMessage.hidden = products.length > 0;
    }

    products.forEach(item => {

        const fragment = template.content.cloneNode(true);

        const productElement =
            fragment.querySelector(".dynamic-product");

        const wishlistButton =
            fragment.querySelector(".product-wishlist");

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

            image.addEventListener("click", () => {
                openProduct(item._id);
            });

            image.onerror = function () {
                this.style.display = "none";
            };

        }

        if (category) {
            category.textContent = item.category || "Uncategorized";
        }

        if (title) {

            title.textContent = item.product_title || "No title";

            title.addEventListener("click", () => {
                openProduct(item._id);
            });

        }

        if (price) {
            price.textContent = formatPrice(item.price);
        }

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

        if (wishlistButton) {

            const savedItem = wishlistItems.find(saved =>
                getWishlistProductId(saved) === String(item._id)
            );

            updateProductWishlistButton(
                wishlistButton,
                savedItem || null
            );

            wishlistButton.addEventListener("click", event => {

                event.preventDefault();
                event.stopPropagation();

                toggleProductWishlist(item, wishlistButton);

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
       const category = Array.isArray(item.category)
    ? item.category.join(",").toLowerCase()
    : String(item.category || "").toLowerCase();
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

    const loading = document.getElementById("cartLoading");
    const loginMessage = document.getElementById("cartLoginMessage");
    const emptyMessage = document.getElementById("cartEmptyMessage");
    const errorMessage = document.getElementById("cartErrorMessage");

    if (!productList || !template) return;

    const showMessage = (element) => {

        [loading, loginMessage, emptyMessage, errorMessage].forEach(item => {
            if (item) item.hidden = true;
        });

        if (element) element.hidden = false;
    };

    // Remove previously displayed cart items
    productList.querySelectorAll(".pw-cart-item").forEach(item => {
        item.remove();
    });

    if (!localStorage.getItem("token")) {
        showMessage(loginMessage);
        updateCartSummary([]);
        return;
    }

    showMessage(loading);

    try {

        const products = await getCartProducts();

        updateCartSummary(products);

        if (!products.length) {
            showMessage(emptyMessage);
            return;
        }

        showMessage(null);

        products.forEach(item => {

            const fragment = template.content.cloneNode(true);

            const image = fragment.querySelector(".pw-cart-item-image");
            const category = fragment.querySelector(".pw-cart-item-category");
            const title = fragment.querySelector(".pw-cart-item-title");
            const price = fragment.querySelector(".pw-cart-item-price");

            const quantityText = fragment.querySelector(".pw-cart-quantity-value");
            const minusButton = fragment.querySelector(".pw-cart-quantity-minus");
            const plusButton = fragment.querySelector(".pw-cart-quantity-plus");
            const removeButton = fragment.querySelector(".pw-cart-remove");

            const quantity = getCartQuantity(item);

            if (image) {
                image.src = getImageUrl(item.image);
                image.alt = item.product_title || "Product";

                image.onerror = function () {
                    this.style.display = "none";
                };
            }

            if (category) {
                category.textContent = item.category || "Uncategorized";
            }

            if (title) {
                title.textContent = item.product_title || "Product";
            }

            if (price) {
                price.textContent = formatPrice(
                    getNumericPrice(item.price) * quantity
                );
            }

            if (quantityText) {
                quantityText.textContent = quantity;
            }

            let currentQuantity = quantity;

            // Minus quantity
            if (minusButton) {

                minusButton.disabled = currentQuantity <= 1;

                minusButton.addEventListener("click", async () => {

                    if (currentQuantity <= 1) return;

                    const newQuantity = currentQuantity - 1;

                    minusButton.disabled = true;
                    plusButton.disabled = true;

                    try {

                        await updateCartQuantity(item._id, newQuantity);

                        currentQuantity = newQuantity;
                        item.quantity = newQuantity;

                        quantityText.textContent = currentQuantity;

                        price.textContent = formatPrice(
                            getNumericPrice(item.price) * currentQuantity
                        );

                        updateCartSummary(products);

                    } catch (error) {
                        alert(error.message);

                    } finally {

                        plusButton.disabled = false;
                        minusButton.disabled = currentQuantity <= 1;

                    }

                });
            }

            // Plus quantity
            if (plusButton) {

                plusButton.addEventListener("click", async () => {

                    const newQuantity = currentQuantity + 1;

                    minusButton.disabled = true;
                    plusButton.disabled = true;

                    try {

                        await updateCartQuantity(item._id, newQuantity);

                        currentQuantity = newQuantity;
                        item.quantity = newQuantity;

                        quantityText.textContent = currentQuantity;

                        price.textContent = formatPrice(
                            getNumericPrice(item.price) * currentQuantity
                        );

                        updateCartSummary(products);

                    } catch (error) {
                        alert(error.message);

                    } finally {

                        plusButton.disabled = false;
                        minusButton.disabled = currentQuantity <= 1;

                    }

                });
            }

            // Remove product
            if (removeButton) {
                removeButton.addEventListener("click", () => {
                    removeCartProduct(item);
                });
            }

            productList.appendChild(fragment);

        });

        await updateVisibleCartCount();

    } catch (error) {

        console.error("Cart loading error:", error);

        showMessage(errorMessage);

        if (errorMessage) {
            errorMessage.textContent = error.message;
        }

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

       localStorage.setItem("recentlyRemoved", JSON.stringify(removedProducts.slice(0, 2)));

        displayRemovedProducts();
        await refreshCartViews();
    } catch (error) {
        console.error("Remove cart error:", error);
       showValidation(error.message);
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

    const loginMessage = document.getElementById("sideCartLoginMessage");
    const emptyMessage = document.getElementById("sideCartEmptyMessage");
    const errorMessage = document.getElementById("sideCartErrorMessage");

    if (!aside || !container || !template || !itemsText || !totalText) return;

    const showMessage = (element) => {

        [loginMessage, emptyMessage, errorMessage].forEach(item => {
            if (item) item.hidden = true;
        });

        if (element) element.hidden = false;
    };

    // Remove previously displayed products
    container.querySelectorAll(".side-cart-product").forEach(item => {
        item.remove();
    });

    if (!localStorage.getItem("token")) {

        showMessage(loginMessage);

        itemsText.textContent = "0 items in your cart";
        totalText.textContent = formatPrice(0);

        if (cartCount) cartCount.textContent = "0";

        return;
    }

    try {

        const products = await getCartProducts();

        let subtotal = 0;
        let totalItems = 0;

        if (!products.length) {
            showMessage(emptyMessage);
        } else {
            showMessage(null);
        }

        products.forEach(item => {

            const quantity = getCartQuantity(item);

            const itemTotal =
                getNumericPrice(item.price) * quantity;

            subtotal += itemTotal;
            totalItems += quantity;

            const fragment = template.content.cloneNode(true);

            const image = fragment.querySelector(".side-product-image");
            const name = fragment.querySelector(".side-product-name");
            const price = fragment.querySelector(".side-product-price");

            const quantityText =
                fragment.querySelector(".side-product-quantity");

            const minusButton =
                fragment.querySelector(".quantity-minus");

            const plusButton =
                fragment.querySelector(".quantity-plus");

            const deleteButton =
                fragment.querySelector(".side-cart-delete");

            if (image) {
                image.src = getImageUrl(item.image);
                image.alt = item.product_title || "Product";
            }

            if (name) {
                name.textContent = item.product_title || "Product";
            }

            if (price) {
                price.textContent = formatPrice(itemTotal);
            }

            if (quantityText) {
                quantityText.textContent = quantity;
            }

            if (minusButton) {

                minusButton.disabled = quantity <= 1;

                minusButton.addEventListener("click", async () => {

                    if (quantity > 1) {
                        await updateCartQuantity(item._id, quantity - 1);
                        await refreshCartViews();
                    }

                });
            }

            if (plusButton) {

                plusButton.addEventListener("click", async () => {

                    await updateCartQuantity(item._id, quantity + 1);
                    await refreshCartViews();

                });
            }

            if (deleteButton) {
                deleteButton.addEventListener("click", () => {
                    removeCartProduct(item);
                });
            }

            container.appendChild(fragment);

        });

        itemsText.textContent = `${totalItems} items in your cart`;
        totalText.textContent = formatPrice(subtotal);

        if (cartCount) {
            cartCount.textContent = totalItems;
        }

    } catch (error) {

        console.error("Side cart error:", error);

        showMessage(errorMessage);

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
    const notFound = document.getElementById("productNotFound");

    if (details) {
        details.querySelectorAll(
            ":scope > img, :scope > .detail-info"
        ).forEach(element => {
            element.hidden = true;
        });
    }

    if (notFound) {
        notFound.hidden = false;
    }

    return;
}

        // Store product and reset quantity
        currentDetailProduct = product;
        selectedDetailQuantity = 1;

        const image = document.getElementById("detailImage");
        const title = document.getElementById("detailTitle");
        const description = document.getElementById("description");
        const category = document.getElementById("detailCategory");
        const originalPrice = document.getElementById("detailOriginalPrice");
        const quantity = document.getElementById("detailQuantity");

        const minusButton = document.getElementById("detailMinus");
        const plusButton = document.getElementById("detailPlus");

        const cartButton = document.getElementById("detailCart");
        const buyButton = document.getElementById("detailBuy");
        const wishlistButton = document.getElementById("detailWishlist");

        // Display product details
        if (image) {
            image.src = getImageUrl(product.image);
            image.alt = product.product_title || "Product";
        }

        if (title) {
            title.textContent = product.product_title || "No title";
        }
       if (description) {
    description.textContent =
        product.Description || product.description || "No description available";
}

        if (category) {
            category.textContent = product.category || "N/A";
        }
// Display related products
displayRelatedProducts(product, products);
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

// Wishlist
if (wishlistButton) {
    initializeDetailWishlist(product);
}
    } catch (error) {
        console.error("Product details error:", error);
    }
}


// ============================================================
// AUTHENTICATION - SIGNUP, LOGIN, LOGOUT
// ============================================================

async function login(event) {
    event.preventDefault();

    const email = document.getElementById("loginEmail")?.value.trim();
    const password = document.getElementById("loginPassword")?.value;

    if (!email || !password) {
        showValidation(
            "Please enter email and password.",
            "Required Fields",
            "error"
        );
        return;
    }

    try {
        const response = await fetch(`${API}/userLogin`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const result = await readJsonResponse(response);
        const data = result.data || result;

        const account =
            data.User ||
            data.user ||
            data.userData ||
            data.account ||
            {};

        const token = data.token || result.token;

        if (!token) {
            throw new Error("Login response is missing token.");
        }

        localStorage.setItem("token", token);
        localStorage.setItem("role", "user");
        localStorage.setItem(
            "username",
            account.username || account.name || ""
        );
        localStorage.setItem("email", account.email || email);

        showValidation(
            "Login successful!",
            "Welcome",
            "success",
            () => {
                window.location.href = "./index.html";
            }
        );

    } catch (error) {
        console.error("User Login Error:", error);

        showValidation(
            error.message || "Login failed.",
            "Login Failed",
            "error"
        );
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
        "description",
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
             ["description", product.description],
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
    const template = document.getElementById("removedProductTemplate");
    const emptyMessage = document.getElementById("removedEmptyMessage");

    if (!container || !template || !emptyMessage) return;

    let removedProducts = [];

    try {
        removedProducts = JSON.parse(
            localStorage.getItem("recentlyRemoved") || "[]"
        );

        if (!Array.isArray(removedProducts)) {
            removedProducts = [];
        }
    } catch {
        removedProducts = [];
    }

    container.querySelectorAll(".removed-item").forEach(item => item.remove());

    if (!removedProducts.length) {
        emptyMessage.hidden = false;
        return;
    }

    emptyMessage.hidden = true;

    removedProducts.slice(0, 2).forEach(product => {
        const clone = template.content.cloneNode(true);

        const image = clone.querySelector(".removed-image");
        image.src = getImageUrl(product.image);
        image.alt = product.product_title || "Product";

        clone.querySelector(".removed-title").textContent =
            product.product_title || "Product";

        clone.querySelector(".removed-description").textContent =
            product.description || "Description";

        clone.querySelector(".removed-price").textContent =
            formatPrice(product.price);

        container.appendChild(clone);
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
  const iconElement = icon.querySelector("i");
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

    const iconClass =
        type === "success"
            ? "fa-solid fa-circle-check"
            : type === "error"
                ? "fa-solid fa-circle-xmark"
                : "fa-solid fa-circle-exclamation";

    if (iconElement) {
        iconElement.className = iconClass;
    } else {
        const newIcon = document.createElement("i");
        newIcon.className = iconClass;
        icon.replaceChildren(newIcon);
    }

    if (type === "success") {
        icon.style.background = "#dcfce7";
        icon.style.color = "#16a34a";
    } else if (type === "error") {
        icon.style.background = "#fee2e2";
        icon.style.color = "#dc2626";
    } else {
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

    const submitBtn = document.getElementById("submitBtn");

    try {
        const token = localStorage.getItem("token");

        if (!token) {
            showValidation("Please login first.", "Login Required", "error");
            return;
        }

        // Get form elements safely
        const getValue = (id) => {
            const element = document.getElementById(id);

            if (!element) {
                throw new Error(`HTML element #${id} not found.`);
            }

            return element.value.trim();
        };

        const quantity = Number(getValue("quantity"));
        const price = Number(getValue("price"));

        if (!Number.isInteger(quantity) || quantity <= 0) {
            showValidation("Please enter a valid quantity.", "Invalid Quantity", "error");
            return;
        }

        if (purchaseMaxStock !== null && quantity > purchaseMaxStock) {
            showValidation(
                `Only ${purchaseMaxStock} item(s) available in stock.`,
                "Stock Limit Exceeded",
                "error"
            );
            return;
        }

        if (purchaseMaxStock !== null && purchaseMaxStock <= 0) {
            showValidation("This product is out of stock.", "Out of Stock", "error");
            return;
        }

        if (!Number.isFinite(price) || price <= 0) {
            showValidation("Please enter a valid price.", "Invalid Price", "error");
            return;
        }

        const imageElement = document.getElementById("image");

        if (!imageElement) {
            throw new Error("Product image element not found.");
        }

        const fields = {
            product_image:
                imageElement.dataset.image ||
                (imageElement.type !== "file" ? imageElement.value : "") ||
                "",

            product_name: getValue("product_title"),
            Category: getValue("category"),
            Brand: getValue("brand"),
            Quantity: quantity,
            price: Number(purchaseUnitPrice || price),
            customer_name: getValue("name"),
            email: getValue("email"),
            phone_no: getValue("phone_number"),
            address: getValue("address"),
            mode_of_payment: getValue("paymentMode")
        };

        // Required field validation
        for (const [key, value] of Object.entries(fields)) {
            if (value === "" || value === null || value === undefined) {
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

        // Start processing only after validation
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = "Processing...";
        }

        console.log("Sending purchase request:", fields);

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000);

        let response;

        try {
            response = await fetch(`${API}/purchase`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(fields),
                signal: controller.signal
            });
        } finally {
            clearTimeout(timeoutId);
        }

        const result = await response.json();

        console.log("Purchase response:", response.status, result);

        if (!response.ok) {
            throw new Error(result.message || "Purchase failed.");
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

        const message = error.name === "AbortError"
            ? "Purchase request timed out. Please check your orders before trying again."
            : error.message || "Unable to complete purchase.";

        showValidation(message, "Purchase Failed", "error");

    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Purchase";
        }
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

        // Product price and stock
        purchaseUnitPrice = getNumericPrice(product.price);

        const hasStockField =
            product.quantity !== undefined ||
            product.Quantity !== undefined;

        purchaseMaxStock = hasStockField ? getQuantity(product) : null;

        // Product details
        const productTitle = document.getElementById("product_title");
        const category = document.getElementById("category");
        const brand = document.getElementById("brand");

        if (productTitle) {
            productTitle.value = product.product_title || "";
        }

        if (category) {
            category.value = product.category || product.Category || "";
        }

        if (brand) {
            brand.value = product.brand || product.Brand || "";
        }

        // Quantity
       const quantityInput = document.getElementById("quantity");

if (!quantityInput) {
    throw new Error("Quantity input not found in Purchase.html");
}
        if (quantityInput) {
            quantityInput.value = quantity;

            if (purchaseMaxStock !== null && purchaseMaxStock > 0) {
                quantityInput.max = purchaseMaxStock;

                if (quantity > purchaseMaxStock) {
                    quantityInput.value = purchaseMaxStock;
                }
            }

            quantityInput.oninput = updatePurchaseAmount;

            quantityInput.onchange = () => {
                if (
                    !Number.isInteger(Number(quantityInput.value)) ||
                    Number(quantityInput.value) < 1
                ) {
                    quantityInput.value = 1;
                }

                if (
                    purchaseMaxStock !== null &&
                    purchaseMaxStock > 0 &&
                    Number(quantityInput.value) > purchaseMaxStock
                ) {
                    quantityInput.value = purchaseMaxStock;
                }

                updatePurchaseAmount();
            };
        }

        // Update total amount
        updatePurchaseAmount();

        // Product image
        const imageInput = document.getElementById("image");

        if (imageInput) {
            imageInput.value = product.image || "";
            imageInput.dataset.image = product.image || "";
        }

        const preview = document.getElementById("imagePreview");

        if (preview && product.image) {
            preview.src = getImageUrl(product.image);
            preview.style.display = "block";
        }

        // Stock validation
        if (purchaseMaxStock !== null && purchaseMaxStock <= 0) {
            showValidation(
                "This product is currently out of stock.",
                "Out of Stock",
                "error"
            );
        }

    } catch (error) {
        console.error("Purchase details error:", error);

        showValidation(
            error.message || "Unable to load product details.",
            "Error",
            "error"
        );
    }
}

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
// ============================================================
// MY ORDERS
// ============================================================


async function getOrders() {

    const ordersList = document.getElementById("ordersList");

    const orderTemplate = document.getElementById("orderCardTemplate");
    const productTemplate = document.getElementById("orderProductTemplate");

    const loading = document.getElementById("ordersLoading");
    const loginMessage = document.getElementById("ordersLoginMessage");
    const emptyMessage = document.getElementById("ordersEmptyMessage");
    const errorMessage = document.getElementById("ordersErrorMessage");

    if (!ordersList || !orderTemplate || !productTemplate) return;

    // Show messages
    const showMessage = (element) => {

        [loading, loginMessage, emptyMessage, errorMessage].forEach(item => {
            if (item) item.hidden = true;
        });

        if (element) element.hidden = false;
    };

    // Clear previous orders
    ordersList.querySelectorAll(".order-card").forEach(card => card.remove());

    const token = localStorage.getItem("token");

    if (!token) {
        showMessage(loginMessage);
        return;
    }

    showMessage(loading);

    try {

        const response = await fetch(`${API}/getpurchase`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await readJsonResponse(response);

        console.log("Orders API Response:", result);

        if (!response.ok) {
            throw new Error(result.message || "Failed to load orders");
        }

        // Get orders from API response
        const orders = Array.isArray(result)
            ? result
            : Array.isArray(result.data)
                ? result.data
                : Array.isArray(result.orders)
                    ? result.orders
                    : [];

        if (orders.length === 0) {
            showMessage(emptyMessage);
            return;
        }

        // Group products by orderId
        const groupedOrders = {};

        orders.forEach(order => {

            const groupKey = order.orderId || order._id;

            if (!groupedOrders[groupKey]) {

                groupedOrders[groupKey] = {
                    orderId: groupKey,
                    items: [],
                    status: order.status || "Purchased"
                };
            }

            groupedOrders[groupKey].items.push(order);

        });

        showMessage(null);

        const orderGroups = Object.values(groupedOrders);

        orderGroups.forEach((group, index) => {

            const fragment = orderTemplate.content.cloneNode(true);

            const card = fragment.querySelector(".order-card");

            const heading = card.querySelector(".order-number");
            const status = card.querySelector(".order-status");
            const productsContainer = card.querySelector(".order-products");
            const cancelButton = card.querySelector(".cancel-order-btn");
            const totalElement = card.querySelector(".order-total");

            const isCancelled =
                String(group.status).toLowerCase() === "cancelled";

            // Order heading
            heading.textContent = `Order #${index + 1}`;

            status.textContent = group.status;

            status.classList.add(
                isCancelled ? "cancelled-status" : "purchased-status"
            );

            let total = 0;

            // Display products
            group.items.forEach(order => {

                const productFragment = productTemplate.content.cloneNode(true);

                const productCard =
                    productFragment.querySelector(".order-product");

                const image = productCard.querySelector("img");

                // Product name - check multiple possible field names
                const productName =
                    order.product_name ||
                    order.product_title ||
                    order.ProductName ||
                    order.name ||
                    order.product?.product_name ||
                    order.product?.product_title ||
                    "N/A";

                const productImage =
                    order.product_image ||
                    order.image ||
                    order.product?.image ||
                    "";

                const category =
                    order.Category ||
                    order.category ||
                    "N/A";

                const brand =
                    order.Brand ||
                    order.brand ||
                    "N/A";

                const quantity =
                    Number(order.Quantity ?? order.quantity ?? 0);

                const price =
                    Number(order.price ?? order.product_price ?? 0);

                // Product image
                image.src = productImage
                    ? getImageUrl(productImage)
                    : "./logo/favicon.ico";

                image.alt = productName;

                image.addEventListener("error", () => {
                    image.src = "./logo/favicon.ico";
                }, { once: true });

                // Product name
                productCard.querySelector(".order-product-name").textContent =
                    productName;

                // Category
                productCard.querySelector(".order-product-category").textContent =
                    `Category: ${category}`;

                // Brand
                productCard.querySelector(".order-product-brand").textContent =
                    `Brand: ${brand}`;

                // Quantity
                productCard.querySelector(".order-product-quantity").textContent =
                    `Quantity: ${quantity}`;

                // Price
                productCard.querySelector(".order-product-price").textContent =
                    `Price: ${formatPrice(price)}`;

                // Payment method
                productCard.querySelector(".order-product-payment").textContent =
                    `Mode of Payment: ${order.mode_of_payment || "N/A"}`;

                productsContainer.appendChild(productFragment);

                total += price * quantity;

            });

            // Cancel order button
            cancelButton.textContent =
                isCancelled ? "Cancelled" : "Cancel Order";

            cancelButton.disabled = isCancelled;

            if (!isCancelled) {
                cancelButton.addEventListener("click", () => {
                    cancelOrder(group.items[0]._id, cancelButton);
                });
            }

            // Total amount
            totalElement.textContent =
                `Total Amount: ${formatPrice(total)}`;

            ordersList.appendChild(fragment);

        });

    } catch (error) {

        console.error("Get Orders Error:", error);

        showMessage(errorMessage);

        if (errorMessage) {
            errorMessage.textContent =
                error.message || "Unable to load your orders.";
        }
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

        const result = await readJsonResponse(response);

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
//purchase multiple product
// Cart Purchase
function proceedCartPurchase() {
    if (!localStorage.getItem("token")) {
        showValidation("Please login first.", "Login Required", "error");
        return;
    }

    window.location.href = "./Purchase.html?type=cart";
}
// Store cart products for checkout
let cartPurchaseItems = [];

function handlePurchaseSubmit(event) {
    const params = new URLSearchParams(window.location.search);

    if (params.get("type") === "cart") {
        postCartPurchase(event);
    } else {
        postpurchase(event);
    }
}

async function loadCartPurchaseDetails() {
    const container = document.getElementById("cartPurchaseProducts");
    const totalInput = document.getElementById("cartPurchaseTotal");
    const submitBtn = document.getElementById("submitBtn");

    const loadingMessage = document.getElementById("cartPurchaseLoading");
    const emptyMessage = document.getElementById("cartPurchaseEmpty");
    const errorMessage = document.getElementById("cartPurchaseError");

    const template = document.getElementById("cartPurchaseProductTemplate");

    if (!container || !totalInput || !template) return;

    loadingMessage.hidden = false;
    emptyMessage.hidden = true;
    errorMessage.hidden = true;

    container.querySelectorAll(".cart-purchase-item").forEach(item => item.remove());

    try {
        cartPurchaseItems = await getCartProducts();

        loadingMessage.hidden = true;

        if (!cartPurchaseItems.length) {
            emptyMessage.hidden = false;
            totalInput.value = formatPrice(0);

            if (submitBtn) submitBtn.disabled = true;
            return;
        }

        let total = 0;

        cartPurchaseItems.forEach(item => {
            const quantity = getCartQuantity(item);
            const unitPrice = getNumericPrice(item.price);
            const itemTotal = unitPrice * quantity;

            total += itemTotal;

            const clone = template.content.cloneNode(true);

            const image = clone.querySelector(".cart-purchase-image");
            image.src = getImageUrl(item.image);
            image.alt = item.product_title || "Product";

            image.onerror = function () {
                this.style.display = "none";
            };

            clone.querySelector(".cart-purchase-title").textContent =
                item.product_title || "Product";

            clone.querySelector(".cart-purchase-category").textContent =
                `Category: ${item.category || "N/A"}`;

            clone.querySelector(".cart-purchase-brand").textContent =
                `Brand: ${item.brand || "N/A"}`;

            clone.querySelector(".cart-purchase-quantity").textContent =
                `Quantity: ${quantity}`;

            clone.querySelector(".cart-purchase-price").textContent =
                `Price: ${formatPrice(unitPrice)}`;

            clone.querySelector(".cart-purchase-subtotal").textContent =
                `Subtotal: ${formatPrice(itemTotal)}`;

            container.appendChild(clone);
        });

        totalInput.value = formatPrice(total);

        if (submitBtn) submitBtn.disabled = false;

    } catch (error) {
        console.error("Cart purchase loading error:", error);

        loadingMessage.hidden = true;
        errorMessage.textContent = error.message || "Unable to load cart products.";
        errorMessage.hidden = false;
    }
}

async function postCartPurchase(event) {
    event.preventDefault();

    const token = localStorage.getItem("token");

    if (!token) {
        showValidation("Please login first.", "Login Required", "error");
        return;
    }

    if (!cartPurchaseItems.length) {
        showValidation("Your cart is empty!", "Empty Cart", "error");
        return;
    }

    const customer = {
        customer_name: document.getElementById("name").value.trim(),
        email: document.getElementById("email").value.trim(),
        phone_no: document.getElementById("phone_number").value.trim(),
        address: document.getElementById("address").value.trim(),
        mode_of_payment: document.getElementById("paymentMode").value
    };

    if (Object.values(customer).some(value => !value)) {
        showValidation("Please fill all customer details.", "Required Fields", "error");
        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(customer.email)) {
        showValidation("Please enter a valid email.", "Invalid Email", "error");
        return;
    }

    if (!/^\d{10}$/.test(customer.phone_no)) {
        showValidation("Please enter a valid 10-digit phone number.", "Invalid Phone", "error");
        return;
    }
const purchaseData = {
    products: cartPurchaseItems.map(item => ({
        product_image: item.image || item.product_image || "",
        product_name: item.product_title || item.product_name || "",
        Category: item.category || item.Category || "",
        Brand: item.brand || item.Brand || "",
        Quantity: getCartQuantity(item),
        price: getNumericPrice(item.price)
    })),
    ...customer
};

console.log("Purchase Payload:", purchaseData);

    const submitBtn = document.getElementById("submitBtn");

    try {
        submitBtn.disabled = true;
        submitBtn.textContent = "Processing...";

        // One API request for the complete cart
        const response = await fetch(`${API}/purchase`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(purchaseData)
        });

        const result = await readJsonResponse(response);

        // Delete cart items only after purchase succeeds
        for (const item of cartPurchaseItems) {
            const deleteResponse = await fetch(`${API}/cart/${item._id}`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            await readJsonResponse(deleteResponse);
        }

        cartPurchaseItems = [];

        showValidation(
            result.message || "All cart products purchased successfully!",
            "Purchase Successful",
            "success",
            () => {
                window.location.href = "./orders.html";
            }
        );

    } catch (error) {
        console.error("Cart Purchase Error:", error);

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


document.addEventListener("DOMContentLoaded", () => {
    if (!document.querySelector(".purchase-container")) return;

    const params = new URLSearchParams(window.location.search);
    const isCartPurchase = params.get("type") === "cart";

    const singleSection = document.getElementById("singleProductSection");
    const cartSection = document.getElementById("cartPurchaseSection");

    if (singleSection) {
        singleSection.style.display = isCartPurchase ? "none" : "block";
    }

    if (cartSection) {
        cartSection.style.display = isCartPurchase ? "block" : "none";
    }

    if (isCartPurchase) {
        loadCartPurchaseDetails();
    } else {
        loadPurchaseDetails();
    }
});



async function signup(event) {
    event.preventDefault();

    try {
        const name = document.getElementById("signupName")?.value.trim();
        const email = document.getElementById("signupEmail")?.value.trim();
        const password = document.getElementById("signupPassword")?.value;

        if (!name || !email || !password) {
            showValidation(
                "Please fill all fields.",
                "Required Fields",
                "error"
            );
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
            showValidation(
                "Please enter a valid email.",
                "Invalid Email",
                "error"
            );
            return;
        }

        const response = await fetch(`${API}/userRegister`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: name,
                email,
                password
            })
        });

        const result = await readJsonResponse(response);

        showValidation(
            result.message || "Registration successful!",
            "Signup Successful",
            "success",
            () => {
                document.getElementById("signupForm")?.reset();

                document.getElementById("authBox")
                    ?.classList.remove("show-signup");
            }
        );

    } catch (error) {
        console.error("User Signup Error:", error);

        showValidation(
            error.message || "Unable to connect to server.",
            "Signup Failed",
            "error"
        );
    }
}


function showSignup(event) {
    event.preventDefault();

    document.getElementById("authBox")
        ?.classList.add("show-signup");
}

function showLogin(event) {
    event.preventDefault();

    document.getElementById("authBox")
        ?.classList.remove("show-signup");
}
async function loadWishlistPage() {

    const wishlistList = document.getElementById("wishlistList");
    const wishlistCount = document.getElementById("wishlistCount");

    const template = document.getElementById("wishlistProductTemplate");

    const loading = document.getElementById("wishlistLoading");
    const loginMessage = document.getElementById("wishlistLoginMessage");
    const emptyMessage = document.getElementById("wishlistEmptyMessage");
    const errorMessage = document.getElementById("wishlistErrorMessage");

    if (!wishlistList || !template) return;

    const showMessage = (element) => {
        [loading, loginMessage, emptyMessage, errorMessage].forEach(item => {
            if (item) item.hidden = true;
        });

        if (element) element.hidden = false;
    };

    wishlistList.querySelectorAll(".wishlist-card").forEach(card => card.remove());

    const token = localStorage.getItem("token");

    if (!token) {

        if (wishlistCount) wishlistCount.textContent = "0 Items";

        showMessage(loginMessage);
        return;
    }

    try {

        showMessage(loading);

        const response = await fetch(`${API}/wishlist`, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await readJsonResponse(response);

        if (!response.ok) {
            throw new Error(result.message || "Unable to load wishlist");
        }

        const wishlist = (result.data || []).filter(
            item => item && item.productId
        );

        if (wishlistCount) {
            wishlistCount.textContent =
                `${wishlist.length} ${wishlist.length === 1 ? "Item" : "Items"}`;
        }

        if (wishlist.length === 0) {
            showMessage(emptyMessage);
            return;
        }

        showMessage(null);

        wishlist.forEach(item => {

            const product = item.productId;

            const image = product.product_image || product.image;
            const name = product.product_name || product.product_title || "Product";
            const category = product.Category || product.category || "Uncategorized";
            const price = product.product_price ?? product.price;
            const originalPrice = product.original_price;

            const fragment = template.content.cloneNode(true);

            const card = fragment.querySelector(".wishlist-card");

            const productImage = card.querySelector(".product-image");
            const title = card.querySelector(".title");

            productImage.src = getImageUrl(image);
            productImage.alt = name;

            title.textContent = name;

            card.querySelector(".category").textContent = category;
            card.querySelector(".price").textContent = formatPrice(price);

            card.querySelector(".original-price").textContent =
                getNumericPrice(originalPrice) > getNumericPrice(price)
                    ? formatPrice(originalPrice)
                    : "";

            const openDetails = () => openProduct(product._id);

            productImage.addEventListener("click", openDetails);
            title.addEventListener("click", openDetails);

            card.querySelector(".wishlist-heart").addEventListener("click", () => {
                removeWishlistItem(item._id);
            });

            card.querySelector(".cart").addEventListener("click", async () => {

                await addProductToCart({
                    ...product,
                    image: image,
                    category: category,
                    product_title: name,
                    price: price,
                    quantity: 1
                });

            });

            card.querySelector(".buy").addEventListener("click", () => {
                buyNow(product);
            });

            wishlistList.appendChild(fragment);

        });

    } catch (error) {

        console.error("Wishlist loading error:", error);

        if (wishlistCount) wishlistCount.textContent = "0 Items";

        showMessage(errorMessage);
    }
}

async function removeWishlistItem(wishlistId) {
    const token = localStorage.getItem("token");

    try {
        const response = await fetch(`${API}/wishlist/${wishlistId}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await readJsonResponse(response);

        showValidation(
            result.message || "Product removed from wishlist",
            "Wishlist",
            "success"
        );

        loadWishlistPage();

    } catch (error) {
        showValidation(error.message, "Error", "error");
    }
}
//related 
function displayRelatedProducts(currentProduct, allProducts) {

    const container = document.getElementById("relatedProducts");
    const template = document.getElementById("relatedProductTemplate");
    const emptyMessage = document.getElementById("relatedProductsEmpty");

    if (!container || !template) return;

    container.replaceChildren();

    const currentCategory = String(currentProduct.category || "")
        .trim()
        .toLowerCase();

    const relatedProducts = allProducts.filter(item => {

        const itemCategory = String(item.category || "")
            .trim()
            .toLowerCase();

        return (
            String(item._id) !== String(currentProduct._id) &&
            itemCategory === currentCategory
        );

    }).slice(0, 4);

    console.log("Current Product Category:", currentCategory);
    console.log("Related Products:", relatedProducts);

    if (emptyMessage) {
        emptyMessage.hidden = relatedProducts.length > 0;
    }

    relatedProducts.forEach(product => {

        const fragment = template.content.cloneNode(true);

        const card = fragment.querySelector(".dynamic-product");

        const image = card.querySelector(".product-image");
        const title = card.querySelector(".title");
        const category = card.querySelector(".category");
        const price = card.querySelector(".price");
        const originalPrice = card.querySelector(".original-price");

        image.src = getImageUrl(product.image);
        image.alt = product.product_title || "Product";

        image.onerror = function () {
            this.style.display = "none";
        };

        title.textContent = product.product_title || "Product";
        category.textContent = product.category || "Uncategorized";

        price.textContent = formatPrice(product.price);

        const original = getNumericPrice(product.original_price);
        const current = getNumericPrice(product.price);

        if (original > current) {
            originalPrice.textContent = formatPrice(product.original_price);
        } else {
            originalPrice.style.display = "none";
        }

        const openDetails = () => {
            openProduct(product._id);
        };

        image.addEventListener("click", openDetails);
        title.addEventListener("click", openDetails);

        card.querySelector(".cart").addEventListener("click", () => {

            if (getQuantity(product) <= 0) {
                showValidation("Product is out of stock.", "Out of Stock", "error");
                return;
            }

            addProductToCart({
                ...product,
                quantity: 1
            });

        });

        card.querySelector(".buy").addEventListener("click", () => {

            if (getQuantity(product) <= 0) {
                showValidation("Product is out of stock.", "Out of Stock", "error");
                return;
            }

            buyNow(product);

        });

        container.appendChild(fragment);

    });
}
// Dark Mode and Light Mode
document.addEventListener("DOMContentLoaded", () => {

    const savedTheme = localStorage.getItem("pw-theme") || "light";
    document.documentElement.setAttribute("data-theme", savedTheme);

    const themeToggle = document.getElementById("themeToggle");
    if (!themeToggle) return;

    updateThemeIcon(savedTheme);

    themeToggle.addEventListener("click", () => {

        const currentTheme =
            document.documentElement.getAttribute("data-theme");

        const newTheme =
            currentTheme === "dark" ? "light" : "dark";

        document.documentElement.setAttribute("data-theme", newTheme);

        localStorage.setItem("pw-theme", newTheme);

        updateThemeIcon(newTheme);

    });

    function updateThemeIcon(theme) {
        const iconClass = theme === "dark" ? "fa-solid fa-sun" : "fa-solid fa-moon";
        const iconEl = themeToggle.querySelector("i");
        const labelEl = themeToggle.querySelector("span");

        if (iconEl) {
            iconEl.className = iconClass;
        } else {
            const newIcon = document.createElement("i");
            newIcon.className = iconClass;
            themeToggle.replaceChildren(newIcon);
        }

        if (labelEl) {
            labelEl.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
        }
    }

});