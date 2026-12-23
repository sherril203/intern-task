const ContactModel = require('../models/contact.model');
const { sendmailer } = require('../utils/mailservice');

const postContact = async (req, res) => {
    try {
        const data = req.body;

        // Save contact details in MongoDB
        const savedData = new ContactModel(data);
        await savedData.save();

        // Send feedback email to admin
        await sendmailer(
            process.env.Mail,
            "New Contact Feedback",
            data
        );

        return res.status(201).send({
            message: "Contact submitted successfully"
        });

    } catch (err) {
        console.log(err);
        return res.status(500).send({
            message: "Contact submission failed"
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