
const mongoose = require('mongoose');

const PurchaseSchema = new mongoose.Schema({
orderId: {
    type: String,
    required: true
},
    product_image: { type: String },
    product_name: { type: String },
    Category: { type: String },
    Brand: { type: String },
   Quantity: {
    type: Number,
    required: true,
    min: 1
},
    price: { type: Number },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "user",
        required: true
    },
    customer_name: { type: String },
    email: { type: String },
    phone_no: { type: String },
    address: { type: String },
    mode_of_payment: { type: String },
    status: {
        type: String,
        enum: ["Purchased", "Cancelled"],
        default: "Purchased"
    }
}, { timestamps: true });

const PurchaseModel = mongoose.model('purchase', PurchaseSchema);

module.exports = { PurchaseModel };
