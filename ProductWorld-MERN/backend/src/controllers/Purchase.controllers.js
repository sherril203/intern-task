const { PurchaseModel } = require('../models/Purchase.model');
const { ConfirmationMail } = require('../utils/mailservice');
const crypto = require("crypto");


const postPurchaseData = async (req, res) => {
    try {
        const {
            customer_name,
            email,
            phone_no,
            address,
            mode_of_payment
        } = req.body;

        const products = Array.isArray(req.body.products)
            ? req.body.products
            : [req.body];

        if (!products.length) {
            return res.status(400).json({
                message: "No products found."
            });
        }

        console.log(
            "Received Purchase Body:",
            JSON.stringify(req.body, null, 2)
        );

        const purchaseItems = [];

        for (const product of products) {

            const quantity = Number(
                product.Quantity ?? product.quantity
            );

            if (!Number.isInteger(quantity) || quantity < 1) {
                return res.status(400).json({
                    message: "Please enter a valid quantity"
                });
            }

            // Get product name from available fields
            const productName =
                product.product_name ||
                product.product_title ||
                product.name ||
                product.title ||
                "";

            if (!productName) {
                console.log("Product name missing:", product);

                return res.status(400).json({
                    message: "Product name is missing. Please check checkout data."
                });
            }

            purchaseItems.push({
                userId: req.user.id,
                orderId: crypto.randomUUID(),

                product_image:
                    product.product_image ||
                    product.image ||
                    "",

                product_name: productName,

                Category:
                    product.Category ||
                    product.category ||
                    "",

                Brand:
                    product.Brand ||
                    product.brand ||
                    "",

                Quantity: quantity,

                price: Number(
                    product.price ??
                    product.product_price ??
                    0
                ),

                customer_name,
                email,
                phone_no,
                address,
                mode_of_payment,
                status: "Purchased"
            });
        }

        // Use one order ID for all products in this purchase
        const orderId = crypto.randomUUID();

        purchaseItems.forEach(item => {
            item.orderId = orderId;
        });
console.log("Final Purchase Items:", purchaseItems);
        const savedOrders = await PurchaseModel.insertMany(purchaseItems);

        console.log("Purchase saved:", savedOrders.length);

        res.status(201).json({
            message: "Purchase successful!",
            orderId,
            data: savedOrders
        });

        // Background email
        setImmediate(async () => {

            for (const order of savedOrders) {
                try {

                    const mailData = {
                        product_title: order.product_name,
                        category: order.Category,
                        brand: order.Brand,
                        price: order.price,
                        quantity: order.Quantity,
                        status: order.status,
                        payment_mode: order.mode_of_payment,
                        mobile_no: order.phone_no,
                        address: order.address,
                        orderId: order.orderId
                    };

                    await ConfirmationMail(
                        order.email,
                        "Purchase Confirmation - ProductWorld",
                        mailData,
                        order.customer_name
                    );

                    console.log(
                        "Purchase email sent to:",
                        order.email
                    );

                } catch (mailError) {
                    console.error(
                        "Purchase email failed:",
                        mailError.message
                    );
                }
            }
        });

    } catch (error) {

        console.error("Purchase Error:", error);

        if (!res.headersSent) {
            return res.status(500).json({
                message: error.message || "Purchase failed."
            });
        }
    }
};

// Get all purchase details

const getPurchaseData = async (req, res) => {
    try {

        const userId = req.user.id;

        const display = await PurchaseModel.find({ userId })
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            data: display
        });

    } catch (err) {

        console.error("Error in get purchase:", err);

        return res.status(500).json({
            message: err.message
        });
    }
};


// Get purchase by ID
const getPurchaseById = async (req, res) => {
    try {

        const id = req.params.id;

        const purchase = await PurchaseModel.findById(id)
            .populate('userId', 'username email');

        if (!purchase) {
            return res.status(404).json({
                message: "Purchase not found"
            });
        }

        return res.status(200).json({
            data: purchase
        });

    } catch (err) {
        console.error("Get Purchase Error:", err);

        return res.status(500).json({
            message: err.message
        });
    }
};

// Delete purchase
const deletePurchaseData = async (req, res) => {
    try {

        const id = req.params.id;

        const deleted = await PurchaseModel.findByIdAndDelete(id);

        if (!deleted) {
            return res.status(404).json({
                message: "Purchase not found"
            });
        }

        return res.status(200).json({
            message: "Purchase deleted successfully"
        });

    } catch (err) {
        console.error("Delete Purchase Error:", err);

        return res.status(500).json({
            message: err.message
        });
    }
};

const cancelPurchase = async (req, res) => {
    try {
        const order = await PurchaseModel.findOne({
            _id: req.params.id,
            userId: req.user.id
        });

        if (!order) {
            return res.status(404).json({
                message: "Order not found"
            });
        }

        const filter = {
            userId: req.user.id,
            status: "Purchased"
        };

        if (order.orderId) {
            filter.orderId = order.orderId;
        } else {
            // Support old orders without orderId
            filter._id = order._id;
        }

        await PurchaseModel.updateMany(
            filter,
            { $set: { status: "Cancelled" } }
        );

        return res.status(200).json({
            message: "Order cancelled successfully"
        });

    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

// Get all customer orders for Admin
const getAllPurchaseData = async (req, res) => {
    try {
        const display = await PurchaseModel.find()
            .populate('userId', 'username email')
            .sort({ _id: -1 });

        return res.status(200).json({
            data: display
        });

    } catch (err) {
        console.error("Get All Purchase Error:", err);

        return res.status(500).json({
            message: err.message
        });
    }
};

module.exports = {
    postPurchaseData,
    getPurchaseData,
    getPurchaseById,
    deletePurchaseData,
    cancelPurchase,
    getAllPurchaseData 
};