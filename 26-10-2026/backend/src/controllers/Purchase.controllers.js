const { PurchaseModel } = require('../models/Purchase.model');

const postPurchaseData = async (req, res) => {
    try {
        console.log("Request Body:", req.body);

        const {
            product_image,
            product_name,
            Category,
            Brand,
            Quantity,
            price,
            customer_name,
            email,
            phone_no,
            address,
            mode_of_payment
        } = req.body;

        // Validate quantity
        const quantity = Number(Quantity);

        if (
            Quantity === undefined ||
            Quantity === "" ||
            !Number.isInteger(quantity) ||
            quantity <= 0
        ) {
            return res.status(400).json({
                message: "Please enter a valid quantity"
            });
        }

        // Validate required fields
        if (
            !product_name ||
            !customer_name ||
            !email ||
            !phone_no ||
            !address ||
            !mode_of_payment
        ) {
            return res.status(400).json({
                message: "Please fill all required fields"
            });
        }

        // Get logged-in user ID from token
        const userId = req.user.id;

        const data = {
            product_image,
            product_name,
            Category,
            Brand,
            Quantity: quantity,
            price: Number(price),
            userId,
            customer_name,
            email,
            phone_no,
            address,
            mode_of_payment
        };

        const saved = await PurchaseModel.create(data);

        return res.status(201).json({
            message: "Purchase completed successfully",
            data: saved
        });

    } catch (err) {
        console.error("Error in purchase:", err);

        return res.status(500).json({
            message: err.message
        });
    }
};


// Get all purchase details
const getPurchaseData = async (req, res) => {
    try {
        const userId = req.user.id;

        const display = await PurchaseModel.find({ userId })
            .populate('userId', 'username email')
            .sort({ _id: -1 });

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
        const order = await PurchaseModel.findOneAndUpdate(
            {
                _id: req.params.id,
                userId: req.user.id,
                status: "Purchased"
            },
            {
                $set: { status: "Cancelled" }
            },
            { new: true }
        );

        if (!order) {
            return res.status(404).json({
                message: "Order not found or already cancelled"
            });
        }

        res.status(200).json({
            message: "Order cancelled successfully",
            data: order
        });

    } catch (error) {
        res.status(500).json({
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