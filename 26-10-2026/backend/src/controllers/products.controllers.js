const ProductModel=require('../models/product.model')

const postPurchaseData = async (req, res) => {
    try {
        console.log("Purchase API reached");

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

        // Validate customer details
        if (!customer_name || !email || !phone_no || !address || !mode_of_payment) {
            return res.status(400).json({
                message: "Please provide all customer details."
            });
        }

        // Validate products
        for (const product of products) {
            const quantity = Number(
                product.Quantity ?? product.quantity
            );

            const price = Number(product.price);

            if (!Number.isInteger(quantity) || quantity < 1) {
                return res.status(400).json({
                    message: "Please enter a valid quantity."
                });
            }

            if (!Number.isFinite(price) || price <= 0) {
                return res.status(400).json({
                    message: "Invalid product price."
                });
            }

            product.Quantity = quantity;
        }

        const orderId = crypto.randomUUID();

        const purchaseItems = products.map(product => ({
            userId: req.user.id,
            orderId,
            product_image: product.product_image || "",
            product_name: product.product_name || "",
            Category: product.Category || "",
            Brand: product.Brand || "",
            Quantity: product.Quantity,
            price: Number(product.price),
            customer_name,
            email,
            phone_no,
            address,
            mode_of_payment,
            status: "Purchased"
        }));

        // Save to MongoDB
        console.log("Saving purchase...");

        const savedOrders = await PurchaseModel.insertMany(purchaseItems);

        console.log("Purchase saved:", savedOrders.length);

        // Respond immediately after database save
        res.status(201).json({
            message: "Purchase successful!",
            orderId,
            data: savedOrders
        });

        // Send emails separately
        setImmediate(async () => {
            for (const order of savedOrders) {
                try {
                    console.log("Sending purchase email to:", order.email);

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

                    const info = await ConfirmationMail(
                        order.email,
                        "Purchase Confirmation - ProductWorld",
                        mailData,
                        order.customer_name
                    );

                    console.log("Purchase email sent:", info.messageId);

                } catch (mailError) {
                    console.error(
                        "Purchase email failed:",
                        order.email,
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