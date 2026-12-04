
const CartModel = require("../models/Cart.model");

// GET LOGGED-IN USER'S CART
const getCartData = async (req, res) => {
    try {
        const products = await CartModel.find({
            userId: req.user.id
        }).sort({ _id: -1 });

        return res.status(200).json({
            data: products
        });

    } catch (error) {
        console.error("Get cart error:", error);
        return res.status(500).json({
            message: error.message
        });
    }
};

// ADD PRODUCT TO CART
const addToCart = async (req, res) => {
    try {
        const {
            image,
            category,
            product_title,
            price,
            original_price,
            brand
        } = req.body;

        if (!req.user || !req.user.id) {
            return res.status(401).json({
                message: "Invalid user token"
            });
        }

        const existingProduct = await CartModel.findOne({
            userId: req.user.id,
            product_title
        });

        if (existingProduct) {
            existingProduct.quantity += 1;
            await existingProduct.save();

            return res.status(200).json({
                message: "Cart quantity increased",
                data: existingProduct
            });
        }

        const cartItem = await CartModel.create({
            userId: req.user.id,
            image,
            category,
            product_title,
            price,
            original_price,
            brand,
            quantity: 1
        });

        return res.status(201).json({
            message: "Product added to cart",
            data: cartItem
        });

    } catch (error) {
        console.error("Add to cart error:", error);
        return res.status(500).json({
            message: error.message
        });
    }
};

// REMOVE PRODUCT FROM LOGGED-IN USER'S CART
const removeCart = async (req, res) => {
    try {
        const product = await CartModel.findOneAndDelete({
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
const updateCartQuantity = async (req, res) => {
    try {

        const quantity = Number(req.body.quantity);

        if (!Number.isInteger(quantity) || quantity < 1) {
            return res.status(400).json({
                message: "Quantity must be at least 1"
            });
        }

        const product = await CartModel.findOneAndUpdate(
            {
                _id: req.params.id,
                userId: req.user.id
            },
            {
                $set: { quantity }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!product) {
            return res.status(404).json({
                message: "Cart product not found"
            });
        }

        res.status(200).json({
            message: "Quantity updated successfully",
            data: product
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};
module.exports = {
    getCartData,
    addToCart,
    removeCart,
    updateCartQuantity
};
