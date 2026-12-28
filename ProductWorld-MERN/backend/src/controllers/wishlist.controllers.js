const ProductModel = require("../models/product.model");
const { wishlistModel } = require("../models/wishlist.model");

// GET LOGGED-IN USER'S CART
const getWishlist = async (req, res) => {
    try {
        const products = await wishlistModel.find({
            userId: req.user.id
        })
        .populate("productId")
        .sort({ createdAt: -1 });

        return res.status(200).json({
            data: products
        });

    } catch (error) {
        return res.status(500).json({
            message: error.message
        });
    }
};

// ADD PRODUCT TO CART

const addWishlist = async (req, res) => {
    try {
        const { productId } = req.body;

        if (!req.user?.id) {
            return res.status(401).json({
                message: "Invalid user token"
            });
        }

        if (!productId) {
            return res.status(400).json({
                message: "Product ID required"
            });
        }

        const product = await ProductModel.findById(productId);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        const existing = await wishlistModel.findOne({
            userId: req.user.id,
            productId
        });

        if (existing) {
            return res.status(200).json({
                message: "Already in wishlist",
                data: existing
            });
        }

        const wishlistItem = await wishlistModel.create({
            userId: req.user.id,
            productId
        });

        return res.status(201).json({
            message: "Added to wishlist",
            data: wishlistItem
        });

    } catch (error) {
        console.error("Wishlist error:", error);

        return res.status(500).json({
            message: error.message
        });
    }
};

// REMOVE PRODUCT FROM LOGGED-IN USER'S CART
const removeWishlist = async (req, res) => {
    try {
        const product = await wishlistModel.findOneAndDelete({
            _id: req.params.id,
            userId: req.user.id
        });

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        return res.status(200).json({
            message: "Product removed successfully"
        });

    } catch (error) {
        console.error("Remove cart error:", error);
        return res.status(500).json({
            message: error.message
        });
    }
};

module.exports = {
    getWishlist,
    addWishlist,
    removeWishlist
};
