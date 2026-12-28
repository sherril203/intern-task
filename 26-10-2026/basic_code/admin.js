async function adminLogin(event) {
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
        const response = await fetch(`${API}/adminLogin`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const result = await readJsonResponse(response);
        const data = result.data || result;

        const admin = data.admin || data.Admin;
        const token = data.token || result.token;

        if (!token || !admin) {
            throw new Error("Invalid admin login response.");
        }

        localStorage.setItem("token", token);
        localStorage.setItem("role", "admin");
        localStorage.setItem("username", admin.username || "");
        localStorage.setItem("email", admin.email || email);

        showValidation(
            "Admin login successful!",
            "Welcome Admin",
            "success",
            () => {
                window.location.href = "./Admin.html";
            }
        );

    } catch (error) {
        console.error("Admin Login Error:", error);

        showValidation(
            error.message || "Admin login failed.",
            "Login Failed",
            "error"
        );
    }
}

function adminLogout(event) {
    if (event) event.preventDefault();

    ["token", "role", "username", "email", "admin", "user"].forEach(key => {
        localStorage.removeItem(key);
    });

    window.location.replace("./AdminLogin.html");
}

function openAdmin() {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    window.location.href = token && role === "admin"
        ? "./Admin.html"
        : "./AdminLogin.html";
}
async function get() {
    const productList = document.getElementById("adminProductList");
    const template = document.getElementById("adminProductTemplate");

    if (!productList || !template) return;

    try {
        const products = await getAllProducts();

        productList.replaceChildren();

        const productCount = document.getElementById("productCount");
        const categoryCount = document.getElementById("categoryCount");
        const availableCount = document.getElementById("availableCount");
        const lowStockCount = document.getElementById("lowStockCount");
        const outOfStockCount = document.getElementById("outOfStockCount");

        if (productCount) productCount.textContent = products.length;

        const categories = [...new Set(
            products.map(item =>
                String(item.category || "").trim().toLowerCase()
            ).filter(Boolean)
        )];

        if (categoryCount) categoryCount.textContent = categories.length;

        const available = products.filter(item =>
            getStockStatus(getQuantity(item)) === "available"
        ).length;

        const lowStock = products.filter(item =>
            getStockStatus(getQuantity(item)) === "low stock"
        ).length;

        const outOfStock = products.filter(item =>
            getStockStatus(getQuantity(item)) === "out of stock"
        ).length;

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
                if (item.image) {
                    img.src = getImageUrl(item.image);
                }

                img.alt = item.product_title || "Product";
            }

            if (name) name.textContent = item.product_title || "";
            if (category) category.textContent = item.category || "";
            if (price) price.textContent = formatPrice(item.price);

            const quantity = getQuantity(item);
            const status = getStockStatus(quantity);

            if (quantityElement) {
                quantityElement.textContent = quantity;
            }

            if (statusElement) {
                statusElement.textContent = status;

                statusElement.classList.remove(
                    "stock-available",
                    "stock-low",
                    "stock-out"
                );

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
                editButton.addEventListener("click", () => {
                    editProduct(item._id);
                });
            }

            if (deleteButton) {
                deleteButton.type = "button";

                deleteButton.addEventListener("click", event => {
                    event.preventDefault();
                    deleted(item._id);
                });
            }

            productList.appendChild(fragment);
        });

        updateDashboardCharts(products);

    } catch (error) {
        console.error("Admin products error:", error);
        productList.textContent = "Unable to load products.";
    }
}


// EDIT PRODUCT
function editProduct(id) {
    window.location.href =
        `./productForm.html?id=${encodeURIComponent(id)}`;
}


// DELETE PRODUCT
async function deleted(id) {
    const token = localStorage.getItem("token");

    if (!token) {
        showValidation("Please login first.", "Login Required", "error");
        return;
    }

    showValidation(
        "Are you sure you want to delete this product?",
        "Confirm Delete",
        "warning",
        async () => {
            try {
                const response = await fetch(`${API}/deletedata/${id}`, {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                });

                const result = await readJsonResponse(response);

                if (!response.ok) {
                    throw new Error(result.message || "Delete failed");
                }

                await get();

                showValidation(
                    result.message || "Product deleted successfully!",
                    "Product Deleted",
                    "success"
                );

            } catch (error) {
                console.error("Delete error:", error);

                showValidation(
                    error.message || "Unable to delete product.",
                    "Delete Failed",
                    "error"
                );
            }
        }
    );
}


// DASHBOARD CHARTS
let stockChartInstance = null;
let categoryChartInstance = null;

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
        const category =
            String(item.category || "Uncategorized").trim() ||
            "Uncategorized";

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
                        labels: {
                            padding: 20,
                            usePointStyle: true
                        }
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
                plugins: {
                    legend: { display: false }
                },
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


// STOCK COLORS
function colorStockStatuses() {
    document.querySelectorAll(".admin-product-status").forEach(element => {
        const value = element.textContent.trim().toLowerCase();

        element.classList.remove(
            "stock-available",
            "stock-low",
            "stock-out"
        );

        if (value.includes("out of stock")) {
            element.classList.add("stock-out");
        } else if (value.includes("low stock")) {
            element.classList.add("stock-low");
        } else if (value.includes("available")) {
            element.classList.add("stock-available");
        }
    });
}

function initializeDashboardObservers() {
    const productList = document.getElementById("adminProductList");

    if (!productList) return;

    const observer = new MutationObserver(colorStockStatuses);

    observer.observe(productList, {
        childList: true,
        subtree: true,
        characterData: true
    });

    colorStockStatuses();
}


// EDIT PRODUCT DETAILS
const currentEditId = new URLSearchParams(
    window.location.search
).get("id");

async function loadProduct() {
    if (!currentEditId) return;

    try {
        const response = await fetch(`${API}/product/${currentEditId}`);
        const result = await readJsonResponse(response);

        if (!response.ok) {
            throw new Error(result.message || "Unable to load product");
        }

        const product = result.data || result.product || result;

        document.getElementById("product_title").value = product.product_title || "";
        document.getElementById("description").value = product.description || "";
        document.getElementById("category").value = product.category || "";
        document.getElementById("price").value = product.price ?? "";
        document.getElementById("original_price").value = product.original_price ?? "";
        document.getElementById("brand").value = product.brand || "";
        document.getElementById("quantity").value = product.quantity ?? 0;
        document.getElementById("status").value =
            product.status || getStockStatus(getQuantity(product));

        const preview = document.getElementById("imagePreview");

        if (preview && product.image) {
            preview.src = getImageUrl(product.image);
            preview.style.display = "block";
        }

        document.getElementById("submitBtn").textContent = "Update Product";

        const heading = document.querySelector(".product-form p");
        if (heading) heading.textContent = "Update Product";

    } catch (error) {
        console.error("Load product error:", error);
        showValidation(error.message, "Load Failed", "error");
    }
}


// ADMIN PROFILE
async function loadAdminProfile() {
    const token = localStorage.getItem("token");

    if (!token) {
        window.location.replace("./login.html");
        return;
    }

    try {
        const response = await fetch(`${API}/adminProfile`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await readJsonResponse(response);
        const data = result.data || result;

        const name = document.getElementById("adminName");
        const email = document.getElementById("adminEmail");
        const role = document.getElementById("adminRole");

        if (name) {
            name.textContent =
                data.username || data.name || data.adminname || "";
        }

        if (email) email.textContent = data.email || "";

        if (role) {
            role.textContent = `Role: ${data.role || "admin"}`;
        }

    } catch (error) {
        console.error("Admin profile error:", error);
    }
}


// INITIALIZE ADMIN
function initializeAdminApp() {
    const pageName = getPageName();

    initializeDashboardObservers();

    if (
        pageName === "admin.html" ||
        pageName === "adminproducts.html"
    ) {
        get();
    }

    if (pageName === "productform.html") {

        if (currentEditId) {
            loadProduct();
        }

        const quantityInput = document.getElementById("quantity");
        const statusInput = document.getElementById("status");

        if (quantityInput && statusInput) {
            quantityInput.addEventListener("input", () => {
                const rawValue = quantityInput.value;
                const quantity = Number(rawValue);

                statusInput.value =
                    rawValue === "" ||
                    !Number.isFinite(quantity) ||
                    quantity < 0
                        ? ""
                        : getStockStatus(quantity);
            });
        }

        // NEW IMAGE PREVIEW
        const imageInput = document.getElementById("image");

        if (imageInput) {
            imageInput.addEventListener("change", function () {
                const file = this.files[0];

                if (file) {
                    const preview =
                        document.getElementById("imagePreview");

                    preview.src = URL.createObjectURL(file);
                    preview.style.display = "block";
                }
            });
        }
    }

    if (document.getElementById("adminName")) {
        loadAdminProfile();
    }
}

document.addEventListener("DOMContentLoaded", initializeAdminApp);
// getting order data in admin
async function getAdminOrders() {
    const ordersList = document.getElementById("adminOrdersList");
    const template = document.getElementById("adminOrderTemplate");
    const statusText = document.getElementById("adminOrdersStatus");

    if (!ordersList || !template) return;

    const showOrdersStatus = (message) => {
        if (statusText) {
            statusText.textContent = message || "";
            statusText.hidden = !message;
        }
    };

    ordersList.replaceChildren();

    const token = localStorage.getItem("token");

    if (!token) {
        showOrdersStatus("Please login first.");
        return;
    }

    showOrdersStatus("Loading orders...");

    try {
        const response = await fetch(`${API}/getpurchaseall`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to fetch orders");
        }

        const orders = result.data;

        if (!Array.isArray(orders) || orders.length === 0) {
            showOrdersStatus("No orders found.");
            return;
        }

        showOrdersStatus("");

        orders.forEach(order => {
            const fragment = template.content.cloneNode(true);

            const image = fragment.querySelector(".admin-order-image");
            if (image) {
                image.src = getImageUrl(order.product_image);
                image.onerror = function () {
                    this.src = "./logo/favicon.ico";
                };
            }

            fragment.querySelector(".admin-order-product").textContent = order.product_name || "N/A";
            fragment.querySelector(".admin-order-category").textContent = order.Category || "N/A";
            fragment.querySelector(".admin-order-brand").textContent = order.Brand || "N/A";
            fragment.querySelector(".admin-order-price").textContent =
                `₹${Number(order.price || 0).toLocaleString("en-IN")}`;
            fragment.querySelector(".admin-order-quantity").textContent = order.Quantity || 0;
            fragment.querySelector(".admin-order-customer").textContent = order.customer_name || "N/A";
            fragment.querySelector(".admin-order-email").textContent = order.email || "N/A";
            fragment.querySelector(".admin-order-phone").textContent = order.phone_no || "N/A";
            fragment.querySelector(".admin-order-address").textContent = order.address || "N/A";
            fragment.querySelector(".admin-order-payment").textContent = order.mode_of_payment || "N/A";

            const statusBadge = fragment.querySelector(".admin-order-status");
            const isCancelled = order.status === "Cancelled";
            statusBadge.textContent = order.status || "Purchased";
            statusBadge.classList.add(
                isCancelled ? "admin-order-cancelled" : "admin-order-purchased"
            );

            ordersList.appendChild(fragment);
        });

    } catch (error) {
        console.error("Admin Orders Error:", error);
        ordersList.replaceChildren();
        showOrdersStatus(error.message || "Unable to load orders.");
    }
}

document.addEventListener("DOMContentLoaded", getAdminOrders);