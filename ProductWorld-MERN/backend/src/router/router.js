const express = require('express');
const router = express.Router();
const Productdata=require('../controllers/products.controllers')
const Contactform=require('../controllers/contact.controllers')
const upload=require('../utils/fileStorage')
const Cartdata=require('../controllers/Cart.controllers')
const Admin=require('../controllers/Admin.controlers')
const User=require('../controllers/User.controllers')
const verifyToken = require("../Middleware/verifyToken");
const purchase=require('../controllers/Purchase.controllers');
const wishlist=require('../controllers/wishlist.controllers')
const verifyAdmin = require("../Middleware/verifyAdmin");
//products
router.post('/postdata', verifyToken,upload.single('image'),Productdata.postProductData)
router.get('/alldata',Productdata.getProductData)
router.put('/updatedata/:id', verifyToken, upload.single('image'),Productdata.updateProductData);
router.delete('/deletedata/:id', verifyToken, Productdata.deleteProductdata);
router.get('/product/:id', Productdata.getProductById);

//cart
router.get('/cart', verifyToken, Cartdata.getCartData);
router.post('/cart', verifyToken, Cartdata.addToCart);
router.delete('/cart/:id', verifyToken, Cartdata.removeCart);
router.patch('/cart/:id', verifyToken, Cartdata.updateCartQuantity);

//admin
router.post('/adminRegister',Admin.AdminRegister);
router.post('/adminLogin',Admin.Adminlogin)
router.get('/adminProfile', verifyToken, Admin.getAdminProfile);

//user
router.post('/userRegister',User.UserRegister);
router.post('/userLogin',User.Userlogin)
// User profile
router.get('/profile', verifyToken, User.getUserProfile);
router.get("/adminprofile", verifyToken, Admin.getAdminProfile);

//contact
router.post('/contact',Contactform.postContact);
router.get('/getcontact', Contactform.getContact);
router.delete('/contact/:id', Contactform.deleteContact);


//purchase
// Create purchase
router.post('/purchase', verifyToken, purchase.postPurchaseData);
// Get all purchases
router.get('/getpurchase', verifyToken, purchase.getPurchaseData);
// Get purchase by ID
router.get('/purchase/:id', verifyToken, purchase.getPurchaseById);
// Admin - All customer orders
router.get('/getpurchaseall', verifyToken, purchase.getAllPurchaseData);
// Delete purchase
router.delete('/purchase/:id', verifyToken, purchase.deletePurchaseData);
router.patch('/purchase/:id/cancel',verifyToken,purchase.cancelPurchase);
//wishlist
router.get("/wishlist", verifyToken, wishlist.getWishlist);
router.post("/wishlist", verifyToken, wishlist.addWishlist);
router.delete("/wishlist/:id", verifyToken, wishlist.removeWishlist);
module.exports=router