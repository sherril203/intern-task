const ProductModel = require('../models/product.model');
const { ConfirmationMail } = require('../utils/mailservice');

const postPurchase = async (req, res) => {
    try {
        const { productId, quantity, email, name } = req.body;

        // Get product details
        const product = await ProductModel.findById(productId);

        if (!product) {
            return res.status(404).send({
                message: "Product not found"
            });
        }

        const totalPrice = Number(product.price) * Number(quantity);

        // Continue your existing purchase save logic here.
        // After successfully saving the purchase:

        const mailData = {
            ...product.toObject(),
            quantity: Number(quantity),
            totalPrice
        };

        await ConfirmationMail(
            email,
            "Purchase Confirmation - ProductWorld",
            mailData,
            name
        );

        return res.status(201).send({
            message: "Purchase successful"
        });

    } catch (err) {
        console.log(err);
        return res.status(500).send({
            message: "Purchase failed"
        });
    }
};
const getProductData=async(req,res)=>{
    try{
        const display=await ProductModel.find().sort({_id:-1})
           res.status(200).send({data:display}) 
    }
    catch(err){
         console.error("Error in get data:", err);
    res.status(500).send("Error retrieving products");
    }
}

const updateProductData = async (req, res) => {
    try {
        const id = req.params.id;

        const quantity = Number(req.body.quantity);

        if (
            req.body.quantity === undefined ||
            req.body.quantity === "" ||
            !Number.isInteger(quantity) ||
            quantity < 0
        ) {
            return res.status(400).json({
                message: "Please enter a valid quantity"
            });
        }
console.log("Update Description:", req.body.description);
const update = {
    product_title: req.body.product_title,
    description: req.body.description || "",
    category: req.body.category,
    price: req.body.price,
    original_price: req.body.original_price,
    brand: req.body.brand,
    quantity,
    status: quantity === 0 ? "out of stock" :
        quantity <= 5 ? "low stock" : "available"
};

        // Update image only when a new image is uploaded
        if (req.file) {
            update.image = req.file.filename;
        }

        const updated = await ProductModel.findByIdAndUpdate(
            id,
            { $set: update },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updated) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        return res.status(200).json({
            message: "Product updated successfully",
            data: updated
        });

    } catch (err) {
        console.error("Update Product Error:", err);

        return res.status(500).json({
            message: err.message
        });
    }
};

const getProductById = async (req, res) => {
    try {
        const id = req.params.id;

        const product = await ProductModel.findById(id);

        if (!product) {
            return res.status(404).json({
                message: "Product not found"
            });
        }

        res.status(200).json({
            data: product
        });

    } catch (err) {
        console.error("Get Product By ID Error:", err);

        res.status(500).json({
            message: err.message
        });
    }
};
const deleteProductdata=async(req,res)=>{
   try {
    const id = req.params.id;

    const deleted = await ProductModel.findByIdAndDelete(id);

    if (!deleted) {
      return res.status(404).send({ message: "Product not found" });
    }

    res.status(200).send({ message: "Product deleted successfully" });
  } catch (err) {
    console.error("Error deleting product:", err);
    res.status(500).send({ message: "Error deleting product" });
  }
}
module.exports={postProductData,getProductData,
    updateProductData,deleteProductdata,getProductById}