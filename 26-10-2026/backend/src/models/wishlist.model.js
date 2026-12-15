const mongoose = require("mongoose");

const wishlistSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    image: String,
    category: String,
    product_title: String,
    price: String,
    original_price: {
    type: String},
    brand:  {
    type: String}
});
const wishlistModel=mongoose.model("wishlist", wishlistSchema);
module.exports = {wishlistModel}