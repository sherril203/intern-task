const verifyToken = require("./verifyToken");
const AdminModel = require("../models/Admin.model");

const verifyAdmin = async (req, res, next) => {
    try {
        // Verify admin token
        if (req.user.role !== "admin") {
            return res.status(403).json({
                message: "Admin access only"
            });
        }

        // Confirm admin still exists
        const admin = await AdminModel.findById(req.user.id);

        if (!admin) {
            return res.status(403).json({
                message: "Admin account not found"
            });
        }

        next();

    } catch (error) {
        return res.status(500).json({
            message: "Admin verification failed"
        });
    }
};

module.exports = [verifyToken, verifyAdmin];